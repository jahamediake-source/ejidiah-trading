import { useState } from "react";
import { useGetCurrentMarketRegime, useRecordMarketRegime, getGetCurrentMarketRegimeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Activity, BarChart2, TrendingUp, Zap } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

const REGIME_ICONS: Record<string, any> = {
  TRENDING: TrendingUp,
  RANGING: BarChart2,
  VOLATILE: Zap,
  LOW_VOLATILITY: Activity,
};

const REGIME_COLORS: Record<string, string> = {
  TRENDING: "text-green-500",
  RANGING: "text-blue-500",
  VOLATILE: "text-orange-500",
  LOW_VOLATILITY: "text-muted-foreground",
};

export default function Market() {
  const { data: currentRegime, isLoading } = useGetCurrentMarketRegime();
  const recordRegime = useRecordMarketRegime();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [form, setForm] = useState({
    regime: "TRENDING",
    confidence: "75",
    symbol: "XAUUSD",
    timeframe: "M15",
    adx: "28",
    atr: "1.85"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordRegime.mutate({
      data: {
        regime: form.regime as "TRENDING" | "RANGING" | "VOLATILE" | "LOW_VOLATILITY",
        confidence: parseInt(form.confidence, 10),
        symbol: form.symbol,
        timeframe: form.timeframe,
        adx: form.adx ? parseFloat(form.adx) : undefined,
        atr: form.atr ? parseFloat(form.atr) : undefined,
      }
    }, {
      onSuccess: () => {
        toast({ title: "Regime Updated", description: "Market regime manually overridden." });
        queryClient.invalidateQueries({ queryKey: getGetCurrentMarketRegimeQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold uppercase tracking-tight">Market Regime</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-border bg-card shadow-sm overflow-hidden relative">
          <div className="absolute top-0 left-0 w-2 h-full bg-primary" />
          <CardHeader className="pl-8 pb-2">
            <CardTitle className="text-sm font-medium uppercase text-muted-foreground">Current Detected Environment</CardTitle>
          </CardHeader>
          <CardContent className="pl-8 pt-4">
            {isLoading ? (
              <div className="animate-pulse text-muted-foreground">Detecting...</div>
            ) : currentRegime ? (
              <div className="space-y-8">
                <div className="flex items-center gap-6">
                  {(() => {
                    const Icon = REGIME_ICONS[currentRegime.regime] || Activity;
                    const color = REGIME_COLORS[currentRegime.regime] || "";
                    return (
                      <div className={`p-4 rounded-full bg-accent ${color}`}>
                        <Icon className="w-12 h-12" />
                      </div>
                    );
                  })()}
                  <div>
                    <h2 className="text-4xl font-black tracking-tighter uppercase">{currentRegime.regime.replace('_', ' ')}</h2>
                    <div className="text-muted-foreground mt-1 flex items-center gap-3">
                      <span>{currentRegime.confidence}% Confidence</span>
                      <span className="w-1 h-1 rounded-full bg-border" />
                      <span>{currentRegime.symbol}</span>
                      <span className="w-1 h-1 rounded-full bg-border" />
                      <span>{currentRegime.timeframe}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-border">
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">ADX</div>
                    <div className="font-mono text-xl">{currentRegime.adx !== null ? formatNumber(currentRegime.adx, 2) : 'N/A'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">ATR</div>
                    <div className="font-mono text-xl">{currentRegime.atr !== null ? formatNumber(currentRegime.atr, 5) : 'N/A'}</div>
                  </div>
                  <div className="md:col-span-2">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Detected At</div>
                    <div className="text-sm pt-1">{formatDate(currentRegime.detectedAt)}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground">No regime data available.</div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold uppercase tracking-tight">Manual Override</CardTitle>
            <CardDescription>Force AI engine to adapt to a specific regime.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Regime Type</Label>
                <Select value={form.regime} onValueChange={(v) => setForm({ ...form, regime: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TRENDING">Trending</SelectItem>
                    <SelectItem value="RANGING">Ranging</SelectItem>
                    <SelectItem value="VOLATILE">Volatile</SelectItem>
                    <SelectItem value="LOW_VOLATILITY">Low Volatility</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Symbol</Label>
                  <Input value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Timeframe</Label>
                  <Select value={form.timeframe} onValueChange={(v) => setForm({ ...form, timeframe: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M15">M15</SelectItem>
                      <SelectItem value="H1">H1</SelectItem>
                      <SelectItem value="H4">H4</SelectItem>
                      <SelectItem value="D1">D1</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>ADX (optional)</Label>
                  <Input type="number" step="0.1" value={form.adx} onChange={(e) => setForm({ ...form, adx: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>ATR (optional)</Label>
                  <Input type="number" step="0.0001" value={form.atr} onChange={(e) => setForm({ ...form, atr: e.target.value })} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Confidence (0–100)</Label>
                <Input type="number" step="1" min="0" max="100" value={form.confidence} onChange={(e) => setForm({ ...form, confidence: e.target.value })} />
              </div>

              <Button type="submit" className="w-full mt-4" disabled={recordRegime.isPending}>
                {recordRegime.isPending ? "Updating..." : "Force Regime Update"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
