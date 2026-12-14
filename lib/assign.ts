import { DAY_END, DAY_START, DEMO_NOW, SNAP } from "@/lib/constants";
import { formatTime } from "@/lib/format";
import { tradeCertPhrase } from "@/lib/labels";
import { routeOrigin } from "@/lib/metrics";
import { optimizeOrder } from "@/lib/routing";
import type { Job, PreferredWindow, Tech, Urgency } from "@/lib/types";

export type Bump = {
  jobId: string;
  startMin: number | null;
  note: string;
};

export type Placement = {
  techId: string;
  startMin: number;
  reason: string;
  bumps: Bump[];
};

export function snapUp(min: number): number {
  return Math.ceil(min / SNAP) * SNAP;
}

function urgencyRank(urgency: Urgency): number {
  if (urgency === "emergency") return 0;
  if (urgency === "soon") return 1;
  return 2;
}

function blocksTime(job: Job, ignore: Set<string>): boolean {
  return job.techId !== null && job.startMin !== null && job.status !== "unassigned" && !ignore.has(job.id);
}

export function overlaps(
  jobs: Job[],
  techId: string,
  start: number,
  duration: number,
  ignore: Set<string> = new Set(),
): boolean {
  const end = start + duration;
  return jobs.some((job) => {
    if (!blocksTime(job, ignore) || job.techId !== techId || job.startMin === null) return false;
    return start < job.startMin + job.durationMin && job.startMin < end;
  });
}

export function firstFit(
  techId: string,
  duration: number,
  jobs: Job[],
  earliest: number,
  latest = DAY_END,
  ignore: Set<string> = new Set(),
): number | null {
  const startAt = snapUp(Math.max(earliest, DAY_START));
  for (let start = startAt; start + duration <= latest; start += SNAP) {
    if (!overlaps(jobs, techId, start, duration, ignore)) return start;
  }
  return null;
}

export function openSlotCount(
  techId: string,
  jobs: Job[],
  duration: number,
  earliest = snapUp(DEMO_NOW),
): number {
  let count = 0;
  let cursor = earliest;
  while (count < 12) {
    const start = firstFit(techId, duration, jobs, cursor);
    if (start === null) break;
    count += 1;
    cursor = start + duration;
  }
  return count;
}

function preferredBounds(
  preferred: PreferredWindow,
  earliest: number,
): { start: number; end: number } | null {
  if (preferred === "morning") return { start: Math.max(DAY_START, earliest), end: 12 * 60 };
  if (preferred === "afternoon") return { start: Math.max(12 * 60, earliest), end: 17 * 60 };
  return null;
}

function assignmentReason(tech: Tech, job: Job, jobs: Job[], extra?: string): string {
  const slots = openSlotCount(tech.id, jobs, job.durationMin);
  const zone = tech.zones.includes(job.city) ? `${job.city} zone` : `nearest ${tech.zones[0]} crew`;
  const slotLabel = slots === 1 ? "1 open slot" : `${slots} open slots`;
  const base = `Assigned to ${tech.first}: ${tradeCertPhrase(job.trade)}, ${zone}, ${slotLabel}`;
  return extra ? `${base}. ${extra}` : base;
}

function qualifiedTechs(techs: Tech[], job: Job): Tech[] {
  return techs.filter((tech) => tech.trades.includes(job.trade));
}

function removableRoutines(techId: string, jobs: Job[], earliest: number): Job[] {
  return jobs
    .filter(
      (job) =>
        job.techId === techId &&
        job.status === "scheduled" &&
        job.urgency === "routine" &&
        job.startMin !== null &&
        job.startMin >= earliest,
    )
    .sort((a, b) => (a.startMin ?? 0) - (b.startMin ?? 0));
}

function scoreTech(tech: Tech, job: Job, jobs: Job[], inWindow: boolean, earliest: number): number {
  const zone = tech.zones.includes(job.city) ? 50 : 0;
  const alreadyThere = jobs.some(
    (existing) =>
      existing.techId === tech.id &&
      (existing.status === "on_site" || existing.status === "en_route") &&
      existing.city === job.city,
  )
    ? 25
    : 0;
  const slots = openSlotCount(tech.id, jobs, job.durationMin, earliest);
  const load = jobs.filter(
    (existing) => existing.techId === tech.id && existing.status !== "done" && existing.status !== "unassigned",
  ).length;
  return zone + alreadyThere + slots * 2 + (inWindow ? 15 : 0) - load * 3;
}

function repackRoutines(
  tech: Tech,
  emergency: Job,
  start: number,
  routines: Job[],
  jobs: Job[],
): Bump[] {
  const ignore = new Set(routines.map((job) => job.id));
  const emergencyEnd = start + emergency.durationMin;
  let virtual: Job[] = jobs
    .filter((job) => !ignore.has(job.id))
    .concat([{ ...emergency, techId: tech.id, startMin: start, status: "scheduled" }]);
  const bumps: Bump[] = [];

  for (const routine of routines) {
    const original = routine.startMin ?? emergencyEnd;
    const canKeep =
      original >= emergencyEnd && !overlaps(virtual, tech.id, original, routine.durationMin);
    if (canKeep) {
      virtual = virtual.concat([{ ...routine, techId: tech.id, startMin: original, status: "scheduled" }]);
      continue;
    }
    const moved = firstFit(tech.id, routine.durationMin, virtual, emergencyEnd);
    if (moved === null) {
      bumps.push({
        jobId: routine.id,
        startMin: null,
        note: "Returned to the queue — bumped for an emergency.",
      });
      continue;
    }
    bumps.push({
      jobId: routine.id,
      startMin: moved,
      note: `Moved to ${formatTime(moved)} — bumped for an emergency. Still with ${tech.first}.`,
    });
    virtual = virtual.concat([{ ...routine, techId: tech.id, startMin: moved, status: "scheduled" }]);
  }

  return bumps;
}

function placeEmergency(job: Job, jobs: Job[], pool: Tech[], earliest: number): Placement | null {
  let best: Placement | null = null;
  let bestKey: [number, number, number] | null = null;

  for (const tech of pool) {
    const plain = firstFit(tech.id, job.durationMin, jobs, earliest);
    const routines = removableRoutines(tech.id, jobs, earliest);
    const ignore = new Set(routines.map((routine) => routine.id));
    const early = routines.length
      ? firstFit(tech.id, job.durationMin, jobs, earliest, DAY_END, ignore)
      : null;
    const useBump = early !== null && (plain === null || early + 30 <= plain);
    const start = useBump ? early : plain;
    if (start === null) continue;

    const bumps = useBump ? repackRoutines(tech, job, start, routines, jobs) : [];
    const movedNames = bumps
      .map((bump) => jobs.find((existing) => existing.id === bump.jobId)?.customerName)
      .filter((name): name is string => Boolean(name));
    const extra = movedNames.length
      ? `Emergency jumped ahead of ${movedNames.join(", ")}`
      : "Emergency — took the next open slot";
    const zonePenalty = tech.zones.includes(job.city) ? 0 : 1;
    const key: [number, number, number] = [zonePenalty, start, -openSlotCount(tech.id, jobs, job.durationMin, earliest)];
    const better =
      !bestKey ||
      key[0] < bestKey[0] ||
      (key[0] === bestKey[0] && key[1] < bestKey[1]) ||
      (key[0] === bestKey[0] && key[1] === bestKey[1] && key[2] < bestKey[2]);
    if (!better) continue;
    bestKey = key;
    best = {
      techId: tech.id,
      startMin: start,
      reason: assignmentReason(tech, job, jobs, extra),
      bumps,
    };
  }

  return best;
}

export function placeJob(job: Job, jobs: Job[], techs: Tech[], earliest = snapUp(DEMO_NOW)): Placement | null {
  const pool = qualifiedTechs(techs, job);
  if (pool.length === 0) return null;
  if (job.urgency === "emergency") return placeEmergency(job, jobs, pool, earliest);

  const window = preferredBounds(job.preferred, earliest);
  let best: Placement | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const tech of pool) {
    const inWindow = window ? firstFit(tech.id, job.durationMin, jobs, window.start, window.end) : null;
    const anytime = firstFit(tech.id, job.durationMin, jobs, earliest);
    const start = inWindow ?? anytime;
    if (start === null) continue;
    const score = scoreTech(tech, job, jobs, inWindow !== null, earliest);
    if (score < bestScore) continue;
    if (score === bestScore && best && start >= best.startMin) continue;
    const extra = inWindow === null && window ? "Nearest opening outside the requested window" : undefined;
    bestScore = score;
    best = {
      techId: tech.id,
      startMin: start,
      reason: assignmentReason(tech, job, jobs, extra),
      bumps: [],
    };
  }

  return best;
}

export function applyPlacement(jobs: Job[], job: Job, placement: Placement): Job[] {
  const next = jobs.map((existing) => {
    const bump = placement.bumps.find((item) => item.jobId === existing.id);
    if (!bump) return existing;
    if (bump.startMin === null) {
      return {
        ...existing,
        status: "unassigned" as const,
        techId: null,
        startMin: null,
        assignmentReason: bump.note,
      };
    }
    return { ...existing, startMin: bump.startMin, assignmentReason: bump.note };
  });
  const placed: Job = {
    ...job,
    status: "scheduled",
    techId: placement.techId,
    startMin: placement.startMin,
    assignmentReason: placement.reason,
  };
  const index = next.findIndex((existing) => existing.id === job.id);
  if (index === -1) return [...next, placed];
  const copy = next.slice();
  copy[index] = placed;
  return copy;
}

export type SchedulePlan = {
  steps: { jobId: string; placement: Placement }[];
  jobs: Job[];
  unplaced: string[];
};

export function planAutoSchedule(input: Job[], techs: Tech[]): SchedulePlan {
  let jobs = input.map((job) => ({ ...job }));
  const queue = jobs
    .filter((job) => job.status === "unassigned")
    .sort((a, b) => urgencyRank(a.urgency) - urgencyRank(b.urgency) || a.createdMin - b.createdMin);
  const steps: SchedulePlan["steps"] = [];
  const unplaced: string[] = [];

  for (const queued of queue) {
    const current = jobs.find((job) => job.id === queued.id);
    if (!current || current.status !== "unassigned") continue;
    const placement = placeJob(current, jobs, techs);
    if (!placement) {
      unplaced.push(current.id);
      continue;
    }
    steps.push({ jobId: current.id, placement });
    jobs = applyPlacement(jobs, current, placement);
  }

  return { steps, jobs, unplaced };
}

export function planRouteOrder(techId: string, jobs: Job[]): { jobId: string; startMin: number }[] | null {
  const movable = jobs.filter((job) => job.techId === techId && job.status === "scheduled" && job.startMin !== null);
  if (movable.length < 2) return null;
  const fixed = jobs.filter(
    (job) => job.techId === techId && job.startMin !== null && job.status !== "scheduled" && job.status !== "unassigned",
  );
  const ordered = optimizeOrder(routeOrigin(techId, jobs), movable);
  const anchorEnd = fixed.reduce((max, job) => Math.max(max, (job.startMin ?? 0) + job.durationMin), DAY_START);
  const earliest = Math.max(snapUp(DEMO_NOW), anchorEnd + SNAP);
  let virtual = jobs.map((job) =>
    movable.some((item) => item.id === job.id)
      ? { ...job, techId: null, startMin: null, status: "unassigned" as const }
      : job,
  );
  const updates: { jobId: string; startMin: number }[] = [];
  for (const job of ordered) {
    const start = firstFit(techId, job.durationMin, virtual, earliest);
    if (start === null) return null;
    updates.push({ jobId: job.id, startMin: start });
    virtual = virtual.map((item) =>
      item.id === job.id ? { ...item, techId, startMin: start, status: "scheduled" as const } : item,
    );
  }
  const changed = updates.some((update) => jobs.find((job) => job.id === update.jobId)?.startMin !== update.startMin);
  return changed ? updates : [];
}

export function nearestStart(
  techId: string,
  duration: number,
  jobs: Job[],
  target: number,
  ignore: Set<string>,
): number | null {
  const snapped = Math.round(target / SNAP) * SNAP;
  const clamped = Math.min(Math.max(snapped, DAY_START), DAY_END - duration);
  if (!overlaps(jobs, techId, clamped, duration, ignore)) return clamped;
  for (let step = 1; step <= 20; step += 1) {
    for (const direction of [-1, 1]) {
      const start = clamped + direction * step * SNAP;
      if (start < DAY_START || start + duration > DAY_END) continue;
      if (!overlaps(jobs, techId, start, duration, ignore)) return start;
    }
  }
  return null;
}
