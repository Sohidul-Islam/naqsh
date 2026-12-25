"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingBag,
  Users,
  Image as ImageIcon,
  Boxes,
  Truck,
  TrendingUp,
  Tag,
  ListChecks,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/banners", label: "Banners", icon: ImageIcon },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/lots", label: "Purchase Lots", icon: Truck },
  { href: "/admin/finance", label: "Profit & Loss", icon: TrendingUp },
  { href: "/admin/coupons", label: "Coupons", icon: Tag },
  { href: "/admin/order-statuses", label: "Order Statuses", icon: ListChecks },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  children,
  adminName,
  adminEmail,
}: {
  children: React.ReactNode;
  adminName: string;
  adminEmail: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="adm-root">
      <div
        className={`adm-backdrop ${sidebarOpen ? "open" : ""}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`adm-side ${sidebarOpen ? "open" : ""}`}>
        <div className="adm-brand">
          <Link href="/admin">NAQSH</Link>
          <button
            type="button"
            className="adm-btn sm adm-menu-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="adm-nav" aria-label="Admin Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`adm-link ${active ? "active" : ""}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div style={{ borderTop: "1px solid rgba(240,233,216,.1)", paddingTop: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 500 }}>{adminName}</div>
          <div style={{ fontSize: 12, color: "rgba(240,233,216,.55)", marginBottom: 12 }}>
            {adminEmail}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Link href="/" className="adm-btn sm" style={{ flex: 1 }}>
              <ExternalLink size={14} /> Store
            </Link>
            <button type="button" className="adm-btn sm danger" onClick={handleLogout}>
              <LogOut size={14} /> Out
            </button>
          </div>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-top">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className="adm-btn sm adm-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={16} />
            </button>
            <span style={{ fontSize: 13, letterSpacing: ".12em", textTransform: "uppercase", color: "rgba(240,233,216,.65)" }}>
              Admin Panel
            </span>
          </div>
          <Link href="/" className="adm-btn sm">
            <ExternalLink size={13} /> View Website
          </Link>
        </header>

        <div className="adm-content">{children}</div>
      </div>
    </div>
  );
}
