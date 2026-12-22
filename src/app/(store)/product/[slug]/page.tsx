import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";
import { formatTaka, getEffectivePrice } from "@/lib/format";
import { getProductBySlug, listProducts } from "@/services/productService";
import { getStoreSettings } from "@/services/settingsService";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug, { publishedOnly: true }).catch(() => null);
  if (!product) return { title: "Product | NAQSH" };
  const effective = getEffectivePrice(product.price, product.discountPrice);
  return {
    title: `${product.name} | NAQSH`,
    description: `${product.name} by NAQSH: ${product.type}, premium Armani fabric. ${formatTaka(effective)} including VAT.`,
    openGraph: {
      title: `${product.name} | NAQSH`,
      description: product.description,
      images: product.standardImage ? [{ url: product.standardImage }] : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, settings, relatedRes] = await Promise.all([
    getProductBySlug(slug, { publishedOnly: true }).catch(() => null),
    getStoreSettings(),
    listProducts({ publishedOnly: true, sort: "featured", pageSize: 8 }).catch(() => ({
      items: [],
      total: 0,
      page: 1,
      pageSize: 8,
      totalPages: 0,
    })),
  ]);

  if (!product) notFound();

  const related = relatedRes.items.filter((p) => p.id !== product.id).slice(0, 6);
  const effectivePrice = getEffectivePrice(product.price, product.discountPrice);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${product.name} Panjabi`,
    sku: product.sku,
    brand: { "@type": "Brand", name: "NAQSH" },
    description: product.description,
    offers: {
      "@type": "Offer",
      priceCurrency: "BDT",
      price: String(effectivePrice),
      availability:
        product.totalStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetailClient
        product={product}
        relatedProducts={related}
        settings={settings}
      />
    </>
  );
}
