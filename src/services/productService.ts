import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getDb, getHttpDb, isDatabaseConfigured, schema } from "@/db";
import type { ProductImageKind } from "@/db/schema";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";
import { slugify } from "@/lib/format";
import type {
  CategorySummaryDTO,
  PaginatedResult,
  ProductDTO,
  ProductImageDTO,
  ProductVariantDTO,
} from "@/lib/types";

export interface ProductQueryOptions {
  search?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  inStockOnly?: boolean;
  publishedOnly?: boolean;
  publishedFilter?: "published" | "draft";
  featuredOnly?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "featured" | "name";
  page?: number;
  pageSize?: number;
}

export interface ProductInput {
  name: string;
  slug?: string;
  sku: string;
  type: string;
  description: string;
  price: number;
  costPrice?: number;
  discountPrice?: number | null;
  isPublished: boolean;
  isFeatured: boolean;
  heroOrder?: number | null;
  headOffset: number;
  specs: [string, string][];
  categoryIds: number[];
  images: Array<{
    url: string;
    kind: ProductImageKind;
    altText: string;
    sortOrder: number;
    metadata?: Record<string, unknown>;
  }>;
  variants: Array<{
    id?: number;
    sku: string;
    size: string;
    color: string;
    priceOverride?: number | null;
    costOverride?: number | null;
    stockQty: number;
    lowStockThreshold: number;
    isActive: boolean;
  }>;
}

async function hydrateProducts(
  productRows: (typeof schema.products.$inferSelect)[]
): Promise<ProductDTO[]> {
  if (productRows.length === 0) return [];
  const db = getHttpDb();
  const ids = productRows.map((p) => p.id);

  const [imgRows, varRows, catRows] = await Promise.all([
    db
      .select()
      .from(schema.productImages)
      .where(inArray(schema.productImages.productId, ids))
      .orderBy(asc(schema.productImages.sortOrder), asc(schema.productImages.id)),
    db
      .select()
      .from(schema.productVariants)
      .where(inArray(schema.productVariants.productId, ids))
      .orderBy(asc(schema.productVariants.id)),
    db
      .select({
        productId: schema.productCategories.productId,
        id: schema.categories.id,
        name: schema.categories.name,
        slug: schema.categories.slug,
        description: schema.categories.description,
        imageUrl: schema.categories.imageUrl,
        sortOrder: schema.categories.sortOrder,
        isActive: schema.categories.isActive,
      })
      .from(schema.productCategories)
      .innerJoin(
        schema.categories,
        eq(schema.productCategories.categoryId, schema.categories.id)
      )
      .where(inArray(schema.productCategories.productId, ids)),
  ]);

  const imagesMap = new Map<number, ProductImageDTO[]>();
  for (const img of imgRows) {
    const arr = imagesMap.get(img.productId) ?? [];
    arr.push({
      id: img.id,
      url: img.url,
      kind: img.kind,
      altText: img.altText,
      sortOrder: img.sortOrder,
      metadata: img.metadata,
    });
    imagesMap.set(img.productId, arr);
  }

  const variantsMap = new Map<number, ProductVariantDTO[]>();
  for (const v of varRows) {
    const arr = variantsMap.get(v.productId) ?? [];
    arr.push({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceOverride: v.priceOverride,
      costOverride: v.costOverride,
      stockQty: v.stockQty,
      lowStockThreshold: v.lowStockThreshold,
      isActive: v.isActive,
    });
    variantsMap.set(v.productId, arr);
  }

  const categoriesMap = new Map<number, CategorySummaryDTO[]>();
  for (const c of catRows) {
    const arr = categoriesMap.get(c.productId) ?? [];
    arr.push({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      imageUrl: c.imageUrl,
      sortOrder: c.sortOrder,
      isActive: c.isActive,
    });
    categoriesMap.set(c.productId, arr);
  }

  return productRows.map((p) => {
    const images = imagesMap.get(p.id) ?? [];
    const variants = variantsMap.get(p.id) ?? [];
    const categories = categoriesMap.get(p.id) ?? [];

    const std =
      images.find((i) => i.kind === "standard")?.url ??
      images.find((i) => i.kind === "gallery")?.url ??
      images[0]?.url ??
      null;
    const cut = images.find((i) => i.kind === "cutout")?.url ?? null;
    const hd = images.find((i) => i.kind === "hd")?.url ?? std;
    const totalStock = variants
      .filter((v) => v.isActive)
      .reduce((acc, v) => acc + v.stockQty, 0);

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      type: p.type,
      description: p.description,
      price: p.price,
      costPrice: p.costPrice ?? 0,
      discountPrice: p.discountPrice,
      isPublished: p.isPublished,
      isFeatured: p.isFeatured,
      heroOrder: p.heroOrder,
      specs: Array.isArray(p.specs) ? p.specs : [],
      headOffset: p.headOffset,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      standardImage: std,
      cutoutImage: cut,
      hdImage: hd,
      totalStock,
      images,
      variants,
      categories,
    };
  });
}

export async function listProducts(
  options: ProductQueryOptions = {}
): Promise<PaginatedResult<ProductDTO>> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 12));

  if (!isDatabaseConfigured()) {
    return { items: [], total: 0, page, pageSize, totalPages: 0 };
  }

  const db = getHttpDb();
  const conditions: SQL[] = [];

  if (options.publishedOnly) {
    conditions.push(eq(schema.products.isPublished, true));
  } else if (options.publishedFilter === "published") {
    conditions.push(eq(schema.products.isPublished, true));
  } else if (options.publishedFilter === "draft") {
    conditions.push(eq(schema.products.isPublished, false));
  }
  if (options.featuredOnly) {
    conditions.push(eq(schema.products.isFeatured, true));
  }
  if (options.search?.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.products.name, q),
        ilike(schema.products.type, q),
        ilike(schema.products.sku, q),
        ilike(schema.products.description, q)
      )!
    );
  }

  if (options.categorySlug?.trim()) {
    const [cat] = await db
      .select({ id: schema.categories.id })
      .from(schema.categories)
      .where(eq(schema.categories.slug, options.categorySlug.trim()))
      .limit(1);
    if (!cat) {
      return { items: [], total: 0, page, pageSize, totalPages: 0 };
    }
    const links = await db
      .select({ productId: schema.productCategories.productId })
      .from(schema.productCategories)
      .where(eq(schema.productCategories.categoryId, cat.id));
    if (links.length === 0) {
      return { items: [], total: 0, page, pageSize, totalPages: 0 };
    }
    conditions.push(
      inArray(
        schema.products.id,
        links.map((l) => l.productId)
      )
    );
  }

  if (options.minPrice != null && Number.isFinite(options.minPrice) && options.minPrice > 0) {
    conditions.push(
      sql`coalesce(${schema.products.discountPrice}, ${schema.products.price}) >= ${Math.floor(options.minPrice)}`
    );
  }
  if (options.maxPrice != null && Number.isFinite(options.maxPrice) && options.maxPrice > 0) {
    conditions.push(
      sql`coalesce(${schema.products.discountPrice}, ${schema.products.price}) <= ${Math.floor(options.maxPrice)}`
    );
  }

  if (options.size?.trim() || options.inStockOnly) {
    const varConds: SQL[] = [eq(schema.productVariants.isActive, true)];
    if (options.size?.trim()) {
      varConds.push(eq(schema.productVariants.size, options.size.trim().toUpperCase()));
    }
    if (options.inStockOnly) {
      varConds.push(sql`${schema.productVariants.stockQty} > 0`);
    }
    const matchingVars = await db
      .select({ productId: schema.productVariants.productId })
      .from(schema.productVariants)
      .where(and(...varConds));
    const matchedIds = Array.from(new Set(matchingVars.map((v) => v.productId)));
    if (matchedIds.length === 0) {
      return { items: [], total: 0, page, pageSize, totalPages: 0 };
    }
    conditions.push(inArray(schema.products.id, matchedIds));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  let orderByCols;
  switch (options.sort) {
    case "price_asc":
      orderByCols = [
        asc(sql`coalesce(${schema.products.discountPrice}, ${schema.products.price})`),
        asc(schema.products.id),
      ];
      break;
    case "price_desc":
      orderByCols = [
        desc(sql`coalesce(${schema.products.discountPrice}, ${schema.products.price})`),
        asc(schema.products.id),
      ];
      break;
    case "name":
      orderByCols = [asc(schema.products.name)];
      break;
    case "featured":
      orderByCols = [
        desc(schema.products.isFeatured),
        asc(sql`coalesce(${schema.products.heroOrder}, 999)`),
        asc(schema.products.id),
      ];
      break;
    case "newest":
    default:
      orderByCols = [desc(schema.products.createdAt), desc(schema.products.id)];
      break;
  }

  const [[countRow], rows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.products)
      .where(whereClause),
    db
      .select()
      .from(schema.products)
      .where(whereClause)
      .orderBy(...orderByCols)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ]);

  const total = countRow?.count ?? 0;

  const items = await hydrateProducts(rows);
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getHeroProducts(): Promise<ProductDTO[]> {
  if (!isDatabaseConfigured()) return [];
  const db = getHttpDb();
  const rows = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.isPublished, true))
    .orderBy(asc(sql`coalesce(${schema.products.heroOrder}, 999)`), asc(schema.products.id))
    .limit(5);
  return hydrateProducts(rows);
}

export const getCachedFeaturedProducts = unstable_cache(
  async () =>
    listProducts({ publishedOnly: true, sort: "featured", pageSize: 20 }),
  ["featured-products"],
  { revalidate: 60, tags: [CACHE_TAGS.products] }
);

export async function listCachedStoreProducts(
  options: ProductQueryOptions = {}
): Promise<PaginatedResult<ProductDTO>> {
  const normalized: ProductQueryOptions = {
    search: options.search?.trim() || undefined,
    categorySlug: options.categorySlug?.trim() || undefined,
    minPrice: options.minPrice,
    maxPrice: options.maxPrice,
    size: options.size?.trim().toUpperCase() || undefined,
    inStockOnly: Boolean(options.inStockOnly),
    featuredOnly: Boolean(options.featuredOnly),
    sort: options.sort ?? "featured",
    page: Math.max(1, options.page ?? 1),
    pageSize: Math.min(100, Math.max(1, options.pageSize ?? 12)),
    publishedOnly: true,
  };
  const cacheKey = JSON.stringify(normalized);
  return unstable_cache(
    async () => listProducts(normalized),
    ["store-products", cacheKey],
    { revalidate: 60, tags: [CACHE_TAGS.products, CACHE_TAGS.categories] }
  )();
}

export const getCachedProductBySlug = cache(async (slug: string) =>
  unstable_cache(
    async () => getProductBySlug(slug, { publishedOnly: true }),
    ["product-by-slug", slug],
    { revalidate: 60, tags: [CACHE_TAGS.products] }
  )()
);

export async function getProductBySlug(
  slug: string,
  options?: { publishedOnly?: boolean }
): Promise<ProductDTO | null> {
  if (!isDatabaseConfigured()) return null;
  const db = getHttpDb();
  const conditions = [eq(schema.products.slug, slug)];
  if (options?.publishedOnly) {
    conditions.push(eq(schema.products.isPublished, true));
  }
  const [row] = await db
    .select()
    .from(schema.products)
    .where(and(...conditions))
    .limit(1);
  if (!row) return null;
  const [hydrated] = await hydrateProducts([row]);
  return hydrated ?? null;
}

export async function getProductById(id: number): Promise<ProductDTO | null> {
  const db = getHttpDb();
  const [row] = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.id, id))
    .limit(1);
  if (!row) return null;
  const [hydrated] = await hydrateProducts([row]);
  return hydrated ?? null;
}

export async function createProduct(input: ProductInput): Promise<ProductDTO> {
  const db = getDb();
  const baseSlug = input.slug ? slugify(input.slug) : slugify(input.name);
  let finalSlug = baseSlug || "panjabi";
  let suffix = 2;

  while (true) {
    const existing = await db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(eq(schema.products.slug, finalSlug))
      .limit(1);
    if (existing.length === 0) break;
    finalSlug = `${baseSlug}-${suffix++}`;
  }

  const productId = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(schema.products)
      .values({
        name: input.name,
        slug: finalSlug,
        sku: input.sku,
        type: input.type,
        description: input.description,
        price: input.price,
        costPrice: input.costPrice ?? 0,
        discountPrice: input.discountPrice ?? null,
        isPublished: input.isPublished,
        isFeatured: input.isFeatured,
        heroOrder: input.heroOrder ?? null,
        headOffset: input.headOffset,
        specs: input.specs,
      })
      .returning({ id: schema.products.id });

    if (input.categoryIds.length > 0) {
      await tx.insert(schema.productCategories).values(
        input.categoryIds.map((categoryId) => ({
          productId: created.id,
          categoryId,
        }))
      );
    }

    if (input.images.length > 0) {
      await tx.insert(schema.productImages).values(
        input.images.map((img, idx) => ({
          productId: created.id,
          url: img.url,
          kind: img.kind,
          altText: img.altText || input.name,
          sortOrder: img.sortOrder ?? idx,
          metadata: img.metadata ?? null,
        }))
      );
    }

    if (input.variants.length > 0) {
      await tx.insert(schema.productVariants).values(
        input.variants.map((v) => ({
          productId: created.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          priceOverride: v.priceOverride ?? null,
          costOverride: v.costOverride ?? null,
          stockQty: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
          isActive: v.isActive,
        }))
      );
    }

    return created.id;
  });

  const hydrated = await getProductById(productId);
  if (!hydrated) throw new Error("Failed to load created product");
  invalidateCacheTag(CACHE_TAGS.products, CACHE_TAGS.categories);
  return hydrated;
}

export async function updateProduct(
  id: number,
  input: Partial<ProductInput>
): Promise<ProductDTO | null> {
  const db = getDb();

  const [existing] = await db
    .select({
      id: schema.products.id,
      price: schema.products.price,
      discountPrice: schema.products.discountPrice,
    })
    .from(schema.products)
    .where(eq(schema.products.id, id))
    .limit(1);
  if (!existing) return null;

  const nextPrice = input.price ?? existing.price;
  const nextDiscountPrice =
    input.discountPrice !== undefined ? input.discountPrice : existing.discountPrice;
  if (nextDiscountPrice != null && nextDiscountPrice >= nextPrice) {
    throw new Error("Discount price must be lower than the regular price");
  }

  await db.transaction(async (tx) => {
    const updates: Partial<typeof schema.products.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) updates.name = input.name;
    if (input.slug !== undefined) updates.slug = slugify(input.slug);
    if (input.sku !== undefined) updates.sku = input.sku;
    if (input.type !== undefined) updates.type = input.type;
    if (input.description !== undefined) updates.description = input.description;
    if (input.price !== undefined) updates.price = input.price;
    if (input.costPrice !== undefined) updates.costPrice = input.costPrice;
    if (input.discountPrice !== undefined) updates.discountPrice = input.discountPrice ?? null;
    if (input.isPublished !== undefined) updates.isPublished = input.isPublished;
    if (input.isFeatured !== undefined) updates.isFeatured = input.isFeatured;
    if (input.heroOrder !== undefined) updates.heroOrder = input.heroOrder ?? null;
    if (input.headOffset !== undefined) updates.headOffset = input.headOffset;
    if (input.specs !== undefined) updates.specs = input.specs;

    await tx.update(schema.products).set(updates).where(eq(schema.products.id, id));

    if (input.categoryIds !== undefined) {
      await tx
        .delete(schema.productCategories)
        .where(eq(schema.productCategories.productId, id));
      if (input.categoryIds.length > 0) {
        await tx.insert(schema.productCategories).values(
          input.categoryIds.map((categoryId) => ({
            productId: id,
            categoryId,
          }))
        );
      }
    }

    if (input.images !== undefined) {
      await tx.delete(schema.productImages).where(eq(schema.productImages.productId, id));
      if (input.images.length > 0) {
        await tx.insert(schema.productImages).values(
          input.images.map((img, idx) => ({
            productId: id,
            url: img.url,
            kind: img.kind,
            altText: img.altText || input.name || "",
            sortOrder: img.sortOrder ?? idx,
            metadata: img.metadata ?? null,
          }))
        );
      }
    }

    if (input.variants !== undefined) {
      const existingVars = await tx
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.productId, id));
      const existingIds = new Set(existingVars.map((v) => v.id));
      const keptIds = new Set<number>();

      for (const v of input.variants) {
        if (v.id && existingIds.has(v.id)) {
          keptIds.add(v.id);
          await tx
            .update(schema.productVariants)
            .set({
              sku: v.sku,
              size: v.size,
              color: v.color,
              priceOverride: v.priceOverride ?? null,
              costOverride: v.costOverride ?? null,
              stockQty: v.stockQty,
              lowStockThreshold: v.lowStockThreshold,
              isActive: v.isActive,
              updatedAt: new Date(),
            })
            .where(eq(schema.productVariants.id, v.id));
        } else {
          await tx.insert(schema.productVariants).values({
            productId: id,
            sku: v.sku,
            size: v.size,
            color: v.color,
            priceOverride: v.priceOverride ?? null,
            costOverride: v.costOverride ?? null,
            stockQty: v.stockQty,
            lowStockThreshold: v.lowStockThreshold,
            isActive: v.isActive,
          });
        }
      }

      for (const ev of existingVars) {
        if (!keptIds.has(ev.id)) {
          await tx
            .delete(schema.productVariants)
            .where(eq(schema.productVariants.id, ev.id));
        }
      }
    }
  });

  invalidateCacheTag(CACHE_TAGS.products, CACHE_TAGS.categories);
  return getProductById(id);
}

export async function deleteProduct(id: number): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(schema.products)
    .where(eq(schema.products.id, id))
    .returning({ id: schema.products.id });
  invalidateCacheTag(CACHE_TAGS.products, CACHE_TAGS.categories);
  return deleted.length > 0;
}
