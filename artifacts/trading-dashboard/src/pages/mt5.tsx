import { useState } from "react";
import { useGetMt5Status, useGetMt5Activity, useMt5Webhook } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Copy, Wifi, WifiOff, Terminal, ArrowUp, ArrowDown, RefreshCw, Zap, TrendingUp, BookOpen } from "lucide-react";

const WEBHOOK_PATH = "/api/mt5/webhook";

function getWebhookUrl() {
  const base = window.location.origin;
  return `${base}${WEBHOOK_PATH}`;
}

function eventColor(type: string) {
  switch (type) {
    case "signal": return "text-blue-400";
    case "trade_open": return "text-emerald-400";
    case "trade_close": return "text-amber-400";
    case "account_update": return "text-purple-400";
    case "ping": return "text-muted-foreground";
    default: return "text-foreground";
  }
}

function eventIcon(type: string) {
  switch (type) {
    case "signal": return <Zap className="w-3.5 h-3.5" />;
    case "trade_open": return <ArrowUp className="w-3.5 h-3.5" />;
    case "trade_close": return <TrendingUp className="w-3.5 h-3.5" />;
    case "account_update": return <RefreshCw className="w-3.5 h-3.5" />;
    case "ping": return <Wifi className="w-3.5 h-3.5" />;
    default: return <Terminal className="w-3.5 h-3.5" />;
  }
}

const EA_CODE = `//+------------------------------------------------------------------+
//|                                              EJIDIAH AI.mq5      |
//|                         Ejidiah AI Trading Platform Bridge       |
//+------------------------------------------------------------------+
#property copyright "Ejidiah AI"
#property version   "1.00"
#property strict

//--- Inputs
input string WebhookURL          = "${getWebhookUrl()}";
input int    HeartbeatSeconds    = 30;   // Account update interval (seconds)

//--- State
datetime g_lastHeartbeat = 0;

//+------------------------------------------------------------------+
//| EA Initialisation                                                |
//+------------------------------------------------------------------+
int OnInit()
{
   Print("Ejidiah AI Bridge started. URL: ", WebhookURL);
   // Send initial ping so the dashboard shows EA Connected
   SendWebhook("ping", "", 0, 0, 0, 0, 0, "",
               AccountInfoDouble(ACCOUNT_BALANCE),
               AccountInfoDouble(ACCOUNT_EQUITY));
   return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
//| EA Deinitialisation                                              |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   Print("Ejidiah AI Bridge stopped. Reason code: ", reason);
}

//+------------------------------------------------------------------+
//| Tick handler — sends throttled account heartbeat                |
//+------------------------------------------------------------------+
void OnTick()
{
   if((int)(TimeCurrent() - g_lastHeartbeat) >= HeartbeatSeconds)
   {
      SendWebhook("account_update", "", 0, 0, 0, 0, 0, "",
                  AccountInfoDouble(ACCOUNT_BALANCE),
                  AccountInfoDouble(ACCOUNT_EQUITY));
      g_lastHeartbeat = TimeCurrent();
   }
}

//+------------------------------------------------------------------+
//| Trade transaction handler — auto-detects opens & closes         |
//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest     &request,
                        const MqlTradeResult      &result)
{
   if(trans.type != TRADE_TRANSACTION_DEAL_ADD) return;

   ulong dealTicket = trans.deal;
   if(!HistoryDealSelect(dealTicket)) return;

   ENUM_DEAL_ENTRY entryType =
      (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
   ENUM_DEAL_TYPE  dealType  =
      (ENUM_DEAL_TYPE)HistoryDealGetInteger(dealTicket, DEAL_TYPE);

   string sym    = HistoryDealGetString(dealTicket,  DEAL_SYMBOL);
   double price  = HistoryDealGetDouble(dealTicket,  DEAL_PRICE);
   double sl     = HistoryDealGetDouble(dealTicket,  DEAL_SL);
   double tp     = HistoryDealGetDouble(dealTicket,  DEAL_TP);
   double lots   = HistoryDealGetDouble(dealTicket,  DEAL_VOLUME);
   double pnl    = HistoryDealGetDouble(dealTicket,  DEAL_PROFIT);
   string dir    = (dealType == DEAL_TYPE_BUY) ? "BUY" : "SELL";
   string tkt    = IntegerToString(dealTicket);

   if(entryType == DEAL_ENTRY_IN)
   {
      SendWebhook("trade_open", sym, price, sl, tp, lots, 0, tkt,
                  AccountInfoDouble(ACCOUNT_BALANCE),
                  AccountInfoDouble(ACCOUNT_EQUITY));
   }
   else if(entryType == DEAL_ENTRY_OUT || entryType == DEAL_ENTRY_INOUT)
   {
      SendWebhook("trade_close", sym, price, 0, 0, lots, pnl, tkt,
                  AccountInfoDouble(ACCOUNT_BALANCE),
                  AccountInfoDouble(ACCOUNT_EQUITY));
   }
}

//+------------------------------------------------------------------+
//| Send JSON POST to the Ejidiah AI webhook                        |
//+------------------------------------------------------------------+
void SendWebhook(string ev, string sym, double price, double sl,
                 double tp, double lots, double pnl,
                 string ticket, double bal, double eq)
{
   string body = "{";
   body += "\\"event\\":\\"" + ev + "\\"";
   if(sym    != "") body += ",\\"symbol\\":\\"" + sym + "\\"";
   if(price  >  0) body += ",\\"price\\":" + DoubleToString(price, 5);
   if(sl     >  0) body += ",\\"stopLoss\\":" + DoubleToString(sl, 5);
   if(tp     >  0) body += ",\\"takeProfit\\":" + DoubleToString(tp, 5);
   if(lots   >  0) body += ",\\"lotSize\\":" + DoubleToString(lots, 2);
   if(pnl   != 0)  body += ",\\"pnl\\":" + DoubleToString(pnl, 2);
   if(ticket != "") body += ",\\"ticket\\":\\"" + ticket + "\\"";
   if(bal    >  0) body += ",\\"balance\\":" + DoubleToString(bal, 2);
   if(eq     >  0) body += ",\\"equity\\":" + DoubleToString(eq, 2);
   body += "}";

   char   post[];   StringToCharArray(body, post, 0, StringLen(body));
   char   res[];
   string resHeaders = "";
   string reqHeaders = "Content-Type: application/json\\r\\n";

   int httpCode = WebRequest("POST", WebhookURL, reqHeaders,
                              5000, post, res, resHeaders);
   if(httpCode == -1)
      Print("Ejidiah AI: WebRequest failed. Error=", GetLastError(),
            " — Add domain to: Tools > Options > Expert Advisors > Allow WebRequest");
   else
      Print("Ejidiah AI: [", ev, "] HTTP ", httpCode);
}`;

export default function MT5Page() {
  const { toast } = useToast();
  const [testLoading, setTestLoading] = useState(false);

  const { data: status, refetch: refetchStatus } = useGetMt5Status({ query: { refetchInterval: 10000 } });
  const { data: activity, refetch: refetchActivity } = useGetMt5Activity({ limit: 30 }, { query: { refetchInterval: 10000 } });
  const { mutateAsync: sendWebhook } = useMt5Webhook();

  const connected = status?.connected ?? false;

  function copyUrl() {
    navigator.clipboard.writeText(getWebhookUrl());
    toast({ title: "Webhook URL copied", description: getWebhookUrl() });
  }

  function copyCode() {
    navigator.clipboard.writeText(EA_CODE);
    toast({ title: "EA snippet copied", description: "Paste into your MQL5 Expert Advisor" });
  }

  async function sendPing() {
    setTestLoading(true);
    try {
      await sendWebhook({ data: { event: "ping" } });
      toast({ title: "Ping sent", description: "MT5 webhook is reachable" });
      refetchStatus();
      refetchActivity();
    } catch {
      toast({ title: "Ping failed", description: "Check the URL configuration", variant: "destructive" });
    } finally {
      setTestLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase">MT5 Integration</h1>
          <p className="text-muted-foreground text-sm mt-1">Connect your MetaTrader 5 EA to push trades and signals</p>
        </div>
        <div className={cn("flex items-center gap-2 px-3 py-1.5 rounded-md border text-sm font-medium",
          connected ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border-destructive/40 bg-destructive/10 text-destructive")}>
          {connected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          {connected ? "EA Connected" : "Not Connected"}
        </div>
      </div>

      {/* Status Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Status", value: connected ? "Online" : "Offline", color: connected ? "text-emerald-400" : "text-destructive" },
          { label: "Last Event", value: status?.lastEvent ?? "—" },
          { label: "Last Seen", value: status?.lastSeen ? `${status.minutesSinceLastPing}m ago` : "Never" },
          { label: "MT5 Balance", value: status?.balance != null ? `$${status.balance.toLocaleString("en", { minimumFractionDigits: 2 })}` : "—" },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{s.label}</p>
            <p className={cn("text-xl font-bold", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Webhook URL */}
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
            <Terminal className="w-4 h-4 text-primary" /> Webhook Endpoint
          </h2>
          <div className="flex items-center gap-2 bg-background rounded-md border border-border px-3 py-2.5">
            <code className="text-xs text-primary flex-1 break-all">{WEBHOOK_PATH}</code>
            <Button size="sm" variant="ghost" onClick={copyUrl} className="h-7 w-7 p-0 shrink-0">
              <Copy className="w-3.5 h-3.5" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Use <strong>POST</strong> with <code>Content-Type: application/json</code>. No authentication required — deploy behind a private VPS or firewall.</p>

          <div className="flex gap-2 pt-1">
            <Button size="sm" variant="outline" onClick={sendPing} disabled={testLoading}>
              <Wifi className="w-3.5 h-3.5 mr-2" />
              {testLoading ? "Sending..." : "Test Ping"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => { refetchStatus(); refetchActivity(); }}>
              <RefreshCw className="w-3.5 h-3.5 mr-2" /> Refresh
            </Button>
          </div>

          {/* Event types reference */}
          <div className="space-y-2 pt-2 border-t border-border">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Supported Event Types</p>
            {[
              { type: "signal", desc: "New trade signal detected by your EA" },
              { type: "trade_open", desc: "Trade executed and opened" },
              { type: "trade_close", desc: "Trade closed with P&L" },
              { type: "account_update", desc: "Account balance / equity snapshot" },
              { type: "ping", desc: "Heartbeat / connectivity check" },
            ].map((e) => (
              <div key={e.type} className="flex items-start gap-2 text-xs">
                <span className={cn("font-mono font-semibold w-28 shrink-0", eventColor(e.type))}>{e.type}</span>
                <span className="text-muted-foreground">{e.desc}</span>
              </div>
            ))}
          </div>
        </div>

        {/* MQL5 EA Snippet */}
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" /> MQL5 EA Snippet
            </h2>
            <Button size="sm" variant="outline" onClick={copyCode}>
              <Copy className="w-3.5 h-3.5 mr-2" /> Copy
            </Button>
          </div>
          <div className="bg-background rounded-md border border-border p-3 overflow-auto max-h-72">
            <pre className="text-xs text-muted-foreground whitespace-pre font-mono leading-relaxed">{EA_CODE}</pre>
          </div>
          <p className="text-xs text-muted-foreground">
            Enable <strong>WebRequest</strong> in MT5: <em>Tools → Options → Expert Advisors → Allow WebRequest</em> and add your domain to the URL list.
          </p>
        </div>
      </div>

      {/* Activity Log */}
      <div className="rounded-lg border border-border bg-card">
        <div className="p-5 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
            <Terminal className="w-4 h-4 text-primary" /> Live Activity Log
          </h2>
          <span className="text-xs text-muted-foreground">{activity?.length ?? 0} events</span>
        </div>

        {!activity || activity.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-sm space-y-2">
            <WifiOff className="w-8 h-8 mx-auto opacity-30 mb-3" />
            <p>No MT5 events received yet.</p>
            <p className="text-xs">Configure your EA with the webhook URL above and click <strong>Test Ping</strong> to verify.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {activity.map((event) => (
              <div key={event.id} className="px-5 py-3 flex items-start gap-4 hover:bg-accent/20 transition-colors">
                <div className={cn("mt-0.5 shrink-0", eventColor(event.eventType))}>
                  {eventIcon(event.eventType)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className={cn("text-xs font-mono border-current", eventColor(event.eventType))}>
                      {event.eventType}
                    </Badge>
                    {event.symbol && (
                      <span className="text-sm font-semibold">{event.symbol}</span>
                    )}
                    {event.direction && (
                      <span className={cn("text-xs font-bold", event.direction === "BUY" ? "text-emerald-400" : "text-destructive")}>
                        {event.direction === "BUY" ? <ArrowUp className="w-3 h-3 inline" /> : <ArrowDown className="w-3 h-3 inline" />}
                        {" "}{event.direction}
                      </span>
                    )}
                    {event.price != null && (
                      <span className="text-xs text-muted-foreground">@ {event.price.toFixed(5)}</span>
                    )}
                    {event.pnl != null && (
                      <span className={cn("text-xs font-semibold", event.pnl >= 0 ? "text-emerald-400" : "text-destructive")}>
                        {event.pnl >= 0 ? "+" : ""}${event.pnl.toFixed(2)}
                      </span>
                    )}
                    {event.balance != null && (
                      <span className="text-xs text-muted-foreground">Bal: ${event.balance.toFixed(2)}</span>
                    )}
                    {event.ticket && (
                      <span className="text-xs text-muted-foreground">#{event.ticket}</span>
                    )}
                    {event.comment && (
                      <span className="text-xs text-muted-foreground italic">{event.comment}</span>
                    )}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground shrink-0 font-mono">
                  {new Date(event.receivedAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
