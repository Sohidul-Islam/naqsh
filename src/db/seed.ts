import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./index";

const DEFAULT_SETTINGS: Record<string, Record<string, unknown>> = {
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
    whatsapp: "8801883503599",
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
  orderStatusConfig: {
    pending: { label: "Pending", color: "#d9c28f", description: "New order received, awaiting confirmation." },
    confirmed: { label: "Confirmed", color: "#60a5fa", description: "Order verified and confirmed by team." },
    processing: { label: "Processing", color: "#a78bfa", description: "Order is being tailored, packed, and prepared." },
    shipped: { label: "Shipped", color: "#38bdf8", description: "Handed over to courier for delivery." },
    delivered: { label: "Delivered", color: "#34d399", description: "Successfully delivered to customer." },
    cancelled: { label: "Cancelled", color: "#f87171", description: "Order cancelled by customer or admin." },
    returned: { label: "Returned", color: "#fb923c", description: "Order returned after delivery." },
  },
};

const SEED_CATEGORIES = [
  {
    name: "Eid-ul-Fitr 2027",
    slug: "eid-ul-fitr-2027",
    description: "The complete NAQSH Eid-ul-Fitr 2027 collection crafted in premium Armani fabric.",
    imageUrl: "/images/products/classic-green-std.jpg",
    sortOrder: 1,
    isActive: true,
  },
  {
    name: "Kurta Pajama",
    slug: "kurta-pajama",
    description: "Refined boot-cut kurta pajama silhouettes with signature N buttons.",
    imageUrl: "/images/products/rich-brown-std.jpg",
    sortOrder: 2,
    isActive: true,
  },
  {
    name: "Pathani",
    slug: "pathani",
    description: "Classic Pathani cuts tailored for modern festive occasions.",
    imageUrl: "/images/products/olive-pathani-std.jpg",
    sortOrder: 3,
    isActive: true,
  },
];

interface SeedProduct {
  name: string;
  slug: string;
  sku: string;
  type: string;
  color: string;
  price: number;
  heroOrder: number;
  headOffset: number;
  story: string;
  specs: [string, string][];
  categorySlugs: string[];
}

const makeSpec = (
  style: string,
  colour: string,
  collar: string,
  placket: string,
  pockets: string,
  trousers: string
): [string, string][] => [
  ["Style", style],
  ["Colour", colour],
  ["Collar", collar],
  ["Placket", placket],
  ["Sleeves", "Full sleeves, buttoned cuffs"],
  ["Buttons", "Signature N button"],
  ["Pockets", pockets],
  ["Trousers", trousers],
];

const SEED_PRODUCTS: SeedProduct[] = [
  {
    name: "Rich Brown",
    slug: "rich-brown",
    sku: "NQ-RB-001",
    type: "Kurta pajama, boot cut",
    color: "Rich Brown",
    price: 5490,
    heroOrder: 2,
    headOffset: 0.0326,
    story:
      "A warm, earthy brown cut clean and modern. The boot-cut trousers give the whole look a sharp, tailored line from shoulder to hem.",
    specs: makeSpec(
      "Kurta pajama, boot cut",
      "Rich brown",
      "Band collar",
      "Short button placket",
      "Side pockets",
      "Boot-cut"
    ),
    categorySlugs: ["eid-ul-fitr-2027", "kurta-pajama"],
  },
  {
    name: "Classic Green",
    slug: "classic-green",
    sku: "NQ-CG-002",
    type: "Kurta pajama, boot cut",
    color: "Deep Forest Green",
    price: 7672,
    heroOrder: 3,
    headOffset: 0.0237,
    story:
      "Deep forest green, the colour of quiet confidence. Rich in low light, striking in daylight, with the same sharp boot-cut line.",
    specs: makeSpec(
      "Kurta pajama, boot cut",
      "Deep forest green",
      "Band collar",
      "Short button placket",
      "Side pockets",
      "Boot-cut"
    ),
    categorySlugs: ["eid-ul-fitr-2027", "kurta-pajama"],
  },
  {
    name: "Olive Pathani",
    slug: "olive-pathani",
    sku: "NQ-OP-003",
    type: "Pathani, shirt collar",
    color: "Muted Olive Green",
    price: 4350,
    heroOrder: 1,
    headOffset: 0.0415,
    story:
      "A muted olive in the classic Pathani cut. The shirt collar and full button placket dress up easily for a family gathering or a festive evening.",
    specs: makeSpec(
      "Pathani",
      "Muted olive green",
      "Shirt collar",
      "Full button placket",
      "Side pockets",
      "Salwar-style"
    ),
    categorySlugs: ["eid-ul-fitr-2027", "pathani"],
  },
  {
    name: "Dark Chocolate",
    slug: "dark-chocolate",
    sku: "NQ-DC-004",
    type: "Pathani, band collar",
    color: "Dark Chocolate Brown",
    price: 6380,
    heroOrder: 4,
    headOffset: 0.0704,
    story:
      "Dark chocolate brown with a structured band collar and a neat chest pocket. Understated, warm and unmistakably premium.",
    specs: makeSpec(
      "Pathani",
      "Dark chocolate brown",
      "Band collar",
      "Four-button placket",
      "Chest pocket and side pockets",
      "Gathered salwar-style"
    ),
    categorySlugs: ["eid-ul-fitr-2027", "pathani"],
  },
  {
    name: "Mushroom Taupe",
    slug: "mushroom-taupe",
    sku: "NQ-MT-005",
    type: "Pathani, chest pocket",
    color: "Mushroom Taupe",
    price: 3620,
    heroOrder: 5,
    headOffset: 0.0674,
    story:
      "A soft, refined mushroom taupe. Light on the eye and easy to wear, with a band collar and chest pocket for a clean, modern finish.",
    specs: makeSpec(
      "Pathani",
      "Mushroom taupe",
      "Band collar",
      "Button placket",
      "Chest pocket and side pockets",
      "Gathered salwar-style"
    ),
    categorySlugs: ["eid-ul-fitr-2027", "pathani"],
  },
];

const SIZES = ["M", "L", "XL", "XXL"] as const;

async function main() {
  const db = getDb();
  console.log("Seeding NAQSH database...");

  // 1. Seed Admin User
  const adminEmail = (process.env.ADMIN_SEED_EMAIL || "admin@naqshbd.com").toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || "ChangeMeNow123!";
  const adminName = process.env.ADMIN_SEED_NAME || "NAQSH Admin";

  const existingAdmin = await db
    .select({ id: schema.adminUsers.id })
    .from(schema.adminUsers)
    .where(eq(schema.adminUsers.email, adminEmail))
    .limit(1);

  if (existingAdmin.length === 0) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await db.insert(schema.adminUsers).values({
      email: adminEmail,
      name: adminName,
      passwordHash,
      role: "super_admin",
      isActive: true,
    });
    console.log(`Created admin user: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  // 2. Seed Store Settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db
      .insert(schema.storeSettings)
      .values({ key, value })
      .onConflictDoNothing({ target: schema.storeSettings.key });
  }
  console.log("Seeded store settings.");

  // 3. Seed Categories
  const categoryIdBySlug = new Map<string, number>();
  for (const cat of SEED_CATEGORIES) {
    const [existing] = await db
      .select({ id: schema.categories.id })
      .from(schema.categories)
      .where(eq(schema.categories.slug, cat.slug))
      .limit(1);

    if (existing) {
      categoryIdBySlug.set(cat.slug, existing.id);
    } else {
      const [inserted] = await db
        .insert(schema.categories)
        .values(cat)
        .returning({ id: schema.categories.id });
      categoryIdBySlug.set(cat.slug, inserted.id);
    }
  }
  console.log(`Seeded ${categoryIdBySlug.size} categories.`);

  // 4. Seed Products, Images, Categories, and Variants
  for (const p of SEED_PRODUCTS) {
    const [existing] = await db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(eq(schema.products.slug, p.slug))
      .limit(1);

    let productId: number;
    if (existing) {
      productId = existing.id;
    } else {
      const [inserted] = await db
        .insert(schema.products)
        .values({
          name: p.name,
          slug: p.slug,
          sku: p.sku,
          type: p.type,
          description: p.story,
          price: p.price,
          discountPrice: null,
          isPublished: true,
          isFeatured: true,
          heroOrder: p.heroOrder,
          specs: p.specs,
          headOffset: p.headOffset,
        })
        .returning({ id: schema.products.id });
      productId = inserted.id;

      // Seed images
      await db.insert(schema.productImages).values([
        {
          productId,
          url: `/images/products/${p.slug}-std.jpg`,
          kind: "standard",
          altText: `NAQSH ${p.name} Panjabi`,
          sortOrder: 1,
        },
        {
          productId,
          url: `/images/products/${p.slug}-cut.webp`,
          kind: "cutout",
          altText: `NAQSH ${p.name} Panjabi cutout`,
          sortOrder: 2,
        },
        {
          productId,
          url: `/images/products/${p.slug}-hd.webp`,
          kind: "hd",
          altText: `NAQSH ${p.name} Panjabi HD`,
          sortOrder: 3,
        },
      ]);

      // Seed variants
      await db.insert(schema.productVariants).values(
        SIZES.map((size) => ({
          productId,
          sku: `${p.sku}-${size}`,
          size,
          color: p.color,
          stockQty: 15,
          lowStockThreshold: 4,
          isActive: true,
        }))
      );
    }

    // Link categories idempotently
    for (const catSlug of p.categorySlugs) {
      const catId = categoryIdBySlug.get(catSlug);
      if (catId) {
        await db
          .insert(schema.productCategories)
          .values({ productId, categoryId: catId })
          .onConflictDoNothing();
      }
    }
  }
  console.log(`Seeded ${SEED_PRODUCTS.length} products with images and variants.`);

  // 5. Seed Banners
  const existingBanners = await db.select({ id: schema.banners.id }).from(schema.banners).limit(1);
  if (existingBanners.length === 0) {
    await db.insert(schema.banners).values([
      {
        title: "Eid-ul-Fitr 2027",
        subtitle: "This Eid-ul-Fitr, make your presence an expression of distinction.",
        description: "The NAQSH Eid-ul-Fitr 2027 Collection in premium Armani fabric.",
        ctaText: "Discover the Eid Collection",
        ctaLink: "/#collection",
        placement: "hero",
        sortOrder: 1,
        isActive: true,
      },
      {
        title: "Order now before stock out!",
        subtitle: "Eid-ul-Fitr 2027",
        description:
          "The Eid-ul-Fitr 2027 Collection is here. Choose your Panjabi, pick your size and place your order today.",
        ctaText: "Shop the collection",
        ctaLink: "/shop",
        placement: "drop",
        sortOrder: 1,
        isActive: true,
      },
    ]);
    console.log("Seeded default banners.");
  }

  console.log("NAQSH database seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
