import { pgTable, serial, text, numeric, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const signalStatusEnum = pgEnum("signal_status", ["active", "expired", "triggered"]);

export const signalsTable = pgTable("signals", {
  id: serial("id").primaryKey(),
  symbol: text("symbol").notNull(),
  direction: text("direction").notNull(),
  strategy: text("strategy").notNull(),
  entryPrice: numeric("entry_price", { precision: 18, scale: 5 }).notNull(),
  stopLoss: numeric("stop_loss", { precision: 18, scale: 5 }).notNull(),
  takeProfit: numeric("take_profit", { precision: 18, scale: 5 }).notNull(),
  confidence: integer("confidence").notNull(),
  regime: text("regime").notNull(),
  status: signalStatusEnum("status").notNull().default("active"),
  riskReward: numeric("risk_reward", { precision: 6, scale: 2 }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"),
});

export const insertSignalSchema = createInsertSchema(signalsTable).omit({ id: true });
export type InsertSignal = z.infer<typeof insertSignalSchema>;
export type Signal = typeof signalsTable.$inferSelect;
