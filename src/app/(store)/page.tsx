import React from "react";
import Link from "next/link";
import { Ornament } from "@/components/store/BrandSvgs";
import { CollectionRail } from "@/components/store/CollectionRail";
import { CountdownDrop } from "@/components/store/CountdownDrop";
import { HeroSection } from "@/components/store/HeroSection";
import { ReviewRing } from "@/components/store/ReviewRing";
import { isDatabaseConfigured } from "@/db";
import { listBanners } from "@/services/bannerService";
import { getCachedFeaturedProducts } from "@/services/productService";
import { getStoreSettings } from "@/services/settingsService";

export const dynamic = "force-dynamic";

function isArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export default async function HomePage() {
  const dbReady = isDatabaseConfigured();
  const [settings, allProductsRes, banners] = await Promise.all([
    getStoreSettings(),
    getCachedFeaturedProducts().catch(() => ({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    })),
    listBanners({ activeOnly: true }).catch(() => []),
  ]);

  const heroProducts = [...allProductsRes.items]
    .sort((a, b) => (a.heroOrder ?? 999) - (b.heroOrder ?? 999))
    .slice(0, 5);

  const heroBanner = banners.find((b) => b.placement === "hero") ?? null;
  const dropBanner = banners.find((b) => b.placement === "drop") ?? null;

  const rawAnnouncements = settings.announcements?.items?.filter(Boolean) ?? [];
  const showAnnouncementBar =
    Boolean(settings.announcements?.enabled) && rawAnnouncements.length > 0;
  const repeatCount = rawAnnouncements.length > 0
    ? Math.max(2, Math.ceil(6 / rawAnnouncements.length))
    : 0;
  const announcementLoop = Array.from({ length: repeatCount }).flatMap(
    () => rawAnnouncements
  );

  return (
    <div id="home">
      <HeroSection heroProducts={heroProducts} heroBanner={heroBanner} />

      {showAnnouncementBar && (
        <div className="mq" role="region" aria-label="Store announcements">
          <div className="mq-track">
            <div className="mt">
              {announcementLoop.map((text, i) => (
                <React.Fragment key={`a-${i}`}>
                  <span className={isArabicText(text) ? "ca" : "ce"}>{text}</span>
                  <b aria-hidden="true">{"\u2726"}</b>
                </React.Fragment>
              ))}
              {announcementLoop.map((text, i) => (
                <React.Fragment key={`b-${i}`}>
                  <span className={isArabicText(text) ? "ca" : "ce"}>{text}</span>
                  <b aria-hidden="true">{"\u2726"}</b>
                </React.Fragment>
              ))}
            </div>
          </div>
          {settings.announcements.ctaText && (
            <Link
              className="mq-cta"
              href={settings.announcements.ctaLink || "/shop"}
            >
              {settings.announcements.ctaText} &rarr;
            </Link>
          )}
        </div>
      )}

      {!dbReady && (
        <div className="db-banner">
          Database is not connected yet. Set <code>DATABASE_URL</code> and run{" "}
          <code>npm run db:push</code> and <code>npm run db:seed</code> to load live
          products, banners, and orders.
        </div>
      )}

      {settings.announcements?.showCountdown !== false && (
        <CountdownDrop
          targetIso={settings.campaign.eidCountdownIso}
          countdownNote={settings.campaign.countdownNote}
          dropBanner={dropBanner}
        />
      )}

      <section id="eid">
        <div className="eid">
          <div>
            <div style={{ display: "flex" }}>
              <Ornament />
            </div>
            <h2>The NAQSH Eid-ul-Fitr 2027 Collection</h2>
            <p className="l">
              Where timeless Bengali heritage meets modern sophistication. Discover
              the Eid Collection by NAQSH.
            </p>
            <Link className="btn" href="/shop">
              View the collection
            </Link>
          </div>
          <div>
            <div className="ft">
              <h3>Premium fabric</h3>
              <p>
                Soft, light and breathable Armani fabric that sits well on the body
                and falls cleanly.
              </p>
            </div>
            <div className="ft">
              <h3>Fine stitching</h3>
              <p>Sharp plackets, clean seams and finishing you can see up close.</p>
            </div>
            <div className="ft nb">
              <div className="bt">
                <svg viewBox="0 0 87 82" aria-hidden="true">
                  <use href="#mono" />
                </svg>
              </div>
              <div>
                <h3>The N button</h3>
                <p>
                  Every NAQSH Panjabi carries a signature button marked with our N
                  monogram.
                </p>
              </div>
            </div>
            <div className="ft">
              <h3>Authentic design</h3>
              <p>Traditional Bengali cuts, refined for the modern man.</p>
            </div>
          </div>
        </div>
      </section>

      <CollectionRail products={allProductsRes.items} />

      <section className="svc" aria-label="Order support">
        <div>
          <h3>Order support</h3>
          <p>
            <a href={`https://wa.me/${settings.contact.whatsapp}`}>
              WhatsApp {settings.contact.phone}
            </a>
          </p>
        </div>
      </section>

      <ReviewRing />

      <section className="story" id="story">
        <svg className="big" viewBox="0 0 87 82" aria-hidden="true">
          <use href="#mono" />
        </svg>
        <Ornament />
        <h2>Naqsh is the mark you leave behind.</h2>
        <p>
          Every Panjabi we make is built to leave one: quality fabric, fine stitching
          and a traditional design cut for the modern man.
        </p>
      </section>
    </div>
  );
}
