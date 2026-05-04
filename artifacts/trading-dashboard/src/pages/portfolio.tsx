import { useGetPortfolioSummary, useGetPortfolioSnapshots, useListTrades } from "@workspace/api-client-react";
import { formatCurrency, formatPercentage, cn } from "@/lib/utils";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Cell, PieChart, Pie, Legend,
} from "recharts";
import { TrendingUp, TrendingDown, Target, BarChart2 } from "lucide-react";

const REGIME_COLORS: Record<string, string> = {
  TRENDING: "#10b981",
  RANGING: "#3b82f6",
  VOLATILE: "#f59e0b",
  LOW_VOLATILITY: "#6366f1",
};

export default function Portfolio() {
  const { data: summary, isLoading: summaryLoading } = useGetPortfolioSummary();
  const { data: snapshots, isLoading: snapshotsLoading } = useGetPortfolioSnapshots({ days: 30 });
  const { data: tradeData, isLoading: tradesLoading } = useListTrades({ status: "closed", limit: 200 });

  if (summaryLoading || snapshotsLoading || tradesLoading) {
    return <div className="text-muted-foreground text-sm uppercase tracking-widest animate-pulse">Loading Analytics...</div>;
  }

  const chartData = snapshots
    ? [...snapshots].reverse().map((s) => ({
        date: new Date(s.recordedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        equity: s.equity,
        balance: s.balance,
      }))
    : [];

  const trades = tradeData?.trades ?? [];

  // Strategy breakdown
  const strategyMap: Record<string, { trades: number; wins: number; pnl: number }> = {};
  for (const t of trades) {
    const key = t.strategy;
    if (!strategyMap[key]) strategyMap[key] = { trades: 0, wins: 0, pnl: 0 };
    strategyMap[key].trades++;
    if ((t.pnl ?? 0) > 0) strategyMap[key].wins++;
    strategyMap[key].pnl += t.pnl ?? 0;
  }
  const strategyData = Object.entries(strategyMap).map(([name, s]) => ({
    name,
    trades: s.trades,
    winRate: s.trades > 0 ? Math.round((s.wins / s.trades) * 100) : 0,
    pnl: Math.round(s.pnl * 100) / 100,
  }));

  // Symbol breakdown for pie chart
  const symbolMap: Record<string, number> = {};
  for (const t of trades) {
    symbolMap[t.symbol] = (symbolMap[t.symbol] ?? 0) + 1;
  }
  const symbolData = Object.entries(symbolMap).map(([name, value]) => ({ name, value }));

  // Monthly P&L bar chart
  const monthMap: Record<string, number> = {};
  for (const t of trades) {
    const month = new Date(t.openedAt).toLocaleDateString(undefined, { month: "short", year: "2-digit" });
    monthMap[month] = (monthMap[month] ?? 0) + (t.pnl ?? 0);
  }
  const monthlyData = Object.entries(monthMap).map(([month, pnl]) => ({ month, pnl: Math.round(pnl * 100) / 100 }));

  // Cumulative P&L
  let runningPnl = 0;
  const pnlCurve = trades
    .slice()
    .reverse()
    .map((t) => {
      runningPnl += t.pnl ?? 0;
      return {
        date: new Date(t.openedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        pnl: Math.round(runningPnl * 100) / 100,
      };
    });

  const SYMBOL_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#6366f1", "#ec4899", "#14b8a6"];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-2xl font-bold uppercase tracking-tight">Portfolio Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">Performance across all closed trades</p>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Equity", value: formatCurrency(summary?.equity ?? 0), icon: <BarChart2 className="w-4 h-4" /> },
          { label: "Balance", value: formatCurrency(summary?.balance ?? 0), icon: <TrendingUp className="w-4 h-4" /> },
          { label: "Max Drawdown", value: formatPercentage(summary?.drawdown ?? 0), icon: <TrendingDown className="w-4 h-4" />, danger: true },
          { label: "Peak Balance", value: formatCurrency(summary?.peakBalance ?? 0), icon: <Target className="w-4 h-4" /> },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">{s.label}</p>
              <span className={cn("text-muted-foreground", s.danger && "text-destructive")}>{s.icon}</span>
            </div>
            <p className={cn("text-2xl font-bold", s.danger && "text-destructive")}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Equity Curve */}
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Equity Curve (30D)</h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v.toLocaleString()}`} domain={["auto", "auto"]} />
              <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))", fontSize: 12 }} />
              <Area type="monotone" dataKey="equity" stroke="hsl(var(--primary))" fill="url(#equityGrad)" strokeWidth={2} name="Equity" />
              <Area type="monotone" dataKey="balance" stroke="hsl(var(--muted-foreground))" fill="none" strokeDasharray="4 4" strokeWidth={1.5} name="Balance" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cumulative P&L */}
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Cumulative P&L</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pnlCurve} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", fontSize: 12 }} />
                <Area type="monotone" dataKey="pnl" stroke="#10b981" fill="url(#pnlGrad)" strokeWidth={2} name="P&L" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly P&L */}
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Monthly P&L</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", fontSize: 12 }} />
                <Bar dataKey="pnl" name="P&L" radius={[3, 3, 0, 0]}>
                  {monthlyData.map((entry, i) => (
                    <Cell key={i} fill={entry.pnl >= 0 ? "#10b981" : "#ef4444"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Strategy Performance Table */}
        <div className="lg:col-span-2 rounded-lg border border-border bg-card">
          <div className="p-5 border-b border-border">
            <h2 className="text-sm font-semibold uppercase tracking-wider">Strategy Performance</h2>
          </div>
          {strategyData.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">No closed trades yet</div>
          ) : (
            <div className="divide-y divide-border">
              <div className="px-5 py-2 grid grid-cols-4 text-xs text-muted-foreground uppercase tracking-wider">
                <span>Strategy</span>
                <span className="text-right">Trades</span>
                <span className="text-right">Win Rate</span>
                <span className="text-right">Net P&L</span>
              </div>
              {strategyData.map((s) => (
                <div key={s.name} className="px-5 py-3 grid grid-cols-4 items-center hover:bg-accent/20 transition-colors">
                  <span className="text-sm font-medium">{s.name}</span>
                  <span className="text-sm text-right text-muted-foreground">{s.trades}</span>
                  <div className="flex items-center justify-end gap-2">
                    <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${s.winRate}%` }} />
                    </div>
                    <span className={cn("text-sm font-semibold tabular-nums", s.winRate >= 50 ? "text-emerald-400" : "text-destructive")}>
                      {s.winRate}%
                    </span>
                  </div>
                  <span className={cn("text-sm font-semibold text-right tabular-nums", s.pnl >= 0 ? "text-emerald-400" : "text-destructive")}>
                    {s.pnl >= 0 ? "+" : ""}${s.pnl.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Symbol Distribution */}
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider mb-4">Symbol Distribution</h2>
          {symbolData.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground text-sm">No data</div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={symbolData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value" paddingAngle={3}>
                    {symbolData.map((_, i) => (
                      <Cell key={i} fill={SYMBOL_COLORS[i % SYMBOL_COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend formatter={(v) => <span className="text-xs text-muted-foreground">{v}</span>} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* P&L Summary */}
          <div className="mt-4 space-y-2 border-t border-border pt-4">
            {[
              { label: "Total P&L", value: `${(summary?.totalPnl ?? 0) >= 0 ? "+" : ""}$${(summary?.totalPnl ?? 0).toFixed(2)}`, positive: (summary?.totalPnl ?? 0) >= 0 },
              { label: "Daily P&L", value: `${(summary?.dailyPnl ?? 0) >= 0 ? "+" : ""}$${(summary?.dailyPnl ?? 0).toFixed(2)}`, positive: (summary?.dailyPnl ?? 0) >= 0 },
              { label: "Win Rate", value: `${summary?.winRate ?? 0}%`, positive: (summary?.winRate ?? 0) >= 50 },
            ].map((s) => (
              <div key={s.label} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{s.label}</span>
                <span className={cn("font-semibold", s.positive ? "text-emerald-400" : "text-destructive")}>{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
