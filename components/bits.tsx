import { STATUS_LABEL, TRADE_LABEL, URGENCY_LABEL } from "@/lib/labels";
import type { JobStatus, Trade, Urgency } from "@/lib/types";

const STATUS_CLASS: Record<JobStatus, string> = {
  unassigned: "bg-sand text-ink",
  scheduled: "bg-lagoon text-gulf-deep",
  en_route: "bg-[#f8e7c2] text-sun-deep",
  on_site: "bg-[#d9e5f5] text-tide",
  done: "bg-[#ece7df] text-ink-soft",
};

export function StatusPill({ status }: { status: JobStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function TradePill({ trade }: { trade: Trade }) {
  return (
    <span className="inline-flex rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
      {TRADE_LABEL[trade]}
    </span>
  );
}

export function UrgencyPill({ urgency }: { urgency: Urgency }) {
  const emergency = urgency === "emergency";
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${emergency ? "bg-coral text-white" : "bg-white/80 text-ink"}`}
    >
      {URGENCY_LABEL[urgency]}
    </span>
  );
}

export function DemoMark({ tone = "light" }: { tone?: "light" | "dark" }) {
  const className =
    tone === "light"
      ? "border-white/20 bg-white/10 text-sand"
      : "border-line bg-foam text-ink-soft";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide ${className}`}>
      Demo by LeadGridX
    </span>
  );
}
