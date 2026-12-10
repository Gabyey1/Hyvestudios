"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, ChevronDown, LogOut, QrCode, Users } from "lucide-react";

const nav = [
  { label: "Registrants", href: "/admin/registrants", icon: Users },
  { label: "Check-in", href: "/admin/check-in", icon: QrCode },
  { label: "Events", href: "/admin/events", icon: CalendarDays },
];

export function AdminShell({ email, children }: { email: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  async function signOut() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/admin/registrants" className="brand"><span className="brand-mark">H</span><span>HYVE<span className="brand-light">STUDIOS</span><small>EVENT OPERATIONS</small></span></Link>
        <p className="nav-label">WORKSPACE</p>
        <nav className="side-nav">{nav.map(({ label, href, icon: Icon }) => <Link key={href} href={href} className={pathname.startsWith(href) ? "active" : ""}><Icon size={18}/>{label}<ChevronDown size={14} className="nav-arrow"/></Link>)}</nav>
        <div className="sidebar-bottom"><div className="admin-card"><div className="avatar">{email.slice(0,1).toUpperCase()}</div><div className="admin-copy"><strong>Administrator</strong><span title={email}>{email}</span></div><button className="icon-action" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16}/></button></div></div>
      </aside>
      <div className="main-area"><header className="topbar"><div><span className="top-label">Hyvestudios</span><span className="crumb-divider">/</span><span className="top-current">{pathname.startsWith("/admin/check-in") ? "Check-in" : pathname.includes("events") ? "Events" : "Registrants"}</span></div><span className="secure-pill"><span/>ADMIN WORKSPACE</span></header><main className="page-content">{children}</main></div>
    </div>
  );
}
