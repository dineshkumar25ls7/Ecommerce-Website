const {
  sqliteTable,
  text,
  integer,
  check,
} = require("drizzle-orm/sqlite-core");
const { sql } = require("drizzle-orm");
exports.products = sqliteTable(
  "products",
  {
    id: text().primaryKey(),
    data: text().notNull(),
    stock: integer().notNull(),
    active: integer().notNull().default(1),
  },
  (table) => [check("stock_nonnegative", sql`${table.stock} >= 0`)],
);
exports.users = sqliteTable("users", {
  id: text().primaryKey(),
  email: text().unique().notNull(),
  name: text().notNull(),
  hash: text().notNull(),
  salt: text().notNull(),
  role: text().notNull().default("user"),
});
exports.sessions = sqliteTable("sessions", {
  token: text().primaryKey(),
  userId: text().notNull(),
  expires: integer().notNull(),
});
exports.orders = sqliteTable("orders", {
  id: text().primaryKey(),
  userId: text().notNull(),
  items: text().notNull(),
  cents: integer().notNull(),
  method: text().notNull(),
  payment: text().notNull(),
  status: text().notNull(),
  created: text().notNull(),
  gateway: text(),
  shipment: text(),
  requestKey: text().unique(),
});
