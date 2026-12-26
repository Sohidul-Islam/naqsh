"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, Ruler, ShoppingCart } from "lucide-react";
import { formatTaka, getEffectivePrice } from "@/lib/format";
import type { ProductDTO, StorefrontSettings } from "@/lib/types";
import { ArchOutline, BagIcon, Ornament } from "./BrandSvgs";
import { useCart } from "./CartProvider";
import { ZoomModal } from "./ZoomModal";

const OCCASION = "Eid-ul-Fitr, family gatherings, weddings and festive evenings.";

export function ProductDetailClient({
  product,
  relatedProducts,
  settings,
}: {
  product: ProductDTO;
  relatedProducts: ProductDTO[];
  settings: StorefrontSettings;
}) {
  const router = useRouter();
  const { addItem, openCart } = useCart();

  const activeVariants = product.variants.filter((v) => v.isActive);
  const defaultVariant =
    activeVariants.find((v) => v.size === "L" && v.stockQty > 0) ??
    activeVariants.find((v) => v.stockQty > 0) ??
    activeVariants[0];

  const [selectedVariantId, setSelectedVariantId] = useState<number>(
    defaultVariant?.id ?? 0
  );
  const [zoomOpen, setZoomOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const galleryImages = product.images.filter((i) => i.kind !== "hd");
  const initialImg =
    product.cutoutImage ??
    product.standardImage ??
    galleryImages[0]?.url ??
    "/images/products/classic-green-std.jpg";
  const [activeImage, setActiveImage] = useState<string>(initialImg);

  const selected =
    activeVariants.find((v) => v.id === selectedVariantId) ?? defaultVariant;

  const effectivePrice =
    selected?.priceOverride != null
      ? selected.priceOverride
      : getEffectivePrice(product.price, product.discountPrice);
  const hasDiscount =
    product.discountPrice != null &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price &&
    selected?.priceOverride == null;

  const isCutoutActive = Boolean(product.cutoutImage && activeImage === product.cutoutImage);
  const ih = `${((1 - 0.01) / (1 - (product.headOffset || 0.03)) * 100).toFixed(2)}%`;

  const handleAddToBag = (goCheckout: boolean) => {
    if (!selected || selected.stockQty <= 0) return;
    addItem({
      productId: product.id,
      variantId: selected.id,
      slug: product.slug,
      name: product.name,
      size: selected.size,
      color: selected.color,
      price: effectivePrice,
      image: product.standardImage || activeImage,
      maxStock: selected.stockQty,
    });
    if (goCheckout) {
      router.push("/checkout");
    } else {
      openCart();
    }
  };

  const uniqueColors = Array.from(new Set(activeVariants.map((v) => v.color)));

  return (
    <article id="pdp">
      <div className="pd">
        <Link className="back" href="/shop">
          &larr; Back to the collection
        </Link>
        <div className="pg">
          <div className="pvw">
            {isCutoutActive ? (
              <div
                className="pv im cut tl"
                data-cur="Zoom"
                role="button"
                tabIndex={0}
                aria-label={`View ${product.name} in HD`}
                style={{ ["--ih" as string]: ih }}
                onClick={() => setZoomOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setZoomOpen(true);
                  }
                }}
              >
                <span className="ab">
                  <span className="bk" />
                  <ArchOutline />
                </span>
                <span className="md">
                  <img
                    className="mi"
                    src={activeImage}
                    alt={`NAQSH ${product.name} Panjabi`}
                  />
                </span>
                <span className="fd" />
              </div>
            ) : (
              <div
                className="pv tl"
                data-cur="Zoom"
                role="button"
                tabIndex={0}
                aria-label={`Zoom ${product.name} photo`}
                onClick={() => setZoomOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setZoomOpen(true);
                  }
                }}
              >
                <span className="fr">
                  <img src={activeImage} alt={`NAQSH ${product.name} Panjabi`} />
                </span>
                <ArchOutline />
              </div>
            )}
            <button
              className="zb"
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Zoom photo"
            >
              +
            </button>
            <p className="zh">Tap the photo to see it in HD</p>

            {galleryImages.length > 1 && (
              <div className="pdp-thumbs" aria-label="Product gallery">
                {galleryImages.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    className={`pdp-thumb ${activeImage === img.url ? "active" : ""}`}
                    onClick={() => setActiveImage(img.url)}
                    aria-label={img.altText || `View ${img.kind} image`}
                  >
                    <img src={img.url} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt">
            <div style={{ display: "flex" }}>
              <Ornament />
            </div>
            <h1 id="pn">{product.name}</h1>
            <p className="ptype">
              {product.type}
              {product.sku ? ` · SKU ${product.sku}` : ""}
            </p>
            <p className="pp">
              <b>{formatTaka(effectivePrice)}</b>
              {hasDiscount && (
                <span className="price-old" style={{ marginLeft: 10 }}>
                  {formatTaka(product.price)}
                </span>
              )}
              <small>incl. VAT</small>
            </p>
            <p className="pstory">{product.description}</p>

            {uniqueColors.length > 1 && (
              <p style={{ fontSize: 13, opacity: 0.75, marginBottom: 8 }}>
                Colour: {selected?.color}
              </p>
            )}

            <div className="sz-head">
              <span className="sz-lbl">Select size</span>
              <button
                type="button"
                className="sg-btn"
                onClick={() => setSizeGuideOpen(true)}
              >
                <Ruler size={14} aria-hidden="true" />
                <span>Size Guide</span>
              </button>
            </div>

            <div className="sz" role="group" aria-label="Size">
              {activeVariants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={v.id === selected?.id}
                  disabled={v.stockQty <= 0}
                  title={v.stockQty <= 0 ? "Out of stock" : `${v.stockQty} available`}
                  onClick={() => setSelectedVariantId(v.id)}
                >
                  {v.size}
                </button>
              ))}
            </div>

            {activeVariants.some((v) => v.stockQty <= 0) && (
              <p style={{ fontSize: 12, color: "#fca5a5", marginBottom: 8 }}>
                Out of stock:{" "}
                {activeVariants
                  .filter((v) => v.stockQty <= 0)
                  .map((v) => v.size)
                  .join(", ")}
              </p>
            )}

            {selected && (
              <p
                className={`stock-tag ${
                  selected.stockQty <= 0
                    ? "out"
                    : selected.stockQty <= selected.lowStockThreshold
                      ? "low"
                      : ""
                }`}
                style={{ marginBottom: 14 }}
              >
                {selected.stockQty <= 0
                  ? "Currently out of stock"
                  : selected.stockQty <= selected.lowStockThreshold
                    ? `Low stock — only ${selected.stockQty} left`
                    : `In stock (${selected.stockQty} available)`}
              </p>
            )}

            <div className="acts">
              <button
                className="btn gold"
                type="button"
                disabled={!selected || selected.stockQty <= 0}
                onClick={() => handleAddToBag(false)}
              >
                {!selected || selected.stockQty <= 0 ? (
                  "Out of stock"
                ) : (
                  <>
                    <ShoppingCart size={15} aria-hidden="true" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>
              <button
                className="btn"
                type="button"
                disabled={!selected || selected.stockQty <= 0}
                onClick={() => handleAddToBag(true)}
              >
                Buy it now
              </button>
            </div>

            {settings.contact.whatsapp && (
              <a
                className="pdp-wa"
                href={`https://wa.me/${settings.contact.whatsapp}?text=${encodeURIComponent(
                  `Assalamu Alaikum NAQSH, I have a question about ${product.name}${selected ? ` (Size ${selected.size}, ${formatTaka(effectivePrice)})` : ""}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={15} aria-hidden="true" />
                <span>Ask on WhatsApp about this Panjabi</span>
              </a>
            )}

            <div className="sbuy">
              <div>
                <b>{formatTaka(effectivePrice)}</b>
                <small>{product.name}</small>
              </div>
              <button
                className="btn gold"
                type="button"
                disabled={!selected || selected.stockQty <= 0}
                onClick={() => handleAddToBag(false)}
              >
                {!selected || selected.stockQty <= 0 ? (
                  "Sold out"
                ) : (
                  <>
                    <ShoppingCart size={14} aria-hidden="true" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>
            </div>

            {product.specs.length > 0 && (
              <dl className="sp">
                {product.specs.map(([label, val]) => (
                  <React.Fragment key={label}>
                    <dt>{label}</dt>
                    <dd>{val}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}

            <div className="ft">
              <h3>Premium fabric</h3>
              <p>
                Premium Armani fabric: very soft, lightweight and breathable.
                Photographed with matching trousers.
              </p>
            </div>
            <div className="ft">
              <h3>Delivery</h3>
              <p>
                Choose your payment method at checkout. Delivery{" "}
                {formatTaka(settings.delivery.dhaka)} inside Dhaka,{" "}
                {formatTaka(settings.delivery.out)} outside Dhaka.
              </p>
            </div>
            <div className="ft">
              <h3>Made for</h3>
              <p>{OCCASION}</p>
            </div>
            <div className="ft nb">
              <div className="bt">
                <svg viewBox="0 0 87 82" aria-hidden="true">
                  <use href="#mono" />
                </svg>
              </div>
              <div>
                <h3>The N button</h3>
                <p>A signature button marked with the NAQSH N monogram.</p>
              </div>
            </div>
            <div className="ft nb">
              <BagIcon />
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <section className="more">
            <h2>More from the Eid Collection</h2>
            <div className="mr">
              {relatedProducts.map((x) => (
                <Link key={x.id} href={`/product/${x.slug}`}>
                  <img
                    src={x.standardImage || "/images/products/classic-green-std.jpg"}
                    alt={x.name}
                    loading="lazy"
                  />
                  {x.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <ZoomModal
        src={product.hdImage || activeImage}
        alt={`NAQSH ${product.name} Panjabi, full photo`}
        isOpen={zoomOpen}
        onClose={() => setZoomOpen(false)}
      />

      {sizeGuideOpen && (
        <div
          className="sg-ov"
          role="dialog"
          aria-modal="true"
          aria-label="Panjabi Size Guide"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div className="sg-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="cx"
              aria-label="Close size guide"
              onClick={() => setSizeGuideOpen(false)}
            >
              &times;
            </button>
            <h3>Panjabi Size Guide</h3>
            <p className="sg-note">Measurements in inches (standard Bangladeshi tailored fit).</p>
            <div className="sg-table-wrap">
              <table className="sg-table">
                <thead>
                  <tr>
                    <th>Size</th>
                    <th>Chest</th>
                    <th>Length</th>
                    <th>Shoulder</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>M (40)</td>
                    <td>40&quot;</td>
                    <td>42&quot;</td>
                    <td>18&quot;</td>
                  </tr>
                  <tr>
                    <td>L (42)</td>
                    <td>42&quot;</td>
                    <td>44&quot;</td>
                    <td>19&quot;</td>
                  </tr>
                  <tr>
                    <td>XL (44)</td>
                    <td>44&quot;</td>
                    <td>45&quot;</td>
                    <td>20&quot;</td>
                  </tr>
                  <tr>
                    <td>XXL (46)</td>
                    <td>46&quot;</td>
                    <td>46&quot;</td>
                    <td>21&quot;</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="sg-tip">
              Fit tip: If you are between sizes or prefer a relaxed festive drape, choose one size up.
            </p>
          </div>
        </div>
      )}
    </article>
  );
}
