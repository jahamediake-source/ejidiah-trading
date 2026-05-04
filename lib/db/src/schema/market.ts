import { pgTable, serial, text, integer, numeric, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const regimeEnum = pgEnum("market_regime_type", ["TRENDING", "RANGING", "VOLATILE", "LOW_VOLATILITY"]);

export const marketRegimesTable = pgTable("market_regimes", {
  id: serial("id").primaryKey(),
  regime: regimeEnum("regime").notNull(),
  confidence: integer("confidence").notNull(),
  adx: numeric("adx", { precision: 8, scale: 2 }),
  atr: numeric("atr", { precision: 10, scale: 5 }),
  symbol: text("symbol").notNull(),
  timeframe: text("timeframe").notNull(),
  detectedAt: timestamp("detected_at").notNull().defaultNow(),
});

export const insertMarketRegimeSchema = createInsertSchema(marketRegimesTable).omit({ id: true });
export type InsertMarketRegime = z.infer<typeof insertMarketRegimeSchema>;
export type MarketRegime = typeof marketRegimesTable.$inferSelect;
