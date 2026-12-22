import React from "react";
import Link from "next/link";
import { ProductForm } from "@/components/admin/ProductForm";
import { listCategories } from "@/services/categoryService";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const categories = await listCategories({ activeOnly: false }).catch(() => []);

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-h1">Add New Product</h1>
          <p className="adm-sub">Create a new NAQSH product with variants and images.</p>
        </div>
        <Link href="/admin/products" className="adm-btn">
          &larr; Back to Products
        </Link>
      </div>
      <ProductForm categories={categories} />
    </div>
  );
}
