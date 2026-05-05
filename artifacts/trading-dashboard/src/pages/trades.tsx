import { useState } from "react";
import { useListTrades, useUpdateTrade, useDeleteTrade, getListTradesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency, formatNumber, formatDate, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowUpRight, ArrowDownRight, XCircle, Download, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

function exportCsv(trades: ReturnType<typeof useListTrades>["data"]["trades"]) {
  if (!trades?.length) return;
  const header = ["ID","Symbol","Direction","Strategy","Entry","Exit","SL","TP","Lots","P&L","Pips","Status","Confidence","Regime","Opened","Closed","Notes"];
  const rows = trades.map((t) => [
    t.id,
    t.symbol,
    t.direction,
    t.strategy,
    t.entryPrice,
    t.exitPrice ?? "",
    t.stopLoss,
    t.takeProfit,
    t.lotSize,
    t.pnl ?? "",
    t.pnlPips ?? "",
    t.status,
    t.confidence,
    t.regime ?? "",
    new Date(t.openedAt).toISOString(),
    t.closedAt ? new Date(t.closedAt).toISOString() : "",
    (t.notes ?? "").replace(/,/g, ";"),
  ]);
  const csv = [header, ...rows].map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ejidiah-trades-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Trades() {
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">("all");
  const [search, setSearch] = useState("");
  const { data: tradeData, isLoading } = useListTrades({ status: statusFilter === "all" ? undefined : statusFilter, limit: 200 });
  const queryClient = useQueryClient();
  const updateTrade = useUpdateTrade();

  const handleCloseTrade = (id: number) => {
    updateTrade.mutate(
      { id, data: { status: "closed", closedAt: new Date().toISOString() } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListTradesQueryKey() }) }
    );
  };

  const allTrades = tradeData?.trades ?? [];
  const filtered = search.trim()
    ? allTrades.filter(
        (t) =>
          t.symbol.toLowerCase().includes(search.toLowerCase()) ||
          t.strategy.toLowerCase().includes(search.toLowerCase()) ||
          (t.regime ?? "").toLowerCase().includes(search.toLowerCase())
      )
    : allTrades;

  const totalPnl = filtered.filter((t) => t.status === "closed").reduce((s, t) => s + (t.pnl ?? 0), 0);

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold uppercase tracking-tight">Trade Journal</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {filtered.length} trade{filtered.length !== 1 ? "s" : ""}
            {" · "}
            <span className={cn("font-semibold", totalPnl >= 0 ? "text-emerald-400" : "text-destructive")}>
              {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)} net P&L
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Symbol, strategy…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 w-44 h-9 bg-card border-border text-sm"
            />
          </div>
          {/* Status filter */}
          <Select value={statusFilter} onValueChange={(v: "all" | "open" | "closed") => setStatusFilter(v)}>
            <SelectTrigger className="w-36 h-9 bg-card border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Trades</SelectItem>
              <SelectItem value="open">Open Only</SelectItem>
              <SelectItem value="closed">Closed Only</SelectItem>
            </SelectContent>
          </Select>
          {/* Export */}
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-2"
            onClick={() => exportCsv(filtered)}
            disabled={filtered.length === 0}
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-muted-foreground uppercase tracking-widest animate-pulse text-sm">
            Loading Journal…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground text-sm">
            No trades found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-accent/50 border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Symbol / Date</th>
                  <th className="px-5 py-3.5 font-medium">Dir</th>
                  <th className="px-5 py-3.5 font-medium">Strategy</th>
                  <th className="px-5 py-3.5 font-medium text-right">Entry → Exit</th>
                  <th className="px-5 py-3.5 font-medium text-right">SL / TP</th>
                  <th className="px-5 py-3.5 font-medium text-right">P&L</th>
                  <th className="px-5 py-3.5 font-medium text-right">Pips</th>
                  <th className="px-5 py-3.5 font-medium text-center">Status</th>
                  <th className="px-5 py-3.5 font-medium text-center">Conf</th>
                  <th className="px-5 py-3.5 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((trade) => {
                  const isBuy = trade.direction === "BUY";
                  const isOpen = trade.status === "open";
                  const pnlPos = (trade.pnl ?? 0) >= 0;
                  return (
                    <tr key={trade.id} className="hover:bg-accent/20 transition-colors">
                      {/* Symbol + Date */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="font-bold tracking-wide">{trade.symbol}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{formatDate(trade.openedAt)}</div>
                        {trade.regime && (
                          <div className="text-xs text-muted-foreground/60 mt-0.5">{trade.regime}</div>
                        )}
                      </td>
                      {/* Direction */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs font-bold gap-1",
                            isBuy
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : "bg-red-500/10 text-red-400 border-red-500/30"
                          )}
                        >
                          {isBuy ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {trade.direction}
                        </Badge>
                      </td>
                      {/* Strategy */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground text-xs">
                        {trade.strategy}
                      </td>
                      {/* Entry → Exit */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right font-mono">
                        <div className="text-sm">{formatNumber(trade.entryPrice, 5)}</div>
                        {trade.exitPrice != null && (
                          <div className="text-xs text-muted-foreground mt-0.5">
                            → {formatNumber(trade.exitPrice, 5)}
                          </div>
                        )}
                      </td>
                      {/* SL / TP */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right font-mono text-xs">
                        <div className="text-red-400">{formatNumber(trade.stopLoss, 5)}</div>
                        <div className="text-emerald-400 mt-0.5">{formatNumber(trade.takeProfit, 5)}</div>
                      </td>
                      {/* P&L */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right font-mono font-semibold">
                        {trade.pnl != null ? (
                          <span className={pnlPos ? "text-emerald-400" : "text-destructive"}>
                            {pnlPos ? "+" : ""}{formatCurrency(trade.pnl)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      {/* Pips */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right font-mono text-xs">
                        {trade.pnlPips != null ? (
                          <span className={(trade.pnlPips) >= 0 ? "text-emerald-400" : "text-destructive"}>
                            {(trade.pnlPips) >= 0 ? "+" : ""}{trade.pnlPips}
                          </span>
                        ) : "—"}
                      </td>
                      {/* Status */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs",
                            isOpen
                              ? "bg-primary/10 text-primary border-primary/30"
                              : "text-muted-foreground bg-muted border-muted-foreground/20"
                          )}
                        >
                          {trade.status.toUpperCase()}
                        </Badge>
                      </td>
                      {/* Confidence */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-center">
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            trade.confidence >= 75 ? "text-emerald-400" :
                            trade.confidence >= 60 ? "text-amber-400" :
                            "text-muted-foreground"
                          )}
                        >
                          {trade.confidence}%
                        </span>
                      </td>
                      {/* Actions */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {isOpen && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCloseTrade(trade.id)}
                            className="h-7 px-2 text-xs hover:text-destructive hover:bg-destructive/10 gap-1"
                          >
                            <XCircle className="w-3 h-3" /> Close
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
