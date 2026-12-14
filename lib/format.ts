export function formatTime(min: number): string {
  const hours = Math.floor(min / 60);
  const minutes = min % 60;
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes.toString().padStart(2, "0")} ${suffix}`;
}

export function formatRange(start: number, duration: number): string {
  return `${formatTime(start)}–${formatTime(start + duration)}`;
}

export function formatWhen(dayOffset: number, atMin: number, queued = false): string {
  if (queued) return "Queued · tomorrow 7:05 AM";
  const day = dayOffset < 0 ? "Yesterday" : dayOffset > 0 ? "Tomorrow" : "Today";
  return `${day} · ${formatTime(atMin)}`;
}

export function demoDateLabel(date = new Date()): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}
