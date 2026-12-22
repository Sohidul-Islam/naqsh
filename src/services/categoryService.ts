import { and, asc, eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb, getHttpDb, isDatabaseConfigured, schema } from "@/db";
import { CACHE_TAGS, invalidateCacheTag } from "@/lib/cache";
import { slugify } from "@/lib/format";
import type { CategorySummaryDTO } from "@/lib/types";

async function queryCategories(options?: {
  activeOnly?: boolean;
}): Promise<CategorySummaryDTO[]> {
  if (!isDatabaseConfigured()) return [];

  const db = getHttpDb();
  const rows = await db
    .select({
      id: schema.categories.id,
      name: schema.categories.name,
      slug: schema.categories.slug,
      description: schema.categories.description,
      imageUrl: schema.categories.imageUrl,
      sortOrder: schema.categories.sortOrder,
      isActive: schema.categories.isActive,
      productCount: sql<number>`count(${schema.productCategories.productId})::int`,
    })
    .from(schema.categories)
    .leftJoin(
      schema.productCategories,
      eq(schema.categories.id, schema.productCategories.categoryId)
    )
    .where(options?.activeOnly ? eq(schema.categories.isActive, true) : undefined)
    .groupBy(schema.categories.id)
    .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name));

  return rows;
}

const getCachedActiveCategories = unstable_cache(
  async () => queryCategories({ activeOnly: true }),
  ["active-categories"],
  { revalidate: 60, tags: [CACHE_TAGS.categories] }
);

export async function listCategories(options?: {
  activeOnly?: boolean;
}): Promise<CategorySummaryDTO[]> {
  if (!isDatabaseConfigured()) return [];
  if (options?.activeOnly) return getCachedActiveCategories();
  return queryCategories(options);
}

export async function getCategoryBySlug(slug: string): Promise<CategorySummaryDTO | null> {
  if (!isDatabaseConfigured()) return null;
  const db = getHttpDb();
  const [row] = await db
    .select()
    .from(schema.categories)
    .where(and(eq(schema.categories.slug, slug), eq(schema.categories.isActive, true)))
    .limit(1);
  return row ?? null;
}

export async function getCategoryById(id: number): Promise<CategorySummaryDTO | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.categories)
    .where(eq(schema.categories.id, id))
    .limit(1);
  return row ?? null;
}

export async function createCategory(input: {
  name: string;
  slug?: string;
  description: string;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}): Promise<CategorySummaryDTO> {
  const db = getDb();
  const baseSlug = input.slug ? slugify(input.slug) : slugify(input.name);
  let finalSlug = baseSlug || "category";
  let suffix = 2;

  while (true) {
    const existing = await db
      .select({ id: schema.categories.id })
      .from(schema.categories)
      .where(eq(schema.categories.slug, finalSlug))
      .limit(1);
    if (existing.length === 0) break;
    finalSlug = `${baseSlug}-${suffix++}`;
  }

  const [created] = await db
    .insert(schema.categories)
    .values({
      name: input.name,
      slug: finalSlug,
      description: input.description,
      imageUrl: input.imageUrl || null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    })
    .returning();

  invalidateCacheTag(CACHE_TAGS.categories);
  return { ...created, productCount: 0 };
}

export async function updateCategory(
  id: number,
  input: Partial<{
    name: string;
    slug: string;
    description: string;
    imageUrl: string | null;
    sortOrder: number;
    isActive: boolean;
  }>
): Promise<CategorySummaryDTO | null> {
  const db = getDb();
  const updates: Partial<typeof schema.categories.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (input.name !== undefined) updates.name = input.name;
  if (input.slug !== undefined) updates.slug = slugify(input.slug);
  if (input.description !== undefined) updates.description = input.description;
  if (input.imageUrl !== undefined) updates.imageUrl = input.imageUrl || null;
  if (input.sortOrder !== undefined) updates.sortOrder = input.sortOrder;
  if (input.isActive !== undefined) updates.isActive = input.isActive;

  const [updated] = await db
    .update(schema.categories)
    .set(updates)
    .where(eq(schema.categories.id, id))
    .returning();

  invalidateCacheTag(CACHE_TAGS.categories);
  return updated ?? null;
}

export async function deleteCategory(id: number): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(schema.categories)
    .where(eq(schema.categories.id, id))
    .returning({ id: schema.categories.id });
  invalidateCacheTag(CACHE_TAGS.categories);
  return deleted.length > 0;
}
