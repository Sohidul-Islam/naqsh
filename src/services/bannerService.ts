import { and, asc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, schema } from "@/db";
import type { BannerPlacement } from "@/db/schema";
import type { BannerDTO } from "@/lib/types";

export async function listBanners(options?: {
  activeOnly?: boolean;
  placement?: BannerPlacement;
}): Promise<BannerDTO[]> {
  if (!isDatabaseConfigured()) return [];

  const db = getDb();
  const conditions = [];
  if (options?.activeOnly) conditions.push(eq(schema.banners.isActive, true));
  if (options?.placement) conditions.push(eq(schema.banners.placement, options.placement));

  const rows = await db
    .select()
    .from(schema.banners)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(schema.banners.placement), asc(schema.banners.sortOrder), asc(schema.banners.id));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    description: r.description,
    imageUrl: r.imageUrl,
    ctaText: r.ctaText,
    ctaLink: r.ctaLink,
    placement: r.placement,
    sortOrder: r.sortOrder,
    isActive: r.isActive,
  }));
}

export async function createBanner(input: Omit<BannerDTO, "id">): Promise<BannerDTO> {
  const db = getDb();
  const [created] = await db
    .insert(schema.banners)
    .values({
      title: input.title,
      subtitle: input.subtitle,
      description: input.description,
      imageUrl: input.imageUrl || null,
      ctaText: input.ctaText,
      ctaLink: input.ctaLink,
      placement: input.placement,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function updateBanner(
  id: number,
  input: Partial<Omit<BannerDTO, "id">>
): Promise<BannerDTO | null> {
  const db = getDb();
  const [updated] = await db
    .update(schema.banners)
    .set({
      ...input,
      imageUrl: input.imageUrl === "" ? null : input.imageUrl,
      updatedAt: new Date(),
    })
    .where(eq(schema.banners.id, id))
    .returning();
  return updated ?? null;
}

export async function deleteBanner(id: number): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(schema.banners)
    .where(eq(schema.banners.id, id))
    .returning({ id: schema.banners.id });
  return deleted.length > 0;
}
