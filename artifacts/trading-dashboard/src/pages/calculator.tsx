import { useState, useEffect } from "react";
import { useGetPortfolioSummary } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { Calculator, TrendingUp, TrendingDown, AlertTriangle, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const SYMBOL_SPECS: Record<string, { pipSize: number; lotValue: number; label: string }> = {
  XAUUSD: { pipSize: 0.1,    lotValue: 100,   label: "Gold (XAU/USD)" },
  EURUSD: { pipSize: 0.0001, lotValue: 100000, label: "EUR/USD" },
  GBPUSD: { pipSize: 0.0001, lotValue: 100000, label: "GBP/USD" },
  USDJPY: { pipSize: 0.01,   lotValue: 100000, label: "USD/JPY" },
  GBPJPY: { pipSize: 0.01,   lotValue: 100000, label: "GBP/JPY" },
  EURJPY: { pipSize: 0.01,   lotValue: 100000, label: "EUR/JPY" },
  AUDUSD: { pipSize: 0.0001, lotValue: 100000, label: "AUD/USD" },
  USDCAD: { pipSize: 0.0001, lotValue: 100000, label: "USD/CAD" },
  USDCHF: { pipSize: 0.0001, lotValue: 100000, label: "USD/CHF" },
  NASDAQ: { pipSize: 0.01,   lotValue: 20,     label: "NASDAQ (NAS100)" },
  SP500:  { pipSize: 0.01,   lotValue: 50,     label: "S&P 500 (SPX500)" },
  US30:   { pipSize: 1,      lotValue: 5,      label: "Dow Jones (US30)" },
  BTCUSD: { pipSize: 1,      lotValue: 1,      label: "Bitcoin (BTC/USD)" },
};

function num(v: string) { return parseFloat(v) || 0; }

export default function CalculatorPage() {
  const { data: summary } = useGetPortfolioSummary();
  const liveBalance = summary?.balance ?? 10000;

  const [symbol,    setSymbol]    = useState("XAUUSD");
  const [direction, setDirection] = useState<"BUY" | "SELL">("BUY");
  const [balance,   setBalance]   = useState(String(liveBalance));
  const [riskPct,   setRiskPct]   = useState("1");
  const [entry,     setEntry]     = useState("");
  const [sl,        setSl]        = useState("");
  const [tp,        setTp]        = useState("");

  // Sync balance when portfolio data loads
  useEffect(() => {
    if (summary?.balance) setBalance(String(Math.round(summary.balance * 100) / 100));
  }, [summary?.balance]);

  const spec     = SYMBOL_SPECS[symbol] ?? SYMBOL_SPECS.EURUSD;
  const bal      = num(balance);
  const riskAmt  = bal * (num(riskPct) / 100);
  const entryN   = num(entry);
  const slN      = num(sl);
  const tpN      = num(tp);

  const slPips   = slN > 0 && entryN > 0 ? Math.abs(entryN - slN) / spec.pipSize : 0;
  const tpPips   = tpN > 0 && entryN > 0 ? Math.abs(tpN - entryN) / spec.pipSize : 0;

  const pipValuePerLot  = spec.lotValue * spec.pipSize;
  const lots            = slPips > 0 && pipValuePerLot > 0 ? riskAmt / (slPips * pipValuePerLot) : 0;
  const lotsRounded     = Math.floor(lots * 100) / 100;

  const dollarRisk      = lotsRounded * slPips * pipValuePerLot;
  const dollarReward    = lotsRounded * tpPips * pipValuePerLot;
  const rr              = dollarRisk > 0 ? dollarReward / dollarRisk : 0;

  const slValid = direction === "BUY" ? slN < entryN : slN > entryN;
  const tpValid = direction === "BUY" ? tpN > entryN : tpN < entryN;

  function handleDirectionFlip(dir: "BUY" | "SELL") {
    setDirection(dir);
    // Swap SL / TP if both are set and on the wrong side
    if (entry && sl && tp) {
      if (dir === "SELL") {
        if (num(sl) < num(entry) && num(tp) > num(entry)) {
          // Currently BUY biased — reflect around entry
        }
      }
    }
  }

  const RISK_PRESETS = ["0.5", "1", "1.5", "2", "3"];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-2xl font-bold uppercase tracking-tight">Risk Calculator</h1>
        <p className="text-muted-foreground text-sm mt-1">SMC position sizing — never risk more than your plan allows</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* ── Input Panel ─────────────────────────────────────────────── */}
        <div className="lg:col-span-3 space-y-5 rounded-lg border border-border bg-card p-6">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <Calculator className="w-4 h-4 text-primary" /> Trade Parameters
          </h2>

          {/* Symbol + Direction */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Symbol</label>
              <Select value={symbol} onValueChange={setSymbol}>
                <SelectTrigger className="bg-background border-border font-mono">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SYMBOL_SPECS).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="font-mono">{k} — {v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Direction</label>
              <div className="flex gap-2">
                <Button
                  variant={direction === "BUY" ? "default" : "outline"}
                  className={cn("flex-1 font-bold", direction === "BUY" && "bg-emerald-600 hover:bg-emerald-700 text-white")}
                  onClick={() => handleDirectionFlip("BUY")}
                >
                  <TrendingUp className="w-4 h-4 mr-1" /> BUY
                </Button>
                <Button
                  variant={direction === "SELL" ? "default" : "outline"}
                  className={cn("flex-1 font-bold", direction === "SELL" && "bg-red-600 hover:bg-red-700 text-white")}
                  onClick={() => handleDirectionFlip("SELL")}
                >
                  <TrendingDown className="w-4 h-4 mr-1" /> SELL
                </Button>
              </div>
            </div>
          </div>

          {/* Balance + Risk */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Account Balance ($)</label>
              <Input
                type="number"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="bg-background border-border font-mono"
                placeholder="10000"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Risk Per Trade (%)</label>
              <Input
                type="number"
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
                className="bg-background border-border font-mono"
                placeholder="1"
                step="0.25"
                min="0.1"
                max="10"
              />
              <div className="flex gap-1 pt-0.5">
                {RISK_PRESETS.map((p) => (
                  <button
                    key={p}
                    onClick={() => setRiskPct(p)}
                    className={cn(
                      "text-xs px-2 py-0.5 rounded border font-mono transition-colors",
                      riskPct === p
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:border-primary hover:text-primary"
                    )}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Price Levels */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Entry Price", value: entry, set: setEntry, hint: "Your entry level" },
              { label: "Stop Loss", value: sl, set: setSl, hint: direction === "BUY" ? "Below entry" : "Above entry", warn: sl && !slValid },
              { label: "Take Profit", value: tp, set: setTp, hint: direction === "BUY" ? "Above entry" : "Below entry", warn: tp && !tpValid },
            ].map((f) => (
              <div key={f.label} className="space-y-1.5">
                <label className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  {f.label}
                  {f.warn && <AlertTriangle className="w-3 h-3 text-amber-400" />}
                </label>
                <Input
                  type="number"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className={cn("bg-background border-border font-mono", f.warn && "border-amber-500/60")}
                  placeholder="0.00000"
                  step="any"
                />
                <p className="text-xs text-muted-foreground">{f.hint}</p>
              </div>
            ))}
          </div>

          {/* Pip info */}
          <div className="grid grid-cols-3 gap-3 pt-1 border-t border-border text-xs text-muted-foreground">
            <div>
              <span className="uppercase tracking-wider block mb-0.5">SL Distance</span>
              <span className="font-mono text-foreground">{slPips > 0 ? slPips.toFixed(1) : "—"} pips</span>
            </div>
            <div>
              <span className="uppercase tracking-wider block mb-0.5">TP Distance</span>
              <span className="font-mono text-foreground">{tpPips > 0 ? tpPips.toFixed(1) : "—"} pips</span>
            </div>
            <div>
              <span className="uppercase tracking-wider block mb-0.5">Pip Value / Lot</span>
              <span className="font-mono text-foreground">${pipValuePerLot.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* ── Results Panel ────────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">
          {/* Position Size — main result */}
          <div className={cn(
            "rounded-lg border-2 p-6 text-center space-y-1 transition-colors",
            lotsRounded > 0 ? "border-primary bg-primary/5" : "border-border bg-card"
          )}>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Position Size</p>
            <p className={cn("text-5xl font-bold font-mono tabular-nums", lotsRounded > 0 ? "text-primary" : "text-muted-foreground")}>
              {lotsRounded > 0 ? lotsRounded.toFixed(2) : "—"}
            </p>
            <p className="text-sm text-muted-foreground">lots</p>
          </div>

          {/* Risk / Reward breakdown */}
          <div className="rounded-lg border border-border bg-card p-5 space-y-3">
            <h3 className="text-xs uppercase tracking-widest text-muted-foreground">Breakdown</h3>
            {[
              { label: "Dollar at Risk",   value: dollarRisk > 0   ? `$${dollarRisk.toFixed(2)}`   : "—", color: "text-destructive" },
              { label: "Potential Reward", value: dollarReward > 0 ? `$${dollarReward.toFixed(2)}` : "—", color: "text-emerald-400" },
              { label: "Risk : Reward",    value: rr > 0           ? `1 : ${rr.toFixed(2)}`        : "—", color: rr >= 2 ? "text-emerald-400" : rr >= 1 ? "text-amber-400" : "text-destructive" },
              { label: "Risk % of Account",value: bal > 0 && dollarRisk > 0 ? `${((dollarRisk / bal) * 100).toFixed(2)}%` : "—", color: "text-foreground" },
            ].map((r) => (
              <div key={r.label} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{r.label}</span>
                <span className={cn("font-mono font-semibold tabular-nums", r.color)}>{r.value}</span>
              </div>
            ))}
          </div>

          {/* Risk quality badge */}
          {rr > 0 && (
            <div className={cn(
              "rounded-lg border p-4 text-sm font-medium text-center",
              rr >= 3    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" :
              rr >= 2    ? "border-primary/40 bg-primary/10 text-primary" :
              rr >= 1    ? "border-amber-500/40 bg-amber-500/10 text-amber-400" :
                           "border-destructive/40 bg-destructive/10 text-destructive"
            )}>
              {rr >= 3 ? "Excellent R:R — SMC Grade A" :
               rr >= 2 ? "Good R:R — Meets minimum" :
               rr >= 1 ? "Marginal R:R — Consider skipping" :
                         "Poor R:R — Do not take this trade"}
            </div>
          )}

          {/* SMC Rules reminder */}
          <div className="rounded-lg border border-border bg-card p-5 space-y-2 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground uppercase tracking-wider text-xs">SMC Risk Rules</p>
            {[
              "Max 1–2% risk per trade",
              "Minimum 1:2 Risk:Reward",
              "No trade without a defined SL",
              "Stop above/below a structural level",
              "Max 3 concurrent open positions",
            ].map((rule) => (
              <div key={rule} className="flex items-start gap-2">
                <span className="text-primary mt-0.5">▸</span>
                <span>{rule}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
