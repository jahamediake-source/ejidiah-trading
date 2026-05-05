import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Activity, BarChart2, Briefcase, LayoutDashboard, Radio, MonitorDot, Calculator } from "lucide-react";
import { useHealthCheck } from "@workspace/api-client-react";
import { useMt5Notifications } from "@/hooks/use-mt5-notifications";

const navigation = [
  { name: "Dashboard",     href: "/",           icon: LayoutDashboard },
  { name: "Trades",        href: "/trades",      icon: Briefcase },
  { name: "Signals",       href: "/signals",     icon: Radio },
  { name: "Portfolio",     href: "/portfolio",   icon: BarChart2 },
  { name: "Market Regime", href: "/market",      icon: Activity },
  { name: "MT5 Bridge",    href: "/mt5",         icon: MonitorDot },
  { name: "Calculator",    href: "/calculator",  icon: Calculator },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: health } = useHealthCheck();
  useMt5Notifications();

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden font-mono selection:bg-primary/30">
      {/* Sidebar */}
      <div className="w-64 border-r border-border bg-card flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
              <Activity className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-bold tracking-tight uppercase">EJIDIAH.AI</span>
          </div>
        </div>
        
        <div className="flex-1 py-6 px-3 space-y-1">
          <div className="px-3 text-xs font-semibold text-muted-foreground mb-4 uppercase tracking-wider">
            Command Center
          </div>
          {navigation.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.name} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer",
                    isActive 
                      ? "bg-primary/10 text-primary" 
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <item.icon className="w-4 h-4" />
                  {item.name}
                </div>
              </Link>
            );
          })}
        </div>

        <div className="p-6 border-t border-border">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className={cn("w-2 h-2 rounded-full", health ? "bg-green-500" : "bg-destructive animate-pulse")} />
            {health ? "Engine Online" : "Connecting..."}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
