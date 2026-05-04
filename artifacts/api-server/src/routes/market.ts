import { Router } from "express";
import { db, marketRegimesTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { RecordMarketRegimeBody } from "@workspace/api-zod";

const router = Router();

router.get("/market/regime", async (req, res) => {
  const [regime] = await db
    .select()
    .from(marketRegimesTable)
    .orderBy(desc(marketRegimesTable.detectedAt))
    .limit(1);

  if (!regime) {
    return res.status(404).json({ error: "not_found", message: "No market regime recorded yet" });
  }

  return res.json(formatRegime(regime));
});

router.post("/market/regime", async (req, res) => {
  const parsed = RecordMarketRegimeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_body", message: parsed.error.message });
  }

  const { regime, confidence, adx, atr, symbol, timeframe } = parsed.data;

  const [created] = await db
    .insert(marketRegimesTable)
    .values({
      regime: regime as "TRENDING" | "RANGING" | "VOLATILE" | "LOW_VOLATILITY",
      confidence,
      adx: adx != null ? String(adx) : null,
      atr: atr != null ? String(atr) : null,
      symbol,
      timeframe,
    })
    .returning();

  return res.status(201).json(formatRegime(created));
});

function formatRegime(r: typeof marketRegimesTable.$inferSelect) {
  return {
    id: r.id,
    regime: r.regime,
    confidence: r.confidence,
    adx: r.adx != null ? Number(r.adx) : null,
    atr: r.atr != null ? Number(r.atr) : null,
    symbol: r.symbol,
    timeframe: r.timeframe,
    detectedAt: r.detectedAt.toISOString(),
  };
}

export default router;
