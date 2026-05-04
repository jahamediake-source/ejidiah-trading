import { useState } from "react";
import { useListSignals, useCreateTrade, getListSignalsQueryKey, getListTradesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowDownRight, ArrowUpRight, Crosshair, PlusCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Signals() {
  const [statusFilter, setStatusFilter] = useState<"active"|"expired"|"triggered"|"all">("active");
  const { data: signals, isLoading } = useListSignals({ status: statusFilter === "all" ? undefined : statusFilter, limit: 50 });
  const queryClient = useQueryClient();
  const createTrade = useCreateTrade();
  const { toast } = useToast();

  const handleLogTrade = (signal: NonNullable<typeof signals>[number]) => {
    createTrade.mutate({
      data: {
        symbol: signal.symbol,
        direction: signal.direction as "BUY" | "SELL",
        strategy: signal.strategy,
        entryPrice: signal.entryPrice,
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
        lotSize: 0.10,
        confidence: signal.confidence,
        regime: signal.regime,
        notes: `Logged from Signal #${signal.id}`,
      }
    }, {
      onSuccess: () => {
        toast({ title: "Trade Logged", description: `Successfully logged trade for ${signal.symbol}` });
        queryClient.invalidateQueries({ queryKey: getListTradesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListSignalsQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Failed to log trade", description: err.message || "An error occurred", variant: "destructive" });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold uppercase tracking-tight">AI Signals</h1>
        <div className="flex items-center gap-4">
          <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
            <SelectTrigger className="w-[160px] bg-card border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="triggered">Triggered</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary">
            <Crosshair className="w-3 h-3 mr-2" />
            {signals?.length ?? 0} SIGNALS
          </Badge>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-muted-foreground uppercase tracking-widest animate-pulse">Scanning Data Streams...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {!signals?.length && (
            <div className="col-span-full p-12 text-center border border-dashed border-border rounded-lg text-muted-foreground">
              No signals found.
            </div>
          )}
          {signals?.map((signal) => (
            <Card key={signal.id} className={`border-border bg-card shadow-sm transition-all hover:border-primary/50 relative overflow-hidden ${signal.status !== 'active' ? 'opacity-60' : ''}`}>
              {signal.status === 'active' && (
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-transparent" />
              )}
              <CardHeader className="pb-3 border-b border-border/50 bg-accent/20 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl font-bold">{signal.symbol}</CardTitle>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                    <span>{signal.strategy}</span>
                    <span className="w-1 h-1 rounded-full bg-border" />
                    <span>{formatDate(signal.createdAt)}</span>
                  </div>
                </div>
                <div className={`p-3 rounded-full ${signal.direction === 'BUY' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                  {signal.direction === 'BUY' ? <ArrowUpRight className="w-6 h-6" /> : <ArrowDownRight className="w-6 h-6" />}
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Entry</div>
                    <div className="font-mono font-medium">{formatNumber(signal.entryPrice, 5)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Confidence</div>
                    <div className="font-medium text-primary">{signal.confidence}%</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Stop Loss</div>
                    <div className="font-mono font-medium text-red-500">{formatNumber(signal.stopLoss, 5)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Take Profit</div>
                    <div className="font-mono font-medium text-green-500">{formatNumber(signal.takeProfit, 5)}</div>
                  </div>
                </div>

                <div className="pt-4 border-t border-border flex items-center justify-between">
                  <Badge variant="outline" className="text-xs font-mono">
                    R:R 1:{formatNumber(signal.riskReward, 1)}
                  </Badge>
                  {signal.status === 'active' ? (
                    <Button size="sm" onClick={() => handleLogTrade(signal)} disabled={createTrade.isPending} className="h-8">
                      <PlusCircle className="w-3 h-3 mr-2" />
                      Log Trade
                    </Button>
                  ) : (
                    <span className="text-xs uppercase text-muted-foreground">{signal.status}</span>
                  )}
                </div>

                {signal.notes && (
                  <div className="text-xs text-muted-foreground border-t border-border pt-3 leading-relaxed">{signal.notes}</div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
