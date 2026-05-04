import { useGetDashboardStats, useGetCurrentMarketRegime, useListSignals } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPercentage, formatNumber } from "@/lib/utils";
import { Activity, ArrowDownRight, ArrowUpRight, Crosshair, DollarSign, Percent, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: regime } = useGetCurrentMarketRegime();
  const { data: signals } = useListSignals({ status: "active", limit: 5 });

  if (statsLoading) {
    return <div className="text-muted-foreground text-sm uppercase tracking-widest animate-pulse">Initializing Dashboard Data...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold uppercase tracking-tight">Main Dashboard</h1>
        {regime && (
          <Badge variant="outline" className="text-primary border-primary bg-primary/10 px-3 py-1">
            <Activity className="w-3 h-3 mr-2" />
            REGIME: {regime.regime} ({regime.confidence}%)
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Balance" value={formatCurrency(stats?.balance || 0)} icon={DollarSign} />
        <StatCard title="Today's PNL" value={formatCurrency(stats?.dailyPnl || 0)} icon={Target} trend={stats?.dailyPnl && stats.dailyPnl > 0 ? "up" : "down"} />
        <StatCard title="Win Rate" value={formatPercentage(stats?.winRate || 0)} icon={Percent} />
        <StatCard title="Active Signals" value={stats?.activeSignals || 0} icon={Crosshair} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="text-sm font-medium uppercase text-muted-foreground">Active AI Signals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {!signals?.length && (
                <div className="text-sm text-muted-foreground py-8 text-center border border-dashed rounded border-border">No active signals</div>
              )}
              {signals?.map((signal) => (
                <div key={signal.id} className="flex items-center justify-between p-3 rounded bg-accent/50 border border-border">
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded ${signal.direction === 'BUY' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                      {signal.direction === 'BUY' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="font-bold">{signal.symbol}</div>
                      <div className="text-xs text-muted-foreground">{signal.strategy}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm">{formatNumber(signal.entryPrice, 5)}</div>
                    <div className="text-xs text-muted-foreground">RR 1:{formatNumber(signal.riskReward, 1)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground uppercase">Confidence</div>
                    <div className="font-medium text-primary text-sm">{signal.confidence}%</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="text-sm font-medium uppercase text-muted-foreground">Risk Metrics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RiskRow label="Total P&L" value={formatCurrency(stats?.totalPnl || 0)} highlight={stats?.totalPnl !== undefined && stats.totalPnl >= 0 ? "green" : "red"} />
            <RiskRow label="Drawdown" value={formatPercentage(stats?.drawdown || 0)} highlight="red" />
            <RiskRow label="Consecutive Losses" value={String(stats?.consecutiveLosses || 0)} highlight={stats?.consecutiveLosses && stats.consecutiveLosses >= 3 ? "red" : "neutral"} />
            <RiskRow label="Open Trades" value={String(stats?.openTrades || 0)} />
            <RiskRow label="Total Trades" value={String(stats?.totalTrades || 0)} />
            {stats?.avgRR !== null && stats?.avgRR !== undefined && (
              <RiskRow label="Avg RR" value={`1:${formatNumber(stats.avgRR, 2)}`} highlight="green" />
            )}
            {stats?.bestTrade !== null && stats?.bestTrade !== undefined && (
              <RiskRow label="Best Trade" value={formatCurrency(stats.bestTrade)} highlight="green" />
            )}
            {stats?.worstTrade !== null && stats?.worstTrade !== undefined && (
              <RiskRow label="Worst Trade" value={formatCurrency(stats.worstTrade)} highlight="red" />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, trend }: { title: string, value: string | number, icon: any, trend?: "up"|"down" }) {
  return (
    <Card className="border-border bg-card shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0 pb-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex items-baseline space-x-2">
          <h2 className="text-2xl font-bold tracking-tight">{value}</h2>
          {trend === "up" && <ArrowUpRight className="h-4 w-4 text-green-500" />}
          {trend === "down" && <ArrowDownRight className="h-4 w-4 text-red-500" />}
        </div>
      </CardContent>
    </Card>
  );
}

function RiskRow({ label, value, highlight }: { label: string, value: string, highlight?: "green"|"red"|"neutral" }) {
  const colorClass = highlight === "green" ? "text-green-500" : highlight === "red" ? "text-red-500" : "";
  return (
    <div className="flex items-center justify-between py-1 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
      <span className={`text-sm font-mono font-medium ${colorClass}`}>{value}</span>
    </div>
  );
}
