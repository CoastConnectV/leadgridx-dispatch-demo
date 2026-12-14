import type { JobSource, JobStatus, Trade, Urgency } from "@/lib/types";

export const STATUS_LABEL: Record<JobStatus, string> = {
  unassigned: "Unassigned",
  scheduled: "Scheduled",
  en_route: "En route",
  on_site: "On site",
  done: "Done",
};

export const TRADE_LABEL: Record<Trade, string> = {
  hvac: "HVAC",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

export const URGENCY_LABEL: Record<Urgency, string> = {
  routine: "Routine",
  soon: "Same-day",
  emergency: "Emergency",
};

export const SOURCE_LABEL: Record<JobSource, string> = {
  ai_receptionist: "AI receptionist",
  missed_call_recovery: "Missed-call recovery",
  web_booking: "Web booking",
  phone: "Phone",
  dispatcher: "Dispatcher",
};

export function tradeCertPhrase(trade: Trade): string {
  if (trade === "hvac") return "HVAC certified";
  if (trade === "plumbing") return "plumbing certified";
  return "electrical certified";
}

export function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}
