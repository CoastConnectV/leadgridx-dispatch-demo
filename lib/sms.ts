import { DEMO_NOW } from "@/lib/constants";
import { formatRange } from "@/lib/format";
import { TRADE_LABEL } from "@/lib/labels";
import type { Job } from "@/lib/types";

export function confirmationCopy(job: Job, techFirst: string | null): string {
  const window = job.startMin === null ? "the next open window" : formatRange(job.startMin, job.durationMin);
  const who = techFirst ? `${techFirst} is scheduled` : "A technician will be scheduled";
  return `${who} ${window} for ${TRADE_LABEL[job.trade].toLowerCase()} at ${job.address}, ${job.city}. Gulf Breeze Comfort Air will text again when they're on the way. Reply CHANGE if this time doesn't work.`;
}

export function reminderCopy(job: Job, techFirst: string | null): string {
  const window = job.startMin === null ? "your scheduled window" : formatRange(job.startMin, job.durationMin);
  const who = techFirst ?? "Your technician";
  return `Reminder from Gulf Breeze Comfort Air: ${who} is scheduled today ${window} at ${job.address}. We'll text when they're on the way. Reply STOP to opt out.`;
}

export function queuedReminderCopy(job: Job, techFirst: string | null): string {
  const window = job.startMin === null ? "your scheduled window" : formatRange(job.startMin, job.durationMin);
  const who = techFirst ?? "Your technician";
  return `Reminder from Gulf Breeze Comfort Air: ${who} is scheduled ${window} at ${job.address}. We'll text when they're on the way. Reply STOP to opt out.`;
}

export function onMyWayCopy(job: Job, techFirst: string, etaMin: number): string {
  return `${techFirst} from Gulf Breeze Comfort Air is on the way to ${job.address}. ETA about ${etaMin} min.`;
}

export function reviewCopy(job: Job, techFirst: string): string {
  return `Thank you from Gulf Breeze Comfort Air. If ${techFirst} took care of you, a short review helps a local crew: https://example.com/review/gulf-breeze-comfort-air`;
}

export function textBackCopy(): string {
  return "Sorry we missed you — this is Gulf Breeze Comfort Air. Reply 1 for AC or heat, 2 for plumbing, 3 for electrical, or tell us what's going on.";
}

export const DEMO_CLOCK_LABEL = "9:42 AM";
export const LIVE_TEXT_MINUTE = DEMO_NOW;
