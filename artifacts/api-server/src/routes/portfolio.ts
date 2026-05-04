import { Router } from "express";
import { db, portfolioSnapshotsTable, tradesTable } from "@workspace/db";
import { desc, gte, eq, count, sql } from "drizzle-orm";
import {
  CreatePortfolioSnapshotBody,
  GetPortfolioSnapshotsQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/portfolio/summary", async (req, res) => {
  const snapshots = await db
    .select()
    .from(portfolioSnapshotsTable)
    .orderBy(desc(portfolioSnapshotsTable.recordedAt))
    .limit(1);

  const latest = snapshots[0];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [allTrades, openTradesResult, dailySnaps, weeklySnaps] = await Promise.all([
    db.select().from(tradesTable),
    db.select({ count: count() }).from(tradesTable).where(eq(tradesTable.status, "open")),
    db.select().from(portfolioSnapshotsTable).where(gte(portfolioSnapshotsTable.recordedAt, today)).orderBy(portfolioSnapshotsTable.recordedAt),
    db.select().from(portfolioSnapshotsTable).where(gte(portfolioSnapshotsTable.recordedAt, weekAgo)).orderBy(portfolioSnapshotsTable.recordedAt),
  ]);

  const closedTrades = allTrades.filter(t => t.status === "closed");
  const wins = closedTrades.filter(t => t.pnl != null && Number(t.pnl) > 0);
  const winRate = closedTrades.length > 0 ? (wins.length / closedTrades.length) * 100 : 0;

  const totalPnl = closedTrades.reduce((sum, t) => sum + (t.pnl ? Number(t.pnl) : 0), 0);

  const balance = latest ? Number(latest.balance) : 10000;
  const equity = latest ? Number(latest.equity) : 10000;
  const peakBalance = snapshots.length > 0
    ? Math.max(...(await db.select({ bal: portfolioSnapshotsTable.balance }).from(portfolioSnapshotsTable)).map(s => Number(s.bal)))
    : balance;

  const drawdown = peakBalance > 0 ? ((peakBalance - balance) / peakBalance) * 100 : 0;

  const dailyPnl = dailySnaps.length >= 2
    ? Number(dailySnaps[dailySnaps.length - 1].pnl) - Number(dailySnaps[0].pnl)
    : (latest ? Number(latest.pnl) : 0);

  const weeklyPnl = weeklySnaps.length >= 2
    ? Number(weeklySnaps[weeklySnaps.length - 1].balance) - Number(weeklySnaps[0].balance)
    : totalPnl;

  return res.json({
    balance,
    equity,
    totalPnl,
    dailyPnl,
    weeklyPnl,
    winRate: Math.round(winRate * 10) / 10,
    totalTrades: allTrades.length,
    openTrades: openTradesResult[0].count,
    drawdown: Math.round(drawdown * 100) / 100,
    peakBalance,
  });
});

router.get("/portfolio/snapshots", async (req, res) => {
  const parsed = GetPortfolioSnapshotsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_params", message: parsed.error.message });
  }

  const days = parsed.data.days ?? 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const snapshots = await db
    .select()
    .from(portfolioSnapshotsTable)
    .where(gte(portfolioSnapshotsTable.recordedAt, since))
    .orderBy(portfolioSnapshotsTable.recordedAt);

  return res.json(
    snapshots.map(s => ({
      id: s.id,
      balance: Number(s.balance),
      equity: Number(s.equity),
      pnl: Number(s.pnl),
      drawdown: Number(s.drawdown),
      recordedAt: s.recordedAt.toISOString(),
    }))
  );
});

router.post("/portfolio/snapshots", async (req, res) => {
  const parsed = CreatePortfolioSnapshotBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_body", message: parsed.error.message });
  }

  const [snapshot] = await db
    .insert(portfolioSnapshotsTable)
    .values({
      balance: String(parsed.data.balance),
      equity: String(parsed.data.equity),
      pnl: String(parsed.data.pnl),
      drawdown: String(parsed.data.drawdown),
    })
    .returning();

  return res.status(201).json({
    id: snapshot.id,
    balance: Number(snapshot.balance),
    equity: Number(snapshot.equity),
    pnl: Number(snapshot.pnl),
    drawdown: Number(snapshot.drawdown),
    recordedAt: snapshot.recordedAt.toISOString(),
  });
});

export default router;
