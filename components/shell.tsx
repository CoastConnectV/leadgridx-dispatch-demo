"use client";

import { DemoMark } from "@/components/bits";
import { useDemo } from "@/lib/demo-store";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/book", label: "Book" },
  { href: "/dispatch", label: "Board" },
  { href: "/routes", label: "Routes" },
  { href: "/messages", label: "Texts" },
  { href: "/tech", label: "Tech" },
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { flash, reset } = useDemo();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(id);
  }, [armed]);

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="hidden bg-gulf-deep text-sand lg:flex lg:min-h-screen lg:flex-col lg:px-4 lg:py-5">
        <Brand />
        <nav className="mt-8 flex flex-col gap-1" aria-label="Demo">
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href} label={item.label} active={pathname === item.href} />
          ))}
        </nav>
        <div className="mt-auto space-y-3 pt-6">
          <DemoMark />
          <button
            type="button"
            onClick={() => {
              if (!armed) {
                setArmed(true);
                return;
              }
              setArmed(false);
              reset();
            }}
            className="w-full rounded-full border border-white/15 px-3 py-2 text-sm font-semibold text-sand hover:bg-white/10"
          >
            {armed ? "Confirm reset" : "Reset demo"}
          </button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Brand compact tone="dark" />
            <DemoMark tone="dark" />
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-3" aria-label="Demo">
            {NAV.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} active={pathname === item.href} compact />
            ))}
          </nav>
        </header>
        <div className="flex items-center justify-between gap-3 border-b border-line/80 px-4 py-2 text-xs text-ink-soft lg:px-8">
          <p>Sample data · Gulf Breeze Comfort Air is fictional · 555 numbers · example.com</p>
          <button
            type="button"
            className="hidden shrink-0 font-semibold text-gulf lg:inline"
            onClick={() => {
              if (!armed) {
                setArmed(true);
                return;
              }
              setArmed(false);
              reset();
            }}
          >
            {armed ? "Confirm reset" : "Reset demo"}
          </button>
        </div>
        <main id="main" className="px-4 py-5 lg:px-8 lg:py-7">
          {children}
        </main>
        <footer className="px-4 pb-8 text-xs text-ink-soft lg:px-8">
          Demo by LeadGridX · Sample day for a screen-share · Not a live customer account
        </footer>
      </div>
      {flash ? (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 w-[min(32rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl bg-ink px-4 py-3 text-sm text-sand shadow-lg"
        >
          {flash}
        </div>
      ) : null}
    </div>
  );
}

function Brand({ compact = false, tone = "light" }: { compact?: boolean; tone?: "light" | "dark" }) {
  const title = tone === "dark" ? "text-gulf-deep" : "text-sand";
  const sub = tone === "dark" ? "text-ink-soft" : "text-sand/70";
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-9 w-9 grid-cols-2 gap-0.5 rounded-lg bg-[#083034] p-1.5" aria-hidden>
        <span className="rounded-[3px] bg-sand" />
        <span className="rounded-[3px] bg-sun" />
        <span className="rounded-[3px] bg-gulf" />
        <span className="rounded-[3px] bg-sand" />
      </span>
      <span>
        <span className={`block font-display leading-none ${title} ${compact ? "text-lg" : "text-2xl"}`}>LeadGridX</span>
        {!compact ? <span className={`mt-1 block text-xs ${sub}`}>Gulf Breeze Comfort Air</span> : null}
      </span>
    </div>
  );
}

function NavLink({ href, label, active, compact = false }: { href: string; label: string; active: boolean; compact?: boolean }) {
  const className = compact
    ? `shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-gulf-deep text-sand" : "text-ink-soft"}`
    : `rounded-xl px-3 py-2 text-sm font-semibold ${active ? "bg-white/10 text-white" : "text-sand/75 hover:bg-white/5 hover:text-sand"}`;
  return (
    <Link href={href} className={className} aria-current={active ? "page" : undefined}>
      {label}
    </Link>
  );
}
