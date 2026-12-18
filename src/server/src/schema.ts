import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  charName: text("char_name").notNull().default(""),
  city: text("city").notNull().default(""),
  onboarded: integer("onboarded").notNull().default(0),
  outfitJson: text("outfit_json").notNull().default("{}"),
  manualWeather: text("manual_weather").notNull().default(""),
  weatherCacheJson: text("weather_cache_json").notNull().default(""),
  weatherAt: integer("weather_at").notNull().default(0),
  coins: integer("coins").notNull().default(30),
  affection: integer("affection").notNull().default(0),
  exp: integer("exp").notNull().default(0),
  hunger: integer("hunger").notNull().default(70),
  mood: integer("mood").notNull().default(70),
  energy: integer("energy").notNull().default(70),
  decorJson: text("decor_json").notNull().default("[]"),
  lastGachaDate: text("last_gacha_date").notNull().default(""),
  updatedAt: integer("updated_at").notNull().default(0),
});

export const posts = sqliteTable("posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  author: text("author").notNull(),
  content: text("content").notNull(),
  mood: text("mood").notNull().default(""),
  likes: integer("likes").notNull().default(0),
  liked: integer("liked").notNull().default(0),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const comments = sqliteTable("comments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  postId: integer("post_id").notNull(),
  author: text("author").notNull(),
  content: text("content").notNull(),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const diaryEntries = sqliteTable("diary_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  kind: text("kind").notNull(),
  content: text("content").notNull().default(""),
  weight: real("weight"),
  done: integer("done").notNull().default(0),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const ledger = sqliteTable("ledger", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  kind: text("kind").notNull(),
  category: text("category").notNull(),
  amount: real("amount").notNull(),
  note: text("note").notNull().default(""),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const outfits = sqliteTable("outfits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  outfitJson: text("outfit_json").notNull(),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const gachaLog = sqliteTable("gacha_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  prize: text("prize").notNull(),
  rarity: text("rarity").notNull(),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const checkins = sqliteTable("checkins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull().unique(),
  createdAt: integer("created_at").notNull(),
});
