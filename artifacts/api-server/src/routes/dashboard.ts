import { Router } from "express";
import { db, tradesTable, signalsTable, portfolioSnapshotsTable, marketRegimesTable } from "@workspace/db";
import { eq, count, desc, gte, sql } from "drizzle-orm";

const router = Router();

router.get("/dashboard/stats", async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    allTrades,
    openTradesResult,
    activeSignalsResult,
    latestSnapshot,
    latestRegime,
    dailyClosedTrades,
  ] = await Promise.all([
    db.select().from(tradesTable),
    db.select({ count: count() }).from(tradesTable).where(eq(tradesTable.status, "open")),
    db.select({ count: count() }).from(signalsTable).where(eq(signalsTable.status, "active")),
    db.select().from(portfolioSnapshotsTable).orderBy(desc(portfolioSnapshotsTable.recordedAt)).limit(1),
    db.select().from(marketRegimesTable).orderBy(desc(marketRegimesTable.detectedAt)).limit(1),
    db.select().from(tradesTable).where(gte(tradesTable.closedAt, today)),
  ]);

  const closedTrades = allTrades.filter(t => t.status === "closed");
  const wins = closedTrades.filter(t => t.pnl != null && Number(t.pnl) > 0);
  const winRate = closedTrades.length > 0 ? (wins.length / closedTrades.length) * 100 : 0;
  const totalPnl = closedTrades.reduce((sum, t) => sum + (t.pnl ? Number(t.pnl) : 0), 0);

  const pnlValues = closedTrades.map(t => Number(t.pnl ?? 0));
  const bestTrade = pnlValues.length > 0 ? Math.max(...pnlValues) : null;
  const worstTrade = pnlValues.length > 0 ? Math.min(...pnlValues) : null;

  const rrValues = closedTrades
    .filter(t => t.pnl != null && t.stopLoss != null && t.takeProfit != null && t.entryPrice != null)
    .map(t => {
      const sl = Math.abs(Number(t.entryPrice) - Number(t.stopLoss));
      const tp = Math.abs(Number(t.takeProfit) - Number(t.entryPrice));
      return sl > 0 ? tp / sl : 0;
    });
  const avgRR = rrValues.length > 0 ? rrValues.reduce((a, b) => a + b, 0) / rrValues.length : null;

  const balance = latestSnapshot[0] ? Number(latestSnapshot[0].balance) : 10000;
  const allSnapshots = await db.select({ bal: portfolioSnapshotsTable.balance }).from(portfolioSnapshotsTable);
  const peakBalance = allSnapshots.length > 0 ? Math.max(...allSnapshots.map(s => Number(s.bal))) : balance;
  const drawdown = peakBalance > 0 ? ((peakBalance - balance) / peakBalance) * 100 : 0;

  const dailyPnl = dailyClosedTrades.reduce((sum, t) => sum + (t.pnl ? Number(t.pnl) : 0), 0);

  let consecutiveLosses = 0;
  const sortedClosed = [...closedTrades].sort((a, b) => {
    if (!a.closedAt || !b.closedAt) return 0;
    return new Date(b.closedAt).getTime() - new Date(a.closedAt).getTime();
  });
  for (const t of sortedClosed) {
    if (t.pnl != null && Number(t.pnl) < 0) consecutiveLosses++;
    else break;
  }

  return res.json({
    balance,
    totalPnl,
    dailyPnl,
    winRate: Math.round(winRate * 10) / 10,
    totalTrades: allTrades.length,
    openTrades: openTradesResult[0].count,
    activeSignals: activeSignalsResult[0].count,
    drawdown: Math.round(drawdown * 100) / 100,
    consecutiveLosses,
    regime: latestRegime[0]?.regime ?? null,
    regimeConfidence: latestRegime[0]?.confidence ?? null,
    bestTrade,
    worstTrade,
    avgRR: avgRR != null ? Math.round(avgRR * 100) / 100 : null,
  });
});

export default router;
