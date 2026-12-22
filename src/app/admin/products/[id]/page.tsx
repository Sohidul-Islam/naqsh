import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { listCategories } from "@/services/categoryService";
import { getProductById } from "@/services/productService";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  const [product, categories] = await Promise.all([
    getProductById(numericId).catch(() => null),
    listCategories({ activeOnly: false }).catch(() => []),
  ]);

  if (!product) notFound();

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Edit Product: {product.name}</h1>
          <p className="adm-sub">SKU {product.sku} · Slug /{product.slug}</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href={`/product/${product.slug}`} className="adm-btn">
            View Live
          </Link>
          <Link href="/admin/products" className="adm-btn">
            &larr; Back
          </Link>
        </div>
      </div>
      <ProductForm categories={categories} initialProduct={product} />
    </div>
  );
}
