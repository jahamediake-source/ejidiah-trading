import { Router } from "express";
import { db } from "@workspace/db";
import { mt5EventsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";

const router = Router();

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
    };

    if (!body.event) {
      return res.status(400).json({ error: "missing_event", message: "event field is required" });
    }

    const validEvents = ["signal", "trade_open", "trade_close", "account_update", "ping"];
    if (!validEvents.includes(body.event)) {
      return res.status(400).json({ error: "invalid_event", message: `event must be one of: ${validEvents.join(", ")}` });
    }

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

    req.log.info({ eventType: body.event, symbol: body.symbol }, "MT5 webhook received");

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
