-- Seed idempotent Koku Caffe (PRD Bagian 6.3)
-- Dihasilkan oleh scripts/seed.ts pada 2026-12-09T02:56:29.754Z
-- Jangan edit manual. Ubah scripts/seed.ts lalu jalankan npm run db:seed:generate.

INSERT INTO tables (id, table_number, qr_token, is_active)
VALUES ('tbl-01', '01', '01-x7k2m9p4', 1)
ON CONFLICT(id) DO UPDATE SET
  table_number = excluded.table_number,
  qr_token = excluded.qr_token,
  is_active = excluded.is_active;

INSERT INTO tables (id, table_number, qr_token, is_active)
VALUES ('tbl-02', '02', '02-r5t8w3n6', 1)
ON CONFLICT(id) DO UPDATE SET
  table_number = excluded.table_number,
  qr_token = excluded.qr_token,
  is_active = excluded.is_active;

INSERT INTO tables (id, table_number, qr_token, is_active)
VALUES ('tbl-03', '03', '03-b4c7d2e9', 1)
ON CONFLICT(id) DO UPDATE SET
  table_number = excluded.table_number,
  qr_token = excluded.qr_token,
  is_active = excluded.is_active;

INSERT INTO tables (id, table_number, qr_token, is_active)
VALUES ('tbl-04', '04', '04-q3w5k8m2', 1)
ON CONFLICT(id) DO UPDATE SET
  table_number = excluded.table_number,
  qr_token = excluded.qr_token,
  is_active = excluded.is_active;

INSERT INTO tables (id, table_number, qr_token, is_active)
VALUES ('tbl-05', '05', '05-h6j2k8l4', 1)
ON CONFLICT(id) DO UPDATE SET
  table_number = excluded.table_number,
  qr_token = excluded.qr_token,
  is_active = excluded.is_active;

INSERT INTO tables (id, table_number, qr_token, is_active)
VALUES ('tbl-06', '06', '06-s9d3f7g1', 1)
ON CONFLICT(id) DO UPDATE SET
  table_number = excluded.table_number,
  qr_token = excluded.qr_token,
  is_active = excluded.is_active;

INSERT INTO categories (id, name, slug, sort_order)
VALUES ('cat-donburi', 'Donburi', 'donburi', 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  sort_order = excluded.sort_order;

INSERT INTO categories (id, name, slug, sort_order)
VALUES ('cat-ramen', 'Ramen', 'ramen', 2)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  sort_order = excluded.sort_order;

INSERT INTO categories (id, name, slug, sort_order)
VALUES ('cat-sides', 'Sides', 'sides', 3)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  sort_order = excluded.sort_order;

INSERT INTO categories (id, name, slug, sort_order)
VALUES ('cat-drinks', 'Drinks', 'drinks', 4)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  sort_order = excluded.sort_order;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-chicken-katsu-don', 'cat-donburi', 'Chicken Katsu Don', 'Nasi hangat Jepang dengan ayam katsu renyah dan saus katsu.', 38000, NULL, '["Best Seller","No Pork"]', '[{"id":"spice","name":"Level Pedas","required":true,"options":[{"id":"original","label":"Original","extraPrice":0},{"id":"togarashi","label":"Togarashi Spicy","extraPrice":2000}]}]', 1, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-beef-yakiniku-don', 'cat-donburi', 'Beef Yakiniku Don', 'Irisan daging sapi panggang saus yakiniku di atas nasi hangat.', 45000, NULL, '[]', '[{"id":"addon","name":"Tambahan","required":false,"options":[{"id":"onsen","label":"Telur Onsen","extraPrice":5000}]}]', 2, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-teriyaki-chicken-don', 'cat-donburi', 'Teriyaki Chicken Don', 'Ayam teriyaki juicy dengan saus manis gurih di atas nasi.', 36000, NULL, '["No Pork"]', '[{"id":"spice","name":"Level Pedas","required":true,"options":[{"id":"original","label":"Original","extraPrice":0},{"id":"togarashi","label":"Togarashi Spicy","extraPrice":2000}]}]', 3, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-salmon-mentai-don', 'cat-donburi', 'Salmon Mentai Don', 'Salmon segar dengan saus mentai creamy di atas nasi hangat.', 52000, NULL, '["New"]', NULL, 4, 0, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-shoyu-ramen', 'cat-ramen', 'Shoyu Ramen', 'Ramen kuah shoyu bening dengan telur dan topping klasik.', 42000, NULL, '["No Pork"]', '[{"id":"addon","name":"Topping","required":false,"options":[{"id":"ajitama","label":"Ajitama","extraPrice":6000}]}]', 1, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-spicy-miso-ramen', 'cat-ramen', 'Spicy Miso Ramen', 'Ramen miso pedas dengan kaldu kaya rasa dan topping lengkap.', 46000, NULL, '["Spicy"]', '[{"id":"spice","name":"Level Pedas","required":true,"options":[{"id":"mild","label":"Mild","extraPrice":0},{"id":"medium","label":"Medium","extraPrice":0},{"id":"hot","label":"Hot","extraPrice":2000}]}]', 2, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-tonkotsu-ramen', 'cat-ramen', 'Tonkotsu Ramen', 'Ramen kuah tonkotsu gurih pekat dengan chashu lembut.', 48000, NULL, '["Best Seller"]', '[{"id":"addon","name":"Topping","required":false,"options":[{"id":"ajitama","label":"Ajitama","extraPrice":6000}]}]', 3, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-veggie-ramen', 'cat-ramen', 'Veggie Ramen', 'Ramen sayur dengan kuah ringan dan topping segar.', 38000, NULL, '["Vegetarian"]', NULL, 4, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-gyoza', 'cat-sides', 'Gyoza (5 pcs)', 'Lima gyoza ayam panggang dengan kulit renyah dan saus.', 22000, NULL, '[]', NULL, 1, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-takoyaki', 'cat-sides', 'Takoyaki (6 pcs)', 'Enam takoyaki hangat dengan saus gurih dan taburan katsuobushi.', 24000, NULL, '[]', '[{"id":"sauce","name":"Saus","required":true,"options":[{"id":"original","label":"Original","extraPrice":0},{"id":"spicy-mayo","label":"Spicy Mayo","extraPrice":2000}]}]', 2, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-edamame', 'cat-sides', 'Edamame', 'Edamame rebus bertabur garam, camilan ringan khas Jepang.', 15000, NULL, '["Vegetarian"]', NULL, 3, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-karaage', 'cat-sides', 'Karaage', 'Ayam karaage renyah berbumbu dengan saus mayo Jepang.', 26000, NULL, '["No Pork"]', NULL, 4, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-iced-matcha-latte', 'cat-drinks', 'Iced Matcha Latte', 'Matcha latte dingin creamy dengan rasa teh hijau pekat.', 28000, NULL, '["Best Seller"]', '[{"id":"sugar","name":"Level Manis","required":true,"options":[{"id":"normal","label":"Normal","extraPrice":0},{"id":"less","label":"Less Sugar","extraPrice":0}]}]', 1, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-hojicha-latte', 'cat-drinks', 'Hojicha Latte', 'Latte hojicha panggang dengan aroma teh yang hangat.', 26000, NULL, '[]', '[{"id":"temp","name":"Suhu","required":true,"options":[{"id":"hot","label":"Panas","extraPrice":0},{"id":"iced","label":"Dingin","extraPrice":0}]}]', 2, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-ocha', 'cat-drinks', 'Ocha', 'Teh hijau Jepang sederhana, disajikan panas atau dingin.', 12000, NULL, '["Vegetarian"]', '[{"id":"temp","name":"Suhu","required":true,"options":[{"id":"hot","label":"Panas","extraPrice":0},{"id":"iced","label":"Dingin","extraPrice":0}]}]', 3, 1, 1796784989754)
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
  updated_at = excluded.updated_at;

INSERT INTO menu_items (id, category_id, name, description, price, image_url, tags, modifiers, sort_order, is_available, updated_at)
VALUES ('menu-ramune', 'cat-drinks', 'Ramune', 'Minuman soda Jepang berkarbonasi dengan rasa buah ringan.', 18000, NULL, '[]', '[{"id":"flavor","name":"Rasa","required":true,"options":[{"id":"original","label":"Original","extraPrice":0},{"id":"strawberry","label":"Strawberry","extraPrice":0},{"id":"melon","label":"Melon","extraPrice":0}]}]', 4, 0, 1796784989754)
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
  updated_at = excluded.updated_at;
