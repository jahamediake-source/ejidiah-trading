import { pgTable, serial, text, numeric, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const mt5EventTypeEnum = pgEnum("mt5_event_type", ["signal", "trade_open", "trade_close", "account_update", "ping"]);

export const mt5EventsTable = pgTable("mt5_events", {
  id: serial("id").primaryKey(),
  eventType: mt5EventTypeEnum("event_type").notNull(),
  symbol: text("symbol"),
  direction: text("direction"),
  price: numeric("price", { precision: 18, scale: 5 }),
  stopLoss: numeric("stop_loss", { precision: 18, scale: 5 }),
  takeProfit: numeric("take_profit", { precision: 18, scale: 5 }),
  lotSize: numeric("lot_size", { precision: 10, scale: 2 }),
  pnl: numeric("pnl", { precision: 18, scale: 2 }),
  balance: numeric("balance", { precision: 18, scale: 2 }),
  equity: numeric("equity", { precision: 18, scale: 2 }),
  ticket: text("ticket"),
  comment: text("comment"),
  rawPayload: text("raw_payload"),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
});

export const insertMt5EventSchema = createInsertSchema(mt5EventsTable).omit({ id: true });
export type InsertMt5Event = z.infer<typeof insertMt5EventSchema>;
export type Mt5Event = typeof mt5EventsTable.$inferSelect;
