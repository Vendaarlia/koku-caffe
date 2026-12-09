import { and, asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { categories, menuItems, tables } from "../../db/schema";

export type PublicTable = {
  id: string;
  tableNumber: string;
  qrToken: string;
};

export async function findActiveTableByToken(
  d1: D1Database,
  qrToken: string,
): Promise<PublicTable | null> {
  if (!qrToken) return null;

  const db = drizzle(d1);
  const table = await db
    .select({
      id: tables.id,
      tableNumber: tables.tableNumber,
      qrToken: tables.qrToken,
    })
    .from(tables)
    .where(and(eq(tables.qrToken, qrToken), eq(tables.isActive, true)))
    .get();

  return table ?? null;
}

export async function getMenu(d1: D1Database) {
  const db = drizzle(d1);

  const categoryRows = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      sortOrder: categories.sortOrder,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id));

  const itemRows = await db
    .select({
      id: menuItems.id,
      categoryId: menuItems.categoryId,
      name: menuItems.name,
      description: menuItems.description,
      price: menuItems.price,
      imageUrl: menuItems.imageUrl,
      tags: menuItems.tags,
      modifiers: menuItems.modifiers,
      isAvailable: menuItems.isAvailable,
    })
    .from(menuItems)
    .innerJoin(categories, eq(menuItems.categoryId, categories.id))
    .orderBy(asc(categories.sortOrder), asc(menuItems.sortOrder), asc(menuItems.id));

  return {
    categories: categoryRows,
    items: itemRows.map((item) => ({
      ...item,
      modifiers: item.modifiers ?? [],
    })),
  };
}

export async function getMenuAvailability(d1: D1Database) {
  const db = drizzle(d1);

  return db
    .select({
      id: menuItems.id,
      isAvailable: menuItems.isAvailable,
    })
    .from(menuItems)
    .innerJoin(categories, eq(menuItems.categoryId, categories.id))
    .orderBy(asc(categories.sortOrder), asc(menuItems.sortOrder), asc(menuItems.id));
}
