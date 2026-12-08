"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
const tabs = [{ label: "Overview", path: "" }, { label: "Form Builder", path: "/form-builder" }, { label: "Registrants", path: "/registrants" }, { label: "Analytics", path: "/analytics" }, { label: "Waiver", path: "/waiver" }, { label: "Settings", path: "/settings" }];
export function EventTabs({ eventId }: { eventId: string }) {
  const pathname = usePathname(); const base = `/admin/events/${eventId}`;
  return <nav className="event-tabs">{tabs.map((tab) => { const href = `${base}${tab.path}`; const active = tab.path ? pathname.startsWith(href) : pathname === base; return <Link key={tab.label} className={active ? "active" : ""} href={href}>{tab.label}</Link>; })}</nav>;
}
