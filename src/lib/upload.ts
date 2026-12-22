const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface UploadResult {
  url: string;
  metadata: Record<string, unknown>;
}

export function isUploadConfigured(): boolean {
  return Boolean(process.env.IMAGE_UPLOAD_API_URL?.trim());
}

/**
 * Reusable external image upload client.
 * Uses environment variables so the endpoint/auth format can be configured
 * without changing application code once the upload API docs are provided.
 */
export async function uploadImageToExternalServer(file: File): Promise<UploadResult> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Only JPG, PNG, and WebP images are supported.");
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    throw new Error("Image size must be between 1 byte and 5 MB.");
  }

  const endpoint = process.env.IMAGE_UPLOAD_API_URL?.trim();
  if (!endpoint) {
    throw new Error(
      "External image upload server is not configured (set IMAGE_UPLOAD_API_URL). You can paste an external image URL directly in the meantime."
    );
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
    metadata: {
      originalName: file.name,
      mimeType: file.type,
      size: file.size,
      rawResponseKeys: Object.keys(data),
    },
  };
}
