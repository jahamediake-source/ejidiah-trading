import { Router } from "express";
import { db, signalsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import {
  CreateSignalBody,
  ListSignalsQueryParams,
  UpdateSignalBody,
  UpdateSignalParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/signals", async (req, res) => {
  const parsed = ListSignalsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_params", message: parsed.error.message });
  }
  const { status = "active", limit = 20 } = parsed.data;

  const where =
    status === "all"
      ? undefined
      : eq(signalsTable.status, status as "active" | "expired" | "triggered");

  const signals = await db
    .select()
    .from(signalsTable)
    .where(where)
    .orderBy(desc(signalsTable.createdAt))
    .limit(limit);

  return res.json(signals.map(formatSignal));
});

router.post("/signals", async (req, res) => {
  const parsed = CreateSignalBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_body", message: parsed.error.message });
  }

  const { symbol, direction, strategy, entryPrice, stopLoss, takeProfit, confidence, regime, notes, expiresAt } = parsed.data;

  const sl = Math.abs(entryPrice - stopLoss);
  const tp = Math.abs(takeProfit - entryPrice);
  const riskReward = sl > 0 ? Number((tp / sl).toFixed(2)) : 0;

  const [signal] = await db
    .insert(signalsTable)
    .values({
      symbol,
      direction,
      strategy,
      entryPrice: String(entryPrice),
      stopLoss: String(stopLoss),
      takeProfit: String(takeProfit),
      confidence,
      regime,
      notes: notes ?? null,
      riskReward: String(riskReward),
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    })
    .returning();

  return res.status(201).json(formatSignal(signal));
});

router.patch("/signals/:id", async (req, res) => {
  const paramParsed = UpdateSignalParams.safeParse({ id: Number(req.params.id) });
  const bodyParsed = UpdateSignalBody.safeParse(req.body);
  if (!paramParsed.success) {
    return res.status(400).json({ error: "invalid_params", message: paramParsed.error.message });
  }
  if (!bodyParsed.success) {
    return res.status(400).json({ error: "invalid_body", message: bodyParsed.error.message });
  }

  const [updated] = await db
    .update(signalsTable)
    .set({ status: bodyParsed.data.status })
    .where(eq(signalsTable.id, paramParsed.data.id))
    .returning();

  if (!updated) {
    return res.status(404).json({ error: "not_found", message: "Signal not found" });
  }

  return res.json(formatSignal(updated));
});

function formatSignal(s: typeof signalsTable.$inferSelect) {
  return {
    id: s.id,
    symbol: s.symbol,
    direction: s.direction,
    strategy: s.strategy,
    entryPrice: Number(s.entryPrice),
    stopLoss: Number(s.stopLoss),
    takeProfit: Number(s.takeProfit),
    confidence: s.confidence,
    regime: s.regime,
    status: s.status,
    riskReward: Number(s.riskReward),
    notes: s.notes,
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt ? s.expiresAt.toISOString() : null,
  };
}

export default router;
