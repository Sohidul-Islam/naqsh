import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb, getHttpDb, isDatabaseConfigured, schema } from "@/db";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";
import type { StorefrontSettings } from "@/lib/types";

export const DEFAULT_STORE_SETTINGS: StorefrontSettings = {
  delivery: {
    dhaka: 70,
    out: 130,
  },
  payment: {
    bkash: "01883503599",
    nagad: "01883503599",
    rocket: "01883503599",
    upay: "01883503599",
  },
  contact: {
    whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "8801883503599",
    phone: "01883503599",
    email: "naqshbd.org.bd@gmail.com",
    careerEmail: "naqshbd.org.bd@gmail.com",
    ownerName: "K.A.H Pavel",
    facebookUrl: "https://www.facebook.com/naqsh.original",
  },
  campaign: {
    eidCountdownIso: "2027-03-09T18:00:00.000Z",
    collectionLabel: "Eid-ul-Fitr 2027",
    countdownNote:
      "Eid-ul-Fitr 2027 is expected around 10 March, subject to moon sighting.",
  },
  announcements: {
    enabled: true,
    items: [
      "Eid-ul-Fitr 2027 Collection — Now Live",
      "عيد مبارك · Eid Mubarak",
      "Inside & Outside Dhaka Express Delivery",
    ],
    ctaText: "Shop Now",
    ctaLink: "/shop",
    showCountdown: true,
  },
  orderStatusConfig: {
    pending: {
      label: "Pending",
      color: "#d9c28f",
      description: "New order received, awaiting confirmation.",
    },
    confirmed: {
      label: "Confirmed",
      color: "#60a5fa",
      description: "Order verified and confirmed by team.",
    },
    processing: {
      label: "Processing",
      color: "#a78bfa",
      description: "Order is being tailored, packed, and prepared.",
    },
    shipped: {
      label: "Shipped",
      color: "#38bdf8",
      description: "Handed over to courier for delivery.",
    },
    delivered: {
      label: "Delivered",
      color: "#34d399",
      description: "Successfully delivered to customer.",
    },
    cancelled: {
      label: "Cancelled",
      color: "#f87171",
      description: "Order cancelled by customer or admin.",
    },
    returned: {
      label: "Returned",
      color: "#fb923c",
      description: "Order returned after delivery.",
    },
  },
};

async function fetchStoreSettingsFromDb(): Promise<StorefrontSettings> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_STORE_SETTINGS;
  }

  try {
    const db = getHttpDb();
    const rows = await db.select().from(schema.storeSettings);
    const map = new Map<string, Record<string, unknown>>();
    for (const row of rows) {
      map.set(row.key, row.value);
    }

    const delivery = (map.get("delivery") ?? {}) as Partial<StorefrontSettings["delivery"]>;
    const payment = (map.get("payment") ?? {}) as Partial<StorefrontSettings["payment"]>;
    const contact = (map.get("contact") ?? {}) as Partial<StorefrontSettings["contact"]>;
    const campaign = (map.get("campaign") ?? {}) as Partial<StorefrontSettings["campaign"]>;
    const announcements = (map.get("announcements") ?? {}) as Partial<
      StorefrontSettings["announcements"]
    >;
    const orderStatusConfig = (map.get("orderStatusConfig") ??
      {}) as Partial<StorefrontSettings["orderStatusConfig"]>;

    return {
      delivery: { ...DEFAULT_STORE_SETTINGS.delivery, ...delivery },
      payment: { ...DEFAULT_STORE_SETTINGS.payment, ...payment },
      contact: { ...DEFAULT_STORE_SETTINGS.contact, ...contact },
      campaign: { ...DEFAULT_STORE_SETTINGS.campaign, ...campaign },
      announcements: {
        ...DEFAULT_STORE_SETTINGS.announcements,
        ...announcements,
        items: Array.isArray(announcements.items)
          ? announcements.items.filter((s) => typeof s === "string" && s.trim().length > 0)
          : DEFAULT_STORE_SETTINGS.announcements.items,
      },
      orderStatusConfig: {
        ...DEFAULT_STORE_SETTINGS.orderStatusConfig,
        ...orderStatusConfig,
      },
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

const getCachedStoreSettings = unstable_cache(
  fetchStoreSettingsFromDb,
  ["store-settings"],
  { revalidate: 60, tags: [CACHE_TAGS.settings] }
);

export async function getStoreSettings(): Promise<StorefrontSettings> {
  if (!isDatabaseConfigured()) return DEFAULT_STORE_SETTINGS;
  return getCachedStoreSettings();
}

export async function getFreshStoreSettings(): Promise<StorefrontSettings> {
  return fetchStoreSettingsFromDb();
}

export async function updateStoreSettings(
  updates: Partial<StorefrontSettings>
): Promise<StorefrontSettings> {
  const db = getDb();
  const entries = (Object.entries(updates) as Array<[string, unknown]>).filter(
    (entry): entry is [string, Record<string, unknown>] =>
      entry[1] !== undefined && entry[1] !== null && typeof entry[1] === "object"
  );

  for (const [key, value] of entries) {
    const existing = await db
      .select({ key: schema.storeSettings.key })
      .from(schema.storeSettings)
      .where(eq(schema.storeSettings.key, key))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(schema.storeSettings)
        .set({ value, updatedAt: new Date() })
        .where(eq(schema.storeSettings.key, key));
    } else {
      await db.insert(schema.storeSettings).values({ key, value, updatedAt: new Date() });
    }
  }

  invalidateCacheTag(CACHE_TAGS.settings);
  return fetchStoreSettingsFromDb();
}
