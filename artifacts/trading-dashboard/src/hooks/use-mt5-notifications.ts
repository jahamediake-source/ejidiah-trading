import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMt5Activity, getGetDashboardStatsQueryKey, getListSignalsQueryKey, getListTradesQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

const EVENT_LABELS: Record<string, string> = {
  signal:         "New Signal from MT5",
  trade_open:     "Trade Opened via MT5",
  trade_close:    "Trade Closed via MT5",
  account_update: "Account Updated",
  ping:           "MT5 EA Connected",
};

const EVENT_DESCRIPTIONS: Record<string, (e: { symbol?: string | null; direction?: string | null; pnl?: number | null; balance?: number | null }) => string> = {
  signal:         (e) => `${e.direction} ${e.symbol ?? ""} — new active signal`,
  trade_open:     (e) => `${e.direction} ${e.symbol ?? ""} position opened`,
  trade_close:    (e) => `${e.symbol ?? ""} closed ${e.pnl != null ? (e.pnl >= 0 ? `+$${e.pnl.toFixed(2)}` : `-$${Math.abs(e.pnl).toFixed(2)}`) : ""}`,
  account_update: (e) => `Balance: $${e.balance?.toFixed(2) ?? "—"}`,
  ping:           () => "EA is online and reporting",
};

export function useMt5Notifications() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const lastSeenId = useRef<number | null>(null);
  const initialized = useRef(false);

  const { data: activity } = useGetMt5Activity(
    { limit: 5 },
    { query: { refetchInterval: 8000 } }
  );

  useEffect(() => {
    if (!activity || activity.length === 0) return;

    const latest = activity[0];

    // On first load, just record the current latest ID — don't notify for historical events
    if (!initialized.current) {
      lastSeenId.current = latest.id;
      initialized.current = true;
      return;
    }

    // Find new events since we last checked
    const newEvents = activity.filter(
      (e) => lastSeenId.current === null || e.id > lastSeenId.current
    );

    if (newEvents.length === 0) return;

    lastSeenId.current = latest.id;

    // Notify for each new event (most important first, cap at 3)
    for (const event of newEvents.slice(0, 3)) {
      const eventType = event.eventType as string;
      const title = EVENT_LABELS[eventType] ?? `MT5: ${eventType}`;
      const descFn = EVENT_DESCRIPTIONS[eventType];
      const description = descFn ? descFn({
        symbol: event.symbol,
        direction: event.direction,
        pnl: event.pnl,
        balance: event.balance,
      }) : "";

      // Skip ping toasts after initial connection to avoid spam
      if (eventType === "ping") continue;

      toast({
        title,
        description,
        duration: 5000,
      });
    }

    // Invalidate related queries so data refreshes immediately
    const types = new Set(newEvents.map((e) => e.eventType));
    if (types.has("signal"))         queryClient.invalidateQueries({ queryKey: getListSignalsQueryKey() });
    if (types.has("trade_open") || types.has("trade_close")) {
      queryClient.invalidateQueries({ queryKey: getListTradesQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
    }
    if (types.has("account_update")) {
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
    }
  }, [activity, toast, queryClient]);
}
