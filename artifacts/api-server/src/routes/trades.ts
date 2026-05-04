import { Router } from "express";
import { db, tradesTable } from "@workspace/db";
import { eq, desc, and, count, sql } from "drizzle-orm";
import {
  CreateTradeBody,
  UpdateTradeBody,
  GetTradeParams,
  UpdateTradeParams,
  DeleteTradeParams,
  ListTradesQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/trades", async (req, res) => {
  const parsed = ListTradesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_params", message: parsed.error.message });
  }
  const { status = "all", limit = 50, offset = 0 } = parsed.data;

  const where =
    status === "all"
      ? undefined
      : eq(tradesTable.status, status as "open" | "closed" | "cancelled");

  const [trades, totalResult] = await Promise.all([
    db
      .select()
      .from(tradesTable)
      .where(where)
      .orderBy(desc(tradesTable.openedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: count() })
      .from(tradesTable)
      .where(where),
  ]);

  return res.json({
    trades: trades.map(formatTrade),
    total: totalResult[0].count,
    offset,
    limit,
  });
});

router.post("/trades", async (req, res) => {
  const parsed = CreateTradeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_body", message: parsed.error.message });
  }
  const { symbol, direction, strategy, entryPrice, stopLoss, takeProfit, lotSize, confidence, regime, notes } = parsed.data;

  const [trade] = await db
    .insert(tradesTable)
    .values({
      symbol,
      direction: direction as "BUY" | "SELL",
      strategy,
      entryPrice: String(entryPrice),
      stopLoss: String(stopLoss),
      takeProfit: String(takeProfit),
      lotSize: String(lotSize),
      confidence,
      regime: regime ?? null,
      notes: notes ?? null,
    })
    .returning();

  return res.status(201).json(formatTrade(trade));
});

router.get("/trades/:id", async (req, res) => {
  const parsed = GetTradeParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_params", message: parsed.error.message });
  }

  const [trade] = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.id, parsed.data.id));

  if (!trade) {
    return res.status(404).json({ error: "not_found", message: "Trade not found" });
  }

  return res.json(formatTrade(trade));
});

router.patch("/trades/:id", async (req, res) => {
  const paramParsed = UpdateTradeParams.safeParse({ id: Number(req.params.id) });
  const bodyParsed = UpdateTradeBody.safeParse(req.body);
  if (!paramParsed.success) {
    return res.status(400).json({ error: "invalid_params", message: paramParsed.error.message });
  }
  if (!bodyParsed.success) {
    return res.status(400).json({ error: "invalid_body", message: bodyParsed.error.message });
  }

  const updates: Record<string, unknown> = {};
  const body = bodyParsed.data;
  if (body.exitPrice !== undefined) updates.exitPrice = String(body.exitPrice);
  if (body.pnl !== undefined) updates.pnl = String(body.pnl);
  if (body.pnlPips !== undefined) updates.pnlPips = String(body.pnlPips);
  if (body.status !== undefined) updates.status = body.status;
  if (body.notes !== undefined) updates.notes = body.notes;
  if (body.closedAt !== undefined) updates.closedAt = new Date(body.closedAt);

  const [updated] = await db
    .update(tradesTable)
    .set(updates)
    .where(eq(tradesTable.id, paramParsed.data.id))
    .returning();

  if (!updated) {
    return res.status(404).json({ error: "not_found", message: "Trade not found" });
  }

  return res.json(formatTrade(updated));
});

router.delete("/trades/:id", async (req, res) => {
  const parsed = DeleteTradeParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_params", message: parsed.error.message });
  }

  await db.delete(tradesTable).where(eq(tradesTable.id, parsed.data.id));
  return res.status(204).send();
});

function formatTrade(t: typeof tradesTable.$inferSelect) {
  return {
    id: t.id,
    symbol: t.symbol,
    direction: t.direction,
    strategy: t.strategy,
    entryPrice: Number(t.entryPrice),
    exitPrice: t.exitPrice != null ? Number(t.exitPrice) : null,
    stopLoss: Number(t.stopLoss),
    takeProfit: Number(t.takeProfit),
    lotSize: Number(t.lotSize),
    pnl: t.pnl != null ? Number(t.pnl) : null,
    pnlPips: t.pnlPips != null ? Number(t.pnlPips) : null,
    status: t.status,
    confidence: t.confidence,
    regime: t.regime,
    notes: t.notes,
    openedAt: t.openedAt.toISOString(),
    closedAt: t.closedAt ? t.closedAt.toISOString() : null,
  };
}

export default router;
