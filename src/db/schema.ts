import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const constitutionMeta = pgTable("constitution_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const constitutionParts = pgTable("constitution_parts", {
  slug: text("slug").primaryKey(),
  sortOrder: integer("sort_order").notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
});

export const constitutionChapters = pgTable("constitution_chapters", {
  slug: text("slug").primaryKey(),
  partSlug: text("part_slug").notNull(),
  sortOrder: integer("sort_order").notNull(),
  kicker: text("kicker").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  minutes: integer("minutes").notNull(),
  body: text("body").notNull(),
});

export const constitutionNotes = pgTable("constitution_notes", {
  id: serial("id").primaryKey(),
  chapterSlug: text("chapter_slug").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const constitutionChecks = pgTable("constitution_checks", {
  key: text("key").primaryKey(),
  label: text("label").notNull(),
  detail: text("detail").notNull(),
  done: boolean("done").notNull().default(false),
  sortOrder: integer("sort_order").notNull(),
});

export const studioScripts = pgTable("studio_scripts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  script: text("script").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const motionProjects = pgTable("motion_projects", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  environment: text("environment").notNull(),
  scenario: text("scenario").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const libraryAssets = pgTable("library_assets", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type").notNull(),
  bytes: integer("bytes").notNull(),
  pathname: text("pathname").notNull().unique(),
  slotKey: text("slot_key").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const constitutionLedger = pgTable("constitution_ledger", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  sortOrder: integer("sort_order").notNull(),
  seedKey: text("seed_key").unique(),
  source: text("source").notNull().default("human"),
});
