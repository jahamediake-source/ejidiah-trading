import { useGetPortfolioSummary, useGetPortfolioSnapshots } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPercentage } from "@/lib/utils";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';

export default function Portfolio() {
  const { data: summary, isLoading: summaryLoading } = useGetPortfolioSummary();
  const { data: snapshots, isLoading: snapshotsLoading } = useGetPortfolioSnapshots({ days: 30 });

  if (summaryLoading || snapshotsLoading) {
    return <div className="text-muted-foreground text-sm uppercase tracking-widest animate-pulse">Loading Analytics...</div>;
  }

  const chartData = snapshots?.map(s => ({
    date: new Date(s.recordedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    equity: s.equity,
    balance: s.balance,
  })).reverse() || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold uppercase tracking-tight">Portfolio Analytics</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Equity" value={formatCurrency(summary?.equity || 0)} />
        <StatCard title="Balance" value={formatCurrency(summary?.balance || 0)} />
        <StatCard title="Max Drawdown" value={formatPercentage(summary?.drawdown || 0)} valueClass="text-red-500" />
        <StatCard title="Peak Balance" value={formatCurrency(summary?.peakBalance || 0)} />
      </div>

      <Card className="border-border bg-card shadow-sm h-[400px]">
        <CardHeader>
          <CardTitle className="text-sm font-medium uppercase text-muted-foreground">Equity Curve (30D)</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis 
                dataKey="date" 
                stroke="hsl(var(--muted-foreground))" 
                fontSize={12} 
                tickLine={false} 
                axisLine={false} 
              />
              <YAxis 
                stroke="hsl(var(--muted-foreground))" 
                fontSize={12} 
                tickLine={false} 
                axisLine={false} 
                tickFormatter={(value) => `$${value}`}
                domain={['auto', 'auto']}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                itemStyle={{ color: 'hsl(var(--foreground))' }}
              />
              <Area type="monotone" dataKey="equity" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorEquity)" strokeWidth={2} />
              <Line type="monotone" dataKey="balance" stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" dot={false} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ title, value, valueClass }: { title: string, value: string | number, valueClass?: string }) {
  return (
    <Card className="border-border bg-card shadow-sm">
      <CardContent className="p-6">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider pb-2">{title}</p>
        <h2 className={`text-2xl font-bold tracking-tight ${valueClass || ''}`}>{value}</h2>
      </CardContent>
    </Card>
  );
}
