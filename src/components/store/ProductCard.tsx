"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { formatTaka, getEffectivePrice } from "@/lib/format";
import type { ProductDTO } from "@/lib/types";
import { ArchOutline } from "./BrandSvgs";
import { useCart } from "./CartProvider";

export function ProductCard({ product }: { product: ProductDTO }) {
  const { addItem } = useCart();
  const activeVariants = product.variants.filter((v) => v.isActive);
  const sizes =
    activeVariants.length > 0
      ? activeVariants
      : [
          {
            id: 0,
            sku: product.sku,
            size: "L",
            color: "Default",
            priceOverride: null,
            stockQty: 0,
            lowStockThreshold: 0,
            isActive: true,
          },
        ];

  const defaultVariant =
    sizes.find((v) => v.size === "L" && v.stockQty > 0) ??
    sizes.find((v) => v.stockQty > 0) ??
    sizes[0];

  const [selectedVariantId, setSelectedVariantId] = useState<number>(defaultVariant.id);
  const [added, setAdded] = useState(false);

  const selected = sizes.find((v) => v.id === selectedVariantId) ?? defaultVariant;
  const effectivePrice =
    selected.priceOverride != null
      ? selected.priceOverride
      : getEffectivePrice(product.price, product.discountPrice);
  const hasDiscount =
    product.discountPrice != null &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price &&
    selected.priceOverride == null;
  const discountPct = hasDiscount
    ? Math.round(((product.price - (product.discountPrice ?? product.price)) / product.price) * 100)
    : 0;

  const stdImg = product.standardImage || "/images/products/classic-green-std.jpg";
  const cutImg = product.cutoutImage;
  const ih = `${((1 - 0.01) / (1 - (product.headOffset || 0.03)) * 100).toFixed(2)}%`;

  const handleAdd = () => {
    if (selected.stockQty <= 0) return;
    addItem({
      productId: product.id,
      variantId: selected.id || undefined,
      slug: product.slug,
      name: product.name,
      size: selected.size,
      color: selected.color,
      price: effectivePrice,
      image: stdImg,
      maxStock: selected.stockQty,
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className="card seen">
      <div className="card-media">
        {discountPct > 0 && (
          <span className="card-badge" aria-label={`${discountPct}% discount`}>
            -{discountPct}%
          </span>
        )}
      {cutImg ? (
        <Link
          className="im cut tl"
          href={`/product/${product.slug}`}
          data-cur="View"
          aria-label={`View ${product.name}`}
          style={{ ["--ih" as string]: ih }}
        >
          <span className="ab">
            <span className="bk" />
            <ArchOutline />
          </span>
          <span className="md">
            <img
              className="mi"
              src={cutImg}
              alt={`NAQSH ${product.name} Panjabi`}
              loading="lazy"
              decoding="async"
            />
          </span>
          <span className="fd" />
        </Link>
      ) : (
        <Link
          className="im tl"
          href={`/product/${product.slug}`}
          data-cur="View"
          aria-label={`View ${product.name}`}
        >
          <span className="fr">
            <img
              src={stdImg}
              alt={`NAQSH ${product.name} Panjabi`}
              loading="lazy"
            />
          </span>
          <ArchOutline />
        </Link>
      )}
      </div>

      <h3>
        <Link href={`/product/${product.slug}`}>{product.name}</Link>
      </h3>
      <p>{product.type}. Premium Armani fabric.</p>

      <div className="sz" role="group" aria-label="Size">
        {sizes.map((v) => (
          <button
            key={v.id || v.size}
            type="button"
            aria-pressed={v.id === selected.id}
            disabled={v.stockQty <= 0}
            title={v.stockQty <= 0 ? "Out of stock" : `${v.stockQty} in stock`}
            onClick={() => setSelectedVariantId(v.id)}
          >
            {v.size}
          </button>
        ))}
      </div>

      <div className="pr">
        <div className="price-wrap">
          <b>{formatTaka(effectivePrice)}</b>
          {hasDiscount && <span className="price-old">{formatTaka(product.price)}</span>}
        </div>
        <button
          className="add"
          type="button"
          disabled={selected.stockQty <= 0}
          onClick={handleAdd}
        >
          {selected.stockQty <= 0 ? (
            "Sold out"
          ) : added ? (
            "Added \u2713"
          ) : (
            <>
              <ShoppingCart size={13} aria-hidden="true" />
              <span>Add to Cart</span>
            </>
          )}
        </button>
      </div>
      {selected.stockQty <= 0 ? (
        <span className="stock-tag out">Out of stock</span>
      ) : selected.stockQty <= selected.lowStockThreshold ? (
        <span className="stock-tag low">Only {selected.stockQty} left</span>
      ) : null}
    </article>
  );
}
