"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import type { ProductImageKind } from "@/db/schema";
import type { CategorySummaryDTO, ProductDTO } from "@/lib/types";
import { ImageUploader } from "./ImageUploader";

interface VariantRow {
  id?: number;
  sku: string;
  size: string;
  color: string;
  priceOverride: string;
  costOverride: string;
  stockQty: string;
  lowStockThreshold: string;
  isActive: boolean;
}

interface ImageRow {
  url: string;
  kind: ProductImageKind;
  altText: string;
  sortOrder: number;
}

export function ProductForm({
  categories,
  initialProduct,
}: {
  categories: CategorySummaryDTO[];
  initialProduct?: ProductDTO;
}) {
  const router = useRouter();
  const isEdit = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [sku, setSku] = useState(initialProduct?.sku ?? "");
  const [type, setType] = useState(initialProduct?.type ?? "Panjabi");
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [price, setPrice] = useState(String(initialProduct?.price ?? ""));
  const [costPrice, setCostPrice] = useState(
    initialProduct?.costPrice != null ? String(initialProduct.costPrice) : "0"
  );
  const [discountPrice, setDiscountPrice] = useState(
    initialProduct?.discountPrice != null ? String(initialProduct.discountPrice) : ""
  );
  const [heroOrder, setHeroOrder] = useState(
    initialProduct?.heroOrder != null ? String(initialProduct.heroOrder) : ""
  );
  const [headOffset, setHeadOffset] = useState(String(initialProduct?.headOffset ?? 0.03));
  const [isPublished, setIsPublished] = useState(initialProduct?.isPublished ?? true);
  const [isFeatured, setIsFeatured] = useState(initialProduct?.isFeatured ?? false);

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>(
    initialProduct?.categories.map((c) => c.id) ?? []
  );

  const [specs, setSpecs] = useState<[string, string][]>(
    initialProduct?.specs.length
      ? initialProduct.specs
      : [
          ["Style", "Panjabi"],
          ["Colour", ""],
          ["Collar", "Band collar"],
          ["Placket", "Button placket"],
        ]
  );

  const [images, setImages] = useState<ImageRow[]>(
    initialProduct?.images.length
      ? initialProduct.images.map((i) => ({
          url: i.url,
          kind: i.kind,
          altText: i.altText,
          sortOrder: i.sortOrder,
        }))
      : [{ url: "", kind: "standard", altText: "", sortOrder: 1 }]
  );

  const [variants, setVariants] = useState<VariantRow[]>(
    initialProduct?.variants.length
      ? initialProduct.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          priceOverride: v.priceOverride != null ? String(v.priceOverride) : "",
          costOverride: v.costOverride != null ? String(v.costOverride) : "",
          stockQty: String(v.stockQty),
          lowStockThreshold: String(v.lowStockThreshold),
          isActive: v.isActive,
        }))
      : [
          { sku: "", size: "M", color: "Default", priceOverride: "", costOverride: "", stockQty: "10", lowStockThreshold: "4", isActive: true },
          { sku: "", size: "L", color: "Default", priceOverride: "", costOverride: "", stockQty: "10", lowStockThreshold: "4", isActive: true },
          { sku: "", size: "XL", color: "Default", priceOverride: "", costOverride: "", stockQty: "10", lowStockThreshold: "4", isActive: true },
          { sku: "", size: "XXL", color: "Default", priceOverride: "", costOverride: "", stockQty: "10", lowStockThreshold: "4", isActive: true },
        ]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const toggleCategory = (id: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const baseSku = sku.trim().toUpperCase();
      const payload = {
        name: name.trim(),
        slug: slug.trim() || undefined,
        sku: baseSku,
        type: type.trim() || "Panjabi",
        description: description.trim(),
        price: Number(price),
        costPrice: Math.max(0, Number(costPrice) || 0),
        discountPrice: discountPrice.trim() ? Number(discountPrice) : null,
        isPublished,
        isFeatured,
        heroOrder: heroOrder.trim() ? Number(heroOrder) : null,
        headOffset: Number(headOffset) || 0.03,
        specs: specs.filter(([k, v]) => k.trim() && v.trim()),
        categoryIds: selectedCategoryIds,
        images: images
          .filter((i) => i.url.trim())
          .map((i, idx) => ({
            url: i.url.trim(),
            kind: i.kind,
            altText: i.altText.trim() || name.trim(),
            sortOrder: idx + 1,
          })),
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku.trim() || `${baseSku}-${v.size.trim().toUpperCase()}`,
          size: v.size.trim(),
          color: v.color.trim() || "Default",
          priceOverride: v.priceOverride.trim() ? Number(v.priceOverride) : null,
          costOverride: v.costOverride.trim() ? Number(v.costOverride) : null,
          stockQty: Number(v.stockQty) || 0,
          lowStockThreshold: Number(v.lowStockThreshold) || 4,
          isActive: v.isActive,
        })),
      };

      const url = isEdit
        ? `/api/admin/products/${initialProduct!.id}`
        : "/api/admin/products";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ProductDTO;
        error?: string;
      };

      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to save product.");
      } else {
        setSuccess(isEdit ? "Product updated successfully." : "Product created successfully.");
        if (!isEdit && json.data) {
          router.push(`/admin/products/${json.data.id}`);
        } else {
          router.refresh();
        }
      }
    } catch {
      setError("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="adm-alert err">{error}</div>}
      {success && <div className="adm-alert ok">{success}</div>}

      <div className="adm-card" style={{ marginBottom: 18 }}>
        <h2 className="adm-section-title">Basic Information</h2>
        <div className="adm-form-grid">
          <div className="adm-field">
            <label htmlFor="p-name">Product Name *</label>
            <input
              id="p-name"
              className="adm-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="adm-field">
            <label htmlFor="p-sku">Base SKU *</label>
            <input
              id="p-sku"
              className="adm-input"
              placeholder="NQ-RB-001"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              required
            />
          </div>
          <div className="adm-field">
            <label htmlFor="p-slug">URL Slug (auto if blank)</label>
            <input
              id="p-slug"
              className="adm-input"
              placeholder="rich-brown"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
          </div>
          <div className="adm-field">
            <label htmlFor="p-type">Type / Cut</label>
            <input
              id="p-type"
              className="adm-input"
              value={type}
              onChange={(e) => setType(e.target.value)}
            />
          </div>
          <div className="adm-field">
            <label htmlFor="p-price">Price (BDT, incl. VAT) *</label>
            <input
              id="p-price"
              type="number"
              className="adm-input"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              min={1}
              required
            />
          </div>
          <div className="adm-field">
            <label htmlFor="p-discount">Discount Price (optional)</label>
            <input
              id="p-discount"
              type="number"
              className="adm-input"
              value={discountPrice}
              onChange={(e) => setDiscountPrice(e.target.value)}
              min={1}
            />
          </div>
          <div className="adm-field">
            <label htmlFor="p-cost">Cost Price (BDT per piece)</label>
            <input
              id="p-cost"
              type="number"
              className="adm-input"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              min={0}
            />
            {(() => {
              const sell = Number(discountPrice) > 0 ? Number(discountPrice) : Number(price) || 0;
              const cost = Number(costPrice) || 0;
              if (sell <= 0 || cost <= 0) return null;
              const profit = sell - cost;
              const margin = Math.round((profit / sell) * 1000) / 10;
              return (
                <span
                  style={{
                    fontSize: 12,
                    color: profit >= 0 ? "#34d399" : "#fca5a5",
                  }}
                >
                  Est. Profit: ৳ {profit.toLocaleString("en-US")} ({margin}%)
                </span>
              );
            })()}
          </div>
          <div className="adm-field">
            <label htmlFor="p-hero">Hero Showcase Order (1–5, optional)</label>
            <input
              id="p-hero"
              type="number"
              className="adm-input"
              value={heroOrder}
              onChange={(e) => setHeroOrder(e.target.value)}
              min={1}
              max={20}
            />
          </div>
          <div className="adm-field">
            <label htmlFor="p-head">Cutout Head Offset (0.01–0.2)</label>
            <input
              id="p-head"
              type="number"
              step="0.001"
              className="adm-input"
              value={headOffset}
              onChange={(e) => setHeadOffset(e.target.value)}
            />
          </div>
        </div>

        <div className="adm-field">
          <label htmlFor="p-desc">Description</label>
          <textarea
            id="p-desc"
            className="adm-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginTop: 8 }}>
          <label className="adm-check-row">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            Published (visible in store)
          </label>
          <label className="adm-check-row">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
            />
            Featured on Homepage
          </label>
        </div>
      </div>

      <div className="adm-card" style={{ marginBottom: 18 }}>
        <h2 className="adm-section-title">Categories</h2>
        {categories.length === 0 ? (
          <p style={{ fontSize: 13, color: "rgba(240,233,216,.6)" }}>
            No categories created yet.
          </p>
        ) : (
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            {categories.map((cat) => (
              <label key={cat.id} className="adm-check-row">
                <input
                  type="checkbox"
                  checked={selectedCategoryIds.includes(cat.id)}
                  onChange={() => toggleCategory(cat.id)}
                />
                {cat.name}
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="adm-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 className="adm-section-title" style={{ margin: 0 }}>
            Product Images
          </h2>
          <button
            type="button"
            className="adm-btn sm"
            onClick={() =>
              setImages((prev) => [
                ...prev,
                { url: "", kind: "gallery", altText: "", sortOrder: prev.length + 1 },
              ])
            }
          >
            <Plus size={14} /> Add Image
          </button>
        </div>

        {images.map((img, idx) => (
          <div
            key={idx}
            style={{
              borderBottom: idx < images.length - 1 ? "1px solid rgba(240,233,216,.1)" : "none",
              paddingBottom: 12,
              marginBottom: 12,
            }}
          >
            <div className="adm-form-grid" style={{ marginBottom: 6 }}>
              <div className="adm-field">
                <label>Image Kind</label>
                <select
                  className="adm-select"
                  value={img.kind}
                  onChange={(e) => {
                    const copy = [...images];
                    copy[idx] = { ...img, kind: e.target.value as ProductImageKind };
                    setImages(copy);
                  }}
                >
                  <option value="standard">Standard (card/thumbnail)</option>
                  <option value="cutout">Cutout PNG/WebP (arch pop-out)</option>
                  <option value="hd">HD Zoom Photo</option>
                  <option value="gallery">Gallery Photo</option>
                </select>
              </div>
              <div className="adm-field">
                <label>Alt Text</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="adm-input"
                    value={img.altText}
                    onChange={(e) => {
                      const copy = [...images];
                      copy[idx] = { ...img, altText: e.target.value };
                      setImages(copy);
                    }}
                  />
                  {images.length > 1 && (
                    <button
                      type="button"
                      className="adm-btn danger sm"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <ImageUploader
              label="Image URL or Upload"
              value={img.url}
              onChange={(url) => {
                const copy = [...images];
                copy[idx] = { ...img, url };
                setImages(copy);
              }}
            />
          </div>
        ))}
      </div>

      <div className="adm-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 className="adm-section-title" style={{ margin: 0 }}>
            Variants &amp; Inventory
          </h2>
          <button
            type="button"
            className="adm-btn sm"
            onClick={() =>
              setVariants((prev) => [
                ...prev,
                {
                  sku: "",
                  size: "",
                  color: "Default",
                  priceOverride: "",
                  costOverride: "",
                  stockQty: "10",
                  lowStockThreshold: "4",
                  isActive: true,
                },
              ])
            }
          >
            <Plus size={14} /> Add Variant
          </button>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Size *</th>
                <th>Color</th>
                <th>SKU</th>
                <th>Stock</th>
                <th>Low Alert</th>
                <th>Price Override</th>
                <th>Cost Override</th>
                <th>Active</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {variants.map((v, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      className="adm-input"
                      style={{ width: 72 }}
                      value={v.size}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, size: e.target.value };
                        setVariants(copy);
                      }}
                      required
                    />
                  </td>
                  <td>
                    <input
                      className="adm-input"
                      style={{ width: 120 }}
                      value={v.color}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, color: e.target.value };
                        setVariants(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      className="adm-input"
                      style={{ width: 140 }}
                      placeholder="Auto"
                      value={v.sku}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, sku: e.target.value };
                        setVariants(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="adm-input"
                      style={{ width: 80 }}
                      value={v.stockQty}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, stockQty: e.target.value };
                        setVariants(copy);
                      }}
                      min={0}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="adm-input"
                      style={{ width: 70 }}
                      value={v.lowStockThreshold}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, lowStockThreshold: e.target.value };
                        setVariants(copy);
                      }}
                      min={0}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="adm-input"
                      style={{ width: 96 }}
                      placeholder="None"
                      value={v.priceOverride}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, priceOverride: e.target.value };
                        setVariants(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="adm-input"
                      style={{ width: 96 }}
                      placeholder="Default"
                      min={0}
                      value={v.costOverride}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, costOverride: e.target.value };
                        setVariants(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={v.isActive}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx] = { ...v, isActive: e.target.checked };
                        setVariants(copy);
                      }}
                    />
                  </td>
                  <td>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        className="adm-btn danger sm"
                        onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="adm-card" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 className="adm-section-title" style={{ margin: 0 }}>
            Specifications
          </h2>
          <button
            type="button"
            className="adm-btn sm"
            onClick={() => setSpecs((prev) => [...prev, ["", ""]])}
          >
            <Plus size={14} /> Add Spec
          </button>
        </div>
        {specs.map(([k, v], idx) => (
          <div key={idx} style={{ display: "flex", gap: 10, marginBottom: 10 }}>
            <input
              className="adm-input"
              placeholder="Label (e.g. Collar)"
              value={k}
              onChange={(e) => {
                const copy = [...specs];
                copy[idx] = [e.target.value, v];
                setSpecs(copy);
              }}
            />
            <input
              className="adm-input"
              placeholder="Value (e.g. Band collar)"
              value={v}
              onChange={(e) => {
                const copy = [...specs];
                copy[idx] = [k, e.target.value];
                setSpecs(copy);
              }}
            />
            <button
              type="button"
              className="adm-btn danger sm"
              onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        <button type="submit" className="adm-btn primary" disabled={saving}>
          {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Product"}
        </button>
        <button
          type="button"
          className="adm-btn"
          onClick={() => router.push("/admin/products")}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
