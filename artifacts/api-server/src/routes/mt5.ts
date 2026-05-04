import { Router } from "express";
import { db, mt5EventsTable, tradesTable, signalsTable, portfolioSnapshotsTable, marketRegimesTable } from "@workspace/db";
import { desc, eq, and } from "drizzle-orm";

const router = Router();

async function getLatestRegime() {
  const [regime] = await db
    .select({ regime: marketRegimesTable.regime })
    .from(marketRegimesTable)
    .orderBy(desc(marketRegimesTable.detectedAt))
    .limit(1);
  return regime?.regime ?? "TRENDING";
}

async function getLatestBalance() {
  const [snap] = await db
    .select()
    .from(portfolioSnapshotsTable)
    .orderBy(desc(portfolioSnapshotsTable.recordedAt))
    .limit(1);
  return snap ? Number(snap.balance) : 10000;
}

router.post("/webhook", async (req, res) => {
  try {
    const body = req.body as {
      event: string;
      symbol?: string;
      direction?: string;
      price?: number;
      stopLoss?: number;
      takeProfit?: number;
      lotSize?: number;
      pnl?: number;
      balance?: number;
      equity?: number;
      ticket?: string;
      comment?: string;
      confidence?: number;
      strategy?: string;
      regime?: string;
    };

    if (!body.event) {
      return res.status(400).json({ error: "missing_event", message: "event field is required" });
    }

    const validEvents = ["signal", "trade_open", "trade_close", "account_update", "ping"];
    if (!validEvents.includes(body.event)) {
      return res.status(400).json({ error: "invalid_event", message: `event must be one of: ${validEvents.join(", ")}` });
    }

    // Log the raw event
    const [inserted] = await db
      .insert(mt5EventsTable)
      .values({
        eventType: body.event as typeof mt5EventsTable.$inferInsert["eventType"],
        symbol: body.symbol ?? null,
        direction: body.direction ?? null,
        price: body.price !== undefined ? String(body.price) : null,
        stopLoss: body.stopLoss !== undefined ? String(body.stopLoss) : null,
        takeProfit: body.takeProfit !== undefined ? String(body.takeProfit) : null,
        lotSize: body.lotSize !== undefined ? String(body.lotSize) : null,
        pnl: body.pnl !== undefined ? String(body.pnl) : null,
        balance: body.balance !== undefined ? String(body.balance) : null,
        equity: body.equity !== undefined ? String(body.equity) : null,
        ticket: body.ticket ?? null,
        comment: body.comment ?? null,
        rawPayload: JSON.stringify(body),
      })
      .returning();

    // ── Auto-integration: create records based on event type ──────────────

    if (body.event === "signal" && body.symbol && body.direction && body.price) {
      const sl = body.stopLoss ?? 0;
      const tp = body.takeProfit ?? 0;
      const slDist = Math.abs(body.price - sl);
      const tpDist = Math.abs(tp - body.price);
      const rr = slDist > 0 ? Math.round((tpDist / slDist) * 100) / 100 : 2.0;
      const regime = body.regime ?? (await getLatestRegime());

      await db.insert(signalsTable).values({
        symbol: body.symbol,
        direction: body.direction,
        strategy: body.strategy ?? "MT5",
        entryPrice: String(body.price),
        stopLoss: String(sl),
        takeProfit: String(tp),
        confidence: body.confidence ?? 70,
        regime,
        riskReward: String(rr),
        notes: body.comment ?? `MT5 signal — ticket: ${body.ticket ?? "N/A"}`,
        status: "active",
      });
    }

    if (body.event === "trade_open" && body.symbol && body.direction && body.price) {
      const regime = body.regime ?? (await getLatestRegime());
      await db.insert(tradesTable).values({
        symbol: body.symbol,
        direction: body.direction as "BUY" | "SELL",
        strategy: body.strategy ?? "MT5",
        entryPrice: String(body.price),
        stopLoss: String(body.stopLoss ?? 0),
        takeProfit: String(body.takeProfit ?? 0),
        lotSize: String(body.lotSize ?? 0.01),
        confidence: body.confidence ?? 70,
        regime,
        notes: body.comment ?? null,
        mt5Ticket: body.ticket ?? null,
        status: "open",
      });
    }

    if (body.event === "trade_close" && body.ticket) {
      // Find the matching open trade by ticket number
      const [openTrade] = await db
        .select()
        .from(tradesTable)
        .where(and(eq(tradesTable.mt5Ticket, body.ticket), eq(tradesTable.status, "open")))
        .limit(1);

      if (openTrade) {
        const exitPrice = body.price ?? 0;
        const pnl = body.pnl ?? 0;
        const entryPrice = Number(openTrade.entryPrice);
        const pipSize = openTrade.symbol.includes("JPY") ? 0.01 : 0.0001;
        const pnlPips = Math.round(
          (openTrade.direction === "BUY" ? exitPrice - entryPrice : entryPrice - exitPrice) / pipSize
        );

        await db
          .update(tradesTable)
          .set({
            exitPrice: String(exitPrice),
            pnl: String(pnl),
            pnlPips: String(pnlPips),
            status: "closed",
            closedAt: new Date(),
          })
          .where(eq(tradesTable.id, openTrade.id));
      }
    }

    if (body.event === "account_update" && body.balance !== undefined && body.equity !== undefined) {
      const currentBalance = await getLatestBalance();
      const peakBalance = Math.max(currentBalance, body.balance);
      const drawdown = peakBalance > 0 ? ((peakBalance - body.equity) / peakBalance) * 100 : 0;
      const pnl = body.equity - body.balance;

      await db.insert(portfolioSnapshotsTable).values({
        balance: String(body.balance),
        equity: String(body.equity),
        pnl: String(pnl),
        drawdown: String(Math.round(drawdown * 10000) / 10000),
      });
    }

    req.log.info({ eventType: body.event, symbol: body.symbol }, "MT5 webhook processed");

    return res.json({ ok: true, message: `${body.event} event recorded`, eventId: inserted.id });
  } catch (err) {
    req.log.error(err, "MT5 webhook error");
    return res.status(500).json({ error: "internal_error", message: "Failed to process MT5 event" });
  }
});

router.get("/activity", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const events = await db
      .select()
      .from(mt5EventsTable)
      .orderBy(desc(mt5EventsTable.receivedAt))
      .limit(limit);

    const mapped = events.map((e) => ({
      id: e.id,
      eventType: e.eventType,
      symbol: e.symbol,
      direction: e.direction,
      price: e.price ? Number(e.price) : null,
      stopLoss: e.stopLoss ? Number(e.stopLoss) : null,
      takeProfit: e.takeProfit ? Number(e.takeProfit) : null,
      lotSize: e.lotSize ? Number(e.lotSize) : null,
      pnl: e.pnl ? Number(e.pnl) : null,
      balance: e.balance ? Number(e.balance) : null,
      equity: e.equity ? Number(e.equity) : null,
      ticket: e.ticket,
      comment: e.comment,
      receivedAt: e.receivedAt.toISOString(),
    }));

    return res.json(mapped);
  } catch (err) {
    req.log.error(err, "MT5 activity error");
    return res.status(500).json({ error: "internal_error", message: "Failed to fetch MT5 activity" });
  }
});

router.get("/status", async (req, res) => {
  try {
    const [latest] = await db
      .select()
      .from(mt5EventsTable)
      .orderBy(desc(mt5EventsTable.receivedAt))
      .limit(1);

    if (!latest) {
      return res.json({ connected: false, lastSeen: null, lastEvent: null, balance: null, equity: null, minutesSinceLastPing: null });
    }

    const minutesSince = (Date.now() - new Date(latest.receivedAt).getTime()) / 60000;
    const connected = minutesSince < 5;

    const [accountEvent] = await db
      .select()
      .from(mt5EventsTable)
      .where(eq(mt5EventsTable.eventType, "account_update"))
      .orderBy(desc(mt5EventsTable.receivedAt))
      .limit(1);

    return res.json({
      connected,
      lastSeen: latest.receivedAt.toISOString(),
      lastEvent: latest.eventType,
      balance: accountEvent?.balance ? Number(accountEvent.balance) : null,
      equity: accountEvent?.equity ? Number(accountEvent.equity) : null,
      minutesSinceLastPing: Math.round(minutesSince),
    });
  } catch (err) {
    req.log.error(err, "MT5 status error");
    return res.status(500).json({ error: "internal_error", message: "Failed to fetch MT5 status" });
  }
});

export default router;
