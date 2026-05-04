import { useState } from "react";
import { useListTrades, useUpdateTrade, useDeleteTrade, getListTradesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { ArrowDownRight, ArrowUpRight, XCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export default function Trades() {
  const [statusFilter, setStatusFilter] = useState<"all"|"open"|"closed">("all");
  const { data: tradeData, isLoading } = useListTrades({ status: statusFilter === "all" ? undefined : statusFilter, limit: 100 });
  const queryClient = useQueryClient();
  const updateTrade = useUpdateTrade();
  
  const handleCloseTrade = (id: number) => {
    updateTrade.mutate({
      id,
      data: {
        status: "closed",
        closedAt: new Date().toISOString()
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTradesQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold uppercase tracking-tight">Trade Journal</h1>
        <div className="flex items-center gap-4">
          <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
            <SelectTrigger className="w-[180px] bg-card border-border">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Trades</SelectItem>
              <SelectItem value="open">Open Trades</SelectItem>
              <SelectItem value="closed">Closed Trades</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="border-border bg-card">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground uppercase tracking-widest animate-pulse">Loading Journal...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-accent/50 border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-6 py-4 font-medium">Symbol/Date</th>
                    <th className="px-6 py-4 font-medium">Direction</th>
                    <th className="px-6 py-4 font-medium">Strategy</th>
                    <th className="px-6 py-4 font-medium text-right">Entry / Exit</th>
                    <th className="px-6 py-4 font-medium text-right">P&L</th>
                    <th className="px-6 py-4 font-medium text-right">Status</th>
                    <th className="px-6 py-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {!tradeData?.trades?.length && (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">
                        No trades found.
                      </td>
                    </tr>
                  )}
                  {tradeData?.trades.map((trade) => (
                    <tr key={trade.id} className="hover:bg-accent/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-bold">{trade.symbol}</div>
                        <div className="text-xs text-muted-foreground">{formatDate(trade.openedAt)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant="outline" className={
                          trade.direction === 'BUY' 
                            ? "bg-green-500/10 text-green-500 border-green-500/20" 
                            : "bg-red-500/10 text-red-500 border-red-500/20"
                        }>
                          {trade.direction}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">
                        {trade.strategy}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        <div>{formatNumber(trade.entryPrice, 5)}</div>
                        {trade.exitPrice && (
                          <div className="text-muted-foreground text-xs mt-1">{formatNumber(trade.exitPrice, 5)}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        {trade.pnl !== null && trade.pnl !== undefined ? (
                          <span className={trade.pnl >= 0 ? "text-green-500" : "text-red-500"}>
                            {formatCurrency(trade.pnl)}
                          </span>
                        ) : "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <Badge variant="outline" className={
                          trade.status === 'open' 
                            ? "bg-primary/10 text-primary border-primary/20" 
                            : "text-muted-foreground bg-accent"
                        }>
                          {trade.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        {trade.status === 'open' && (
                          <Button variant="ghost" size="sm" onClick={() => handleCloseTrade(trade.id)} className="text-xs h-8 hover:text-destructive hover:bg-destructive/10">
                            <XCircle className="w-3 h-3 mr-2" />
                            CLOSE
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
