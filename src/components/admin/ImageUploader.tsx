"use client";

import React, { useRef, useState } from "react";
import { Upload, Trash2 } from "lucide-react";

export function ImageUploader({
  label,
  value,
  onChange,
  placeholder = "https://... or /images/...",
}: {
  label: string;
  value: string;
  onChange: (url: string, metadata?: Record<string, unknown>) => void;
  placeholder?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { url: string; metadata: Record<string, unknown> };
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.error || "Upload failed");
      } else {
        onChange(json.data.url, json.data.metadata);
      }
    } catch {
      setError("Network error during upload.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="adm-field">
      <label>{label}</label>
      <div className="adm-uploader-box">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="text"
            className="adm-input"
            style={{ flex: "1 1 160px", minWidth: 0 }}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFile}
            style={{ display: "none" }}
          />
          <button
            type="button"
            className="adm-btn"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={14} /> {uploading ? "Uploading..." : "Upload"}
          </button>
          {value && (
            <button
              type="button"
              className="adm-btn danger sm"
              onClick={() => onChange("")}
              aria-label="Remove image"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
        {error && (
          <p style={{ color: "#fca5a5", fontSize: 12, marginTop: 8 }}>{error}</p>
        )}
        {value && (
          <div className="adm-preview-row">
            <img src={value} alt="Preview" />
            <span style={{ fontSize: 12, color: "rgba(240,233,216,.65)", wordBreak: "break-all" }}>
              {value}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
