import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_DATA_URL_BYTES = 1.5 * 1024 * 1024; // 1.5 MB fallback

export const LOCAL_UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

export interface UploadResult {
  url: string;
  storage: "external" | "local" | "inline";
  metadata: Record<string, unknown>;
}

export function getUploadMode(): "external" | "local" {
  return process.env.IMAGE_UPLOAD_API_URL?.trim() ? "external" : "local";
}

export function isUploadConfigured(): boolean {
  return true;
}

/**
 * Reusable image upload handler.
 * Uses external upload API when IMAGE_UPLOAD_API_URL is set; otherwise stores
 * validated images in public/uploads/ and serves them via /api/uploads/[filename].
 */
export async function uploadImageToExternalServer(file: File): Promise<UploadResult> {
  const ext = ALLOWED_TYPES.get(file.type);
  if (!ext) {
    throw new Error("Only JPG, PNG, WebP, and AVIF images are supported.");
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    throw new Error("Image size must be between 1 byte and 8 MB.");
  }

  const endpoint = process.env.IMAGE_UPLOAD_API_URL?.trim();
  if (!endpoint) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

    try {
      await mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
      await writeFile(path.join(LOCAL_UPLOAD_DIR, filename), buffer);
      return {
        url: `/api/uploads/${filename}`,
        storage: "local",
        metadata: {
          originalName: file.name,
          mimeType: file.type,
          size: file.size,
          filename,
        },
      };
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "EROFS" || code === "EACCES") {
        if (buffer.byteLength <= MAX_DATA_URL_BYTES) {
          const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
          return {
            url: dataUrl,
            storage: "inline",
            metadata: {
              originalName: file.name,
              mimeType: file.type,
              size: file.size,
              inlineFallback: true,
            },
          };
        }
        throw new Error(
          "Server filesystem is read-only. Configure IMAGE_UPLOAD_API_URL or upload an image smaller than 1.5 MB."
        );
      }
      throw err;
    }
  }

  const apiKey = process.env.IMAGE_UPLOAD_API_KEY?.trim();
  const fieldName = process.env.IMAGE_UPLOAD_FIELD_NAME?.trim() || "image";
  const formData = new FormData();
  formData.append(fieldName, file);

  const headers: HeadersInit = {};
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(
      `Image upload failed (${response.status})${body ? `: ${body.slice(0, 160)}` : ""}`
    );
  }

  const data = (await response.json()) as Record<string, unknown>;
  const nestedData =
    data.data && typeof data.data === "object"
      ? (data.data as Record<string, unknown>)
      : null;

  const urlCandidate =
    data.url ??
    data.secure_url ??
    data.imageUrl ??
    data.location ??
    nestedData?.url ??
    nestedData?.secure_url ??
    nestedData?.imageUrl;

  if (typeof urlCandidate !== "string" || !/^https?:\/\//i.test(urlCandidate)) {
    throw new Error(
      "Upload server responded successfully, but did not return a recognized image URL field."
    );
  }

  return {
    url: urlCandidate,
    storage: "external",
    metadata: {
      originalName: file.name,
      mimeType: file.type,
      size: file.size,
      rawResponseKeys: Object.keys(data),
    },
  };
}
