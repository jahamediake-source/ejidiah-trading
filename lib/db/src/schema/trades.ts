import { pgTable, serial, text, numeric, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const directionEnum = pgEnum("direction", ["BUY", "SELL"]);
export const tradeStatusEnum = pgEnum("trade_status", ["open", "closed", "cancelled"]);

export const tradesTable = pgTable("trades", {
  id: serial("id").primaryKey(),
  symbol: text("symbol").notNull(),
  direction: directionEnum("direction").notNull(),
  strategy: text("strategy").notNull(),
  entryPrice: numeric("entry_price", { precision: 18, scale: 5 }).notNull(),
  exitPrice: numeric("exit_price", { precision: 18, scale: 5 }),
  stopLoss: numeric("stop_loss", { precision: 18, scale: 5 }).notNull(),
  takeProfit: numeric("take_profit", { precision: 18, scale: 5 }).notNull(),
  lotSize: numeric("lot_size", { precision: 10, scale: 2 }).notNull(),
  pnl: numeric("pnl", { precision: 18, scale: 2 }),
  pnlPips: numeric("pnl_pips", { precision: 10, scale: 1 }),
  status: tradeStatusEnum("status").notNull().default("open"),
  confidence: integer("confidence").notNull(),
  regime: text("regime"),
  notes: text("notes"),
  mt5Ticket: text("mt5_ticket"),
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  closedAt: timestamp("closed_at"),
});

export const insertTradeSchema = createInsertSchema(tradesTable).omit({ id: true });
export type InsertTrade = z.infer<typeof insertTradeSchema>;
export type Trade = typeof tradesTable.$inferSelect;
