"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Item = { href: string; label: string; soon?: string };
type Group = { title: string; items: Item[] };

export const NAV: Group[] = [
  {
    title: "Today",
    items: [
      { href: "/", label: "Command Center" },
      { href: "/goals", label: "Goals" },
      { href: "/tasks", label: "Tasks" },
      { href: "/milestones", label: "Milestones" },
    ],
  },
  {
    title: "Life domains",
    items: [
      { href: "/life/my-life", label: "My Life" },
      { href: "/life/our-life", label: "Our Life" },
      { href: "/life/my-legacy", label: "My Legacy" },
    ],
  },
  {
    title: "Coming next",
    items: [
      { href: "/modules#wedding", label: "Wedding HQ", soon: "Phase 2" },
      { href: "/modules#finance", label: "Financial Center", soon: "Phase 3" },
      { href: "/modules#legacy", label: "Business", soon: "Phase 4" },
      { href: "/modules", label: "All modules" },
    ],
  },
  {
    title: "Keep",
    items: [
      { href: "/archive", label: "Archive" },
      { href: "/settings", label: "Settings" },
    ],
  },
];

function isActive(pathname: string, href: string) {
  const base = href.split("#")[0];
  if (base === "/") return pathname === "/";
  return pathname === base || pathname.startsWith(base + "/");
}

export function NavGroups({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {NAV.map((g) => (
        <div key={g.title}>
          <div className="nav-group-title">{g.title}</div>
          <ul>
            {g.items.map((it) => (
              <li key={it.href}>
                <Link href={it.href} aria-current={isActive(pathname, it.href) && !it.soon ? "page" : undefined} onClick={onNavigate}>
                  <span>{it.label}</span>
                  {it.soon && <span className="soon">{it.soon}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function MobileNav({ wordmark }: { wordmark: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const tabs = [
    { href: "/", label: "Today" },
    { href: "/goals", label: "Goals" },
    { href: "/tasks", label: "Tasks" },
    { href: "/milestones", label: "Dates" },
  ];
  return (
    <>
      <header className="topbar">
        {wordmark}
        <Link href="/tasks/new" className="btn btn-ghost btn-small">Add task</Link>
      </header>
      <nav className="bottomnav" aria-label="Quick">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} aria-current={isActive(pathname, t.href) ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
        <button type="button" aria-expanded={open} aria-controls="drawer" onClick={() => setOpen(true)}>
          More
        </button>
      </nav>
      <div id="drawer" className="drawer" data-open={open} role="dialog" aria-modal="true" aria-label="All sections" hidden={!open}>
        <div className="row">
          {wordmark}
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
        <NavGroups onNavigate={() => setOpen(false)} />
      </div>
    </>
  );
}
