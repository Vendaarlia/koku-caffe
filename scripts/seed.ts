import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ModifierGroup } from "../src/db/schema.ts";

type TableSeed = {
  id: string;
  tableNumber: string;
  qrToken: string;
};

type CategorySeed = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
};

type MenuSeed = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  tags: string[];
  modifiers: ModifierGroup[] | null;
  sortOrder: number;
  isAvailable: boolean;
};

const tables: TableSeed[] = [
  { id: "tbl-01", tableNumber: "01", qrToken: "01-x7k2m9p4" },
  { id: "tbl-02", tableNumber: "02", qrToken: "02-r5t8w3n6" },
  { id: "tbl-03", tableNumber: "03", qrToken: "03-b4c7d2e9" },
  { id: "tbl-04", tableNumber: "04", qrToken: "04-q3w5k8m2" },
  { id: "tbl-05", tableNumber: "05", qrToken: "05-h6j2k8l4" },
  { id: "tbl-06", tableNumber: "06", qrToken: "06-s9d3f7g1" },
];

const categories: CategorySeed[] = [
  { id: "cat-donburi", name: "Donburi", slug: "donburi", sortOrder: 1 },
  { id: "cat-ramen", name: "Ramen", slug: "ramen", sortOrder: 2 },
  { id: "cat-sides", name: "Sides", slug: "sides", sortOrder: 3 },
  { id: "cat-drinks", name: "Drinks", slug: "drinks", sortOrder: 4 },
];

const spiceLevel = (): ModifierGroup => ({
  id: "spice",
  name: "Level Pedas",
  required: true,
  options: [
    { id: "original", label: "Original", extraPrice: 0 },
    { id: "togarashi", label: "Togarashi Spicy", extraPrice: 2000 },
  ],
});

const ajitamaTopping = (): ModifierGroup => ({
  id: "addon",
  name: "Topping",
  required: false,
  options: [{ id: "ajitama", label: "Ajitama", extraPrice: 6000 }],
});

const temperature = (): ModifierGroup => ({
  id: "temp",
  name: "Suhu",
  required: true,
  options: [
    { id: "hot", label: "Panas", extraPrice: 0 },
    { id: "iced", label: "Dingin", extraPrice: 0 },
  ],
});

const menu: MenuSeed[] = [
  {
    id: "menu-chicken-katsu-don",
    categoryId: "cat-donburi",
    name: "Chicken Katsu Don",
    description: "Nasi hangat Jepang dengan ayam katsu renyah dan saus katsu.",
    price: 38000,
    tags: ["Best Seller", "No Pork"],
    modifiers: [spiceLevel()],
    sortOrder: 1,
    isAvailable: true,
  },
  {
    id: "menu-beef-yakiniku-don",
    categoryId: "cat-donburi",
    name: "Beef Yakiniku Don",
    description: "Irisan daging sapi panggang saus yakiniku di atas nasi hangat.",
    price: 45000,
    tags: [],
    modifiers: [
      {
        id: "addon",
        name: "Tambahan",
        required: false,
        options: [{ id: "onsen", label: "Telur Onsen", extraPrice: 5000 }],
      },
    ],
    sortOrder: 2,
    isAvailable: true,
  },
  {
    id: "menu-teriyaki-chicken-don",
    categoryId: "cat-donburi",
    name: "Teriyaki Chicken Don",
    description: "Ayam teriyaki juicy dengan saus manis gurih di atas nasi.",
    price: 36000,
    tags: ["No Pork"],
    modifiers: [spiceLevel()],
    sortOrder: 3,
    isAvailable: true,
  },
  {
    id: "menu-salmon-mentai-don",
    categoryId: "cat-donburi",
    name: "Salmon Mentai Don",
    description: "Salmon segar dengan saus mentai creamy di atas nasi hangat.",
    price: 52000,
    tags: ["New"],
    modifiers: null,
    sortOrder: 4,
    isAvailable: false,
  },
  {
    id: "menu-shoyu-ramen",
    categoryId: "cat-ramen",
    name: "Shoyu Ramen",
    description: "Ramen kuah shoyu bening dengan telur dan topping klasik.",
    price: 42000,
    tags: ["No Pork"],
    modifiers: [ajitamaTopping()],
    sortOrder: 1,
    isAvailable: true,
  },
  {
    id: "menu-spicy-miso-ramen",
    categoryId: "cat-ramen",
    name: "Spicy Miso Ramen",
    description: "Ramen miso pedas dengan kaldu kaya rasa dan topping lengkap.",
    price: 46000,
    tags: ["Spicy"],
    modifiers: [
      {
        id: "spice",
        name: "Level Pedas",
        required: true,
        options: [
          { id: "mild", label: "Mild", extraPrice: 0 },
          { id: "medium", label: "Medium", extraPrice: 0 },
          { id: "hot", label: "Hot", extraPrice: 2000 },
        ],
      },
    ],
    sortOrder: 2,
    isAvailable: true,
  },
  {
    id: "menu-tonkotsu-ramen",
    categoryId: "cat-ramen",
    name: "Tonkotsu Ramen",
    description: "Ramen kuah tonkotsu gurih pekat dengan chashu lembut.",
    price: 48000,
    tags: ["Best Seller"],
    modifiers: [ajitamaTopping()],
    sortOrder: 3,
    isAvailable: true,
  },
  {
    id: "menu-veggie-ramen",
    categoryId: "cat-ramen",
    name: "Veggie Ramen",
    description: "Ramen sayur dengan kuah ringan dan topping segar.",
    price: 38000,
    tags: ["Vegetarian"],
    modifiers: null,
    sortOrder: 4,
    isAvailable: true,
  },
  {
    id: "menu-gyoza",
    categoryId: "cat-sides",
    name: "Gyoza (5 pcs)",
    description: "Lima gyoza ayam panggang dengan kulit renyah dan saus.",
    price: 22000,
    tags: [],
    modifiers: null,
    sortOrder: 1,
    isAvailable: true,
  },
  {
    id: "menu-takoyaki",
    categoryId: "cat-sides",
    name: "Takoyaki (6 pcs)",
    description: "Enam takoyaki hangat dengan saus gurih dan taburan katsuobushi.",
    price: 24000,
    tags: [],
    modifiers: [
      {
        id: "sauce",
        name: "Saus",
        required: true,
        options: [
          { id: "original", label: "Original", extraPrice: 0 },
          { id: "spicy-mayo", label: "Spicy Mayo", extraPrice: 2000 },
        ],
      },
    ],
    sortOrder: 2,
    isAvailable: true,
  },
  {
    id: "menu-edamame",
    categoryId: "cat-sides",
    name: "Edamame",
    description: "Edamame rebus bertabur garam, camilan ringan khas Jepang.",
    price: 15000,
    tags: ["Vegetarian"],
    modifiers: null,
    sortOrder: 3,
    isAvailable: true,
  },
  {
    id: "menu-karaage",
    categoryId: "cat-sides",
    name: "Karaage",
    description: "Ayam karaage renyah berbumbu dengan saus mayo Jepang.",
    price: 26000,
    tags: ["No Pork"],
    modifiers: null,
    sortOrder: 4,
    isAvailable: true,
  },
  {
    id: "menu-iced-matcha-latte",
    categoryId: "cat-drinks",
    name: "Iced Matcha Latte",
    description: "Matcha latte dingin creamy dengan rasa teh hijau pekat.",
    price: 28000,
    tags: ["Best Seller"],
    modifiers: [
      {
        id: "sugar",
        name: "Level Manis",
        required: true,
        options: [
          { id: "normal", label: "Normal", extraPrice: 0 },
          { id: "less", label: "Less Sugar", extraPrice: 0 },
        ],
      },
    ],
    sortOrder: 1,
    isAvailable: true,
  },
  {
    id: "menu-hojicha-latte",
    categoryId: "cat-drinks",
    name: "Hojicha Latte",
    description: "Latte hojicha panggang dengan aroma teh yang hangat.",
    price: 26000,
    tags: [],
    modifiers: [temperature()],
    sortOrder: 2,
    isAvailable: true,
  },
  {
    id: "menu-ocha",
    categoryId: "cat-drinks",
    name: "Ocha",
    description: "Teh hijau Jepang sederhana, disajikan panas atau dingin.",
    price: 12000,
    tags: ["Vegetarian"],
    modifiers: [temperature()],
    sortOrder: 3,
    isAvailable: true,
  },
  {
    id: "menu-ramune",
    categoryId: "cat-drinks",
    name: "Ramune",
    description: "Minuman soda Jepang berkarbonasi dengan rasa buah ringan.",
    price: 18000,
    tags: [],
    modifiers: [
      {
        id: "flavor",
        name: "Rasa",
        required: true,
        options: [
          { id: "original", label: "Original", extraPrice: 0 },
          { id: "strawberry", label: "Strawberry", extraPrice: 0 },
          { id: "melon", label: "Melon", extraPrice: 0 },
        ],
      },
    ],
    sortOrder: 4,
    isAvailable: false,
  },
];

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlValue(value: string | number | null): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return sqlString(value);
}

function sqlBoolean(value: boolean): string {
  return value ? "1" : "0";
}

function imageUrlFor(menuItemId: string): string | null {
  const slug = menuItemId.replace(/^menu-/, "");
  const publicPath = `/images/menu/${slug}.webp`;
  const filePath = join(rootDir, "public", publicPath);
  return existsSync(filePath) ? publicPath : null;
}

const statements: string[] = [];

for (const table of tables) {
  statements.push(
    `INSERT INTO tables (id, table_number, qr_token, is_active)
VALUES (${sqlString(table.id)}, ${sqlString(table.tableNumber)}, ${sqlString(table.qrToken)}, 1)
ON CONFLICT(id) DO UPDATE SET
  table_number = excluded.table_number,
  qr_token = excluded.qr_token,
  is_active = excluded.is_active;`,
  );
}

for (const category of categories) {
  statements.push(
    `INSERT INTO categories (id, name, slug, sort_order)
VALUES (${sqlString(category.id)}, ${sqlString(category.name)}, ${sqlString(category.slug)}, ${category.sortOrder})
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  sort_order = excluded.sort_order;`,
  );
}

const updatedAt = Date.now();

for (const item of menu) {
  statements.push(
    `INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES (${sqlString(item.id)}, ${sqlString(item.categoryId)}, ${sqlString(item.name)}, ${sqlString(item.description)}, ${item.price}, ${sqlValue(imageUrlFor(item.id))}, ${sqlString(JSON.stringify(item.tags))}, ${sqlValue(item.modifiers === null ? null : JSON.stringify(item.modifiers))}, ${item.sortOrder}, ${sqlBoolean(item.isAvailable)}, ${updatedAt})
ON CONFLICT(id) DO UPDATE SET
  category_id = excluded.category_id,
  name = excluded.name,
  description = excluded.description,
  price = excluded.price,
  image_url = excluded.image_url,
  tags = excluded.tags,
  modifiers = excluded.modifiers,
  sort_order = excluded.sort_order,
  is_available = excluded.is_available,
  updated_at = excluded.updated_at;`,
  );
}

const seedSql = `-- Seed idempotent Koku Caffe (PRD Bagian 6.3)
-- Dihasilkan oleh scripts/seed.ts pada ${new Date(updatedAt).toISOString()}
-- Jangan edit manual. Ubah scripts/seed.ts lalu jalankan npm run db:seed:generate.

${statements.join("\n\n")}
`;

const outputPath = join(rootDir, "seed.sql");
writeFileSync(outputPath, seedSql, "utf8");

console.log(
  `seed.sql dibuat: ${tables.length} meja, ${categories.length} kategori, ${menu.length} menu.`,
);
