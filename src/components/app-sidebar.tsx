import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard, LineChart, Shield, Home, Car, Landmark,
  Receipt, Target, Users, FolderLock, FileBarChart, Bell, Settings,
  Wallet2, LogOut, PiggyBank, UserCheck,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const wealth = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/investments", label: "Investments", icon: LineChart },
  { to: "/insurance", label: "Insurance", icon: Shield },
  { to: "/properties", label: "Properties", icon: Home },
  { to: "/vehicles", label: "Vehicles", icon: Car },
  { to: "/loans", label: "Loans", icon: Landmark },
  { to: "/accounts", label: "Bank Accounts", icon: PiggyBank },
  { to: "/expenses", label: "Expenses", icon: Receipt },
  { to: "/goals", label: "Goals", icon: Target },
];

const manage = [
  { to: "/family", label: "Family", icon: Users },
  { to: "/contacts", label: "Pro Contacts", icon: UserCheck },
  { to: "/documents", label: "Documents", icon: FolderLock },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  const navigate = useNavigate();

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-1">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Wallet2 className="h-5 w-5" />
          </span>
          {!collapsed && (
            <div className="font-display text-sm font-semibold leading-tight">
              WealthTracker
              <div className="text-emerald text-xs">360</div>
            </div>
          )}
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Wealth</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {wealth.map((i) => (
                <SidebarMenuItem key={i.to}>
                  <SidebarMenuButton asChild isActive={path === i.to}>
                    <Link to={i.to}>
                      <i.icon className="h-4 w-4" />
                      <span>{i.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Manage</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {manage.map((i) => (
                <SidebarMenuItem key={i.to}>
                  <SidebarMenuButton asChild isActive={path === i.to}>
                    <Link to={i.to}>
                      <i.icon className="h-4 w-4" />
                      <span>{i.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <Button variant="ghost" size="sm" onClick={signOut} className="justify-start">
          <LogOut className="h-4 w-4" />
          {!collapsed && <span className="ml-2">Sign out</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
