import { applyPlacement, nearestStart, placeJob, type Placement } from "@/lib/assign";
import { DEMO_NOW, SHOP } from "@/lib/constants";
import { driveMinutes } from "@/lib/geo";
import { formatRange, formatTime } from "@/lib/format";
import { tradeCertPhrase } from "@/lib/labels";
import {
  confirmationCopy,
  onMyWayCopy,
  queuedReminderCopy,
  reviewCopy,
} from "@/lib/sms";
import { TECHS, techById } from "@/lib/techs";
import type {
  Activity,
  CallRecord,
  DemoState,
  Job,
  JobSource,
  JobStatus,
  PreferredWindow,
  SmsKind,
  SmsMessage,
  Trade,
  Urgency,
} from "@/lib/types";

export type Effect = { messageId: string; to: string; body: string };

export type Mutation = {
  state: DemoState;
  effects: Effect[];
  flash?: string;
  jobId?: string;
};

export type PrefaceLine = {
  direction: "in" | "out";
  kind: SmsKind;
  body: string;
  atMin: number;
  dayOffset?: number;
};

export type Intake = {
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  trade: Trade;
  issue: string;
  urgency: Urgency;
  durationMin: number;
  preferred: PreferredWindow;
  source: JobSource;
  responseSeconds?: number;
  preface?: PrefaceLine[];
  call?: {
    kind: CallRecord["kind"];
    responseSeconds: number;
    recovered: boolean;
    note: string;
    atMin?: number;
    dayOffset?: number;
  };
};

const EMPTY_NOTIFIED = { confirmation: false, reminder: false, onMyWay: false, review: false };

export function shellJob(input: Intake, id: string): Job {
  const email = input.email?.trim() || `${input.customerName.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@example.com`;
  return {
    id,
    customerName: input.customerName.trim(),
    phone: input.phone.trim(),
    email,
    address: input.address.trim(),
    city: input.city,
    lat: input.lat,
    lng: input.lng,
    trade: input.trade,
    issue: input.issue.trim(),
    urgency: input.urgency,
    status: "unassigned",
    techId: null,
    startMin: null,
    durationMin: input.durationMin,
    preferred: input.preferred,
    source: input.source,
    assignmentReason: null,
    responseSeconds: input.responseSeconds ?? input.call?.responseSeconds ?? null,
    notified: { ...EMPTY_NOTIFIED },
    sample: true,
    createdMin: DEMO_NOW,
  };
}

function pushMessage(
  state: DemoState,
  input: Omit<SmsMessage, "id" | "seq" | "sample" | "status"> & { status?: SmsMessage["status"] },
): { state: DemoState; message: SmsMessage } {
  const seq = state.seq + 1;
  const message: SmsMessage = {
    ...input,
    id: `sms_${seq}`,
    seq,
    sample: true,
    status: input.status ?? "simulated",
  };
  return { state: { ...state, seq, messages: [...state.messages, message] }, message };
}

function pushActivity(state: DemoState, text: string, atMin = DEMO_NOW): DemoState {
  const seq = state.seq + 1;
  const item: Activity = { id: `act_${seq}`, seq, dayOffset: 0, atMin, text };
  return {
    ...state,
    seq,
    activity: [item, ...state.activity].slice(0, 40),
  };
}

function liveEffect(message: SmsMessage, deliver: boolean): Effect | null {
  if (!deliver || message.direction !== "out" || message.queued) return null;
  return { messageId: message.id, to: message.phone, body: message.body };
}

export function previewPlacement(input: Intake, jobs: Job[]): Placement | null {
  return placeJob(shellJob(input, "preview"), jobs, TECHS);
}

export function bookIntake(state: DemoState, input: Intake): Mutation {
  const id = `job_${state.seq + 1}`;
  let draft = { ...state, seq: state.seq + 1 };
  const shell = shellJob(input, id);
  const effects: Effect[] = [];

  for (const line of input.preface ?? []) {
    const pushed = pushMessage(draft, {
      dayOffset: line.dayOffset ?? 0,
      atMin: line.atMin,
      direction: line.direction,
      phone: shell.phone,
      customerName: shell.customerName,
      body: line.body,
      kind: line.kind,
      queued: false,
      jobId: id,
    });
    draft = pushed.state;
  }

  const placement = placeJob(shell, draft.jobs, TECHS);
  if (!placement) {
    const waiting: Job = {
      ...shell,
      assignmentReason: "No certified tech has an open slot today.",
    };
    const held = pushMessage(draft, {
      dayOffset: 0,
      atMin: DEMO_NOW,
      direction: "out",
      phone: shell.phone,
      customerName: shell.customerName,
      body: `We have your ${shell.issue.toLowerCase()} request in ${shell.city}. A dispatcher will confirm a window shortly.`,
      kind: "confirmation",
      queued: false,
      jobId: id,
    });
    draft = held.state;
    const effect = liveEffect(held.message, true);
    if (effect) effects.push(effect);
    draft = pushActivity(draft, `${shell.customerName} is in the queue — no open certified slot.`);
    if (input.call) draft = addCall(draft, input, id);
    return {
      state: { ...draft, jobs: [...draft.jobs, { ...waiting, notified: { ...waiting.notified, confirmation: true } }] },
      effects,
      flash: `${shell.customerName} is in the unassigned queue.`,
      jobId: id,
    };
  }

  let jobs = applyPlacement(draft.jobs, shell, placement);
  draft = noteBumps(draft, state.jobs, jobs, effects);
  jobs = draft.jobs.length ? jobs.map((job) => draft.jobs.find((item) => item.id === job.id) ?? job) : jobs;
  // noteBumps only appends messages; keep placement jobs, then sync bumped reasons from draft if noteBumps mutated jobs.
  jobs = mergeBumpNotes(state.jobs, jobs, draft);

  const placed = jobs.find((job) => job.id === id);
  if (!placed || placed.startMin === null) {
    return { state: draft, effects, flash: "Could not place that job.", jobId: id };
  }

  const tech = techById(placed.techId);
  const confirmed = pushMessage(draft, {
    dayOffset: 0,
    atMin: DEMO_NOW,
    direction: "out",
    phone: placed.phone,
    customerName: placed.customerName,
    body: confirmationCopy(placed, tech?.first ?? null),
    kind: "confirmation",
    queued: false,
    jobId: id,
  });
  draft = confirmed.state;
  const confirmEffect = liveEffect(confirmed.message, true);
  if (confirmEffect) effects.push(confirmEffect);

  const reminder = pushMessage(draft, {
    dayOffset: 1,
    atMin: 7 * 60 + 5,
    direction: "out",
    phone: placed.phone,
    customerName: placed.customerName,
    body: queuedReminderCopy(placed, tech?.first ?? null),
    kind: "reminder",
    queued: true,
    jobId: id,
  });
  draft = reminder.state;

  jobs = jobs.map((job) =>
    job.id === id ? { ...job, notified: { ...job.notified, confirmation: true, reminder: true } } : job,
  );
  draft = pushActivity(
    draft,
    placement.bumps.length
      ? `${placed.customerName} booked. ${placement.reason}`
      : `${sourceVerb(placed.source)} booked ${placed.customerName} with ${tech?.first ?? "the board"}.`,
  );
  if (input.call) draft = addCall(draft, input, id);

  const window = formatRange(placed.startMin, placed.durationMin);
  return {
    state: { ...draft, jobs },
    effects,
    flash: `${placed.customerName} · ${tech?.first ?? "Unassigned"} · ${window}`,
    jobId: id,
  };
}

function mergeBumpNotes(before: Job[], placedJobs: Job[], drafted: DemoState): Job[] {
  const notes = new Map(drafted.jobs.filter((job) => before.some((item) => item.id === job.id)).map((job) => [job.id, job]));
  return placedJobs.map((job) => notes.get(job.id) ?? job);
}

function noteBumps(state: DemoState, before: Job[], after: Job[], effects: Effect[]): DemoState {
  let draft = { ...state, jobs: after };
  for (const job of after) {
    const previous = before.find((item) => item.id === job.id);
    if (!previous || previous.startMin === job.startMin && previous.techId === job.techId && previous.status === job.status) {
      continue;
    }
    if (!previous.notified.confirmation) continue;
    const tech = techById(job.techId);
    const body =
      job.status === "unassigned" || job.startMin === null
        ? `Update from Gulf Breeze Comfort Air: we had to reopen your window for an emergency. We'll text a new time shortly.`
        : `Update from Gulf Breeze Comfort Air: your visit moved to ${formatRange(job.startMin, job.durationMin)}${tech ? ` with ${tech.first}` : ""}. Reply CHANGE if that no longer works.`;
    const pushed = pushMessage(draft, {
      dayOffset: 0,
      atMin: DEMO_NOW,
      direction: "out",
      phone: job.phone,
      customerName: job.customerName,
      body,
      kind: "confirmation",
      queued: false,
      jobId: job.id,
    });
    draft = pushed.state;
    const effect = liveEffect(pushed.message, true);
    if (effect) effects.push(effect);
  }
  return draft;
}

function addCall(state: DemoState, input: Intake, jobId: string): DemoState {
  if (!input.call) return state;
  const seq = state.seq + 1;
  const call: CallRecord = {
    id: `call_${seq}`,
    customerName: input.customerName,
    phone: input.phone,
    dayOffset: input.call.dayOffset ?? 0,
    atMin: input.call.atMin ?? DEMO_NOW,
    kind: input.call.kind,
    responseSeconds: input.call.responseSeconds,
    recovered: input.call.recovered,
    jobId,
    note: input.call.note,
  };
  return { ...state, seq, calls: [...state.calls, call] };
}

function sourceVerb(source: JobSource): string {
  if (source === "ai_receptionist") return "AI receptionist";
  if (source === "missed_call_recovery") return "Missed-call recovery";
  if (source === "web_booking") return "Web booking";
  return "Dispatch";
}

export function commitPlacement(state: DemoState, jobId: string, placement: Placement): Mutation {
  const current = state.jobs.find((job) => job.id === jobId);
  if (!current || current.status !== "unassigned") return { state, effects: [] };
  const effects: Effect[] = [];
  let jobs = applyPlacement(state.jobs, current, placement);
  let draft = noteBumps(state, state.jobs, jobs, effects);
  jobs = jobs.map((job) => {
    const bumped = draft.jobs.find((item) => item.id === job.id && item.id !== jobId);
    return bumped ?? job;
  });
  const placed = jobs.find((job) => job.id === jobId);
  if (!placed || placed.startMin === null) return { state: draft, effects };
  const tech = techById(placed.techId);
  if (!placed.notified.confirmation) {
    const pushed = pushMessage(draft, {
      dayOffset: 0,
      atMin: DEMO_NOW,
      direction: "out",
      phone: placed.phone,
      customerName: placed.customerName,
      body: confirmationCopy(placed, tech?.first ?? null),
      kind: "confirmation",
      queued: false,
      jobId: placed.id,
    });
    draft = pushed.state;
    const effect = liveEffect(pushed.message, true);
    if (effect) effects.push(effect);
    const reminder = pushMessage(draft, {
      dayOffset: 1,
      atMin: 7 * 60 + 5,
      direction: "out",
      phone: placed.phone,
      customerName: placed.customerName,
      body: queuedReminderCopy(placed, tech?.first ?? null),
      kind: "reminder",
      queued: true,
      jobId: placed.id,
    });
    draft = reminder.state;
    jobs = jobs.map((job) =>
      job.id === jobId ? { ...placed, notified: { ...placed.notified, confirmation: true, reminder: true } } : job,
    );
  }
  draft = pushActivity(draft, `${placed.customerName} scheduled. ${placed.assignmentReason ?? ""}`.trim());
  return { state: { ...draft, jobs }, effects };
}

export function applyStatus(state: DemoState, jobId: string, status: JobStatus): Mutation {
  const current = state.jobs.find((job) => job.id === jobId);
  if (!current || current.status === status) return { state, effects: [] };
  const tech = techById(current.techId);
  let job: Job = { ...current, status };
  if (status === "unassigned") {
    job = { ...job, techId: null, startMin: null, assignmentReason: "Back in the queue — a dispatcher pulled this off the board." };
  }
  let draft: DemoState = { ...state, jobs: state.jobs.map((item) => (item.id === jobId ? job : item)) };
  const effects: Effect[] = [];
  let flash = `${job.customerName} marked ${status.replaceAll("_", " ")}.`;

  if (status === "en_route" && tech && !current.notified.onMyWay) {
    const other = state.jobs.find(
      (item) => item.techId === tech.id && item.id !== job.id && (item.status === "on_site" || item.status === "en_route"),
    );
    const eta = Math.max(8, driveMinutes(other ?? SHOP, job));
    const pushed = pushMessage(draft, {
      dayOffset: 0,
      atMin: DEMO_NOW,
      direction: "out",
      phone: job.phone,
      customerName: job.customerName,
      body: onMyWayCopy(job, tech.first, eta),
      kind: "on_my_way",
      queued: false,
      jobId: job.id,
    });
    draft = pushed.state;
    const effect = liveEffect(pushed.message, true);
    if (effect) effects.push(effect);
    job = { ...job, notified: { ...job.notified, onMyWay: true } };
    draft = { ...draft, jobs: draft.jobs.map((item) => (item.id === jobId ? job : item)) };
    flash = `On-the-way text queued for ${job.customerName}. ETA ${eta} min.`;
    draft = pushActivity(draft, `${tech.first} is en route to ${job.customerName}. ETA ${eta} min.`);
  } else if (status === "on_site") {
    draft = pushActivity(draft, `${tech?.first ?? "Tech"} is on site with ${job.customerName}.`);
  } else if (status === "done" && tech && !current.notified.review) {
    const pushed = pushMessage(draft, {
      dayOffset: 0,
      atMin: DEMO_NOW,
      direction: "out",
      phone: job.phone,
      customerName: job.customerName,
      body: reviewCopy(job, tech.first),
      kind: "review",
      queued: false,
      jobId: job.id,
    });
    draft = pushed.state;
    const effect = liveEffect(pushed.message, true);
    if (effect) effects.push(effect);
    job = { ...job, notified: { ...job.notified, review: true } };
    draft = { ...draft, jobs: draft.jobs.map((item) => (item.id === jobId ? job : item)) };
    flash = `Review request queued for ${job.customerName}.`;
    draft = pushActivity(draft, `${job.customerName} is done. Review text queued.`);
  } else if (status === "done") {
    draft = pushActivity(draft, `${job.customerName} marked done.`);
  }

  return { state: draft, effects, flash, jobId };
}

export function moveJob(state: DemoState, jobId: string, techId: string | null, targetMin: number | null): Mutation {
  const current = state.jobs.find((job) => job.id === jobId);
  if (!current) return { state, effects: [], flash: "That job is no longer on the board." };

  if (techId === null) {
    const job: Job = {
      ...current,
      status: "unassigned",
      techId: null,
      startMin: null,
      assignmentReason: "Back in the queue — a dispatcher pulled this off the board.",
    };
    let draft: DemoState = { ...state, jobs: state.jobs.map((item) => (item.id === jobId ? job : item)) };
    const effects: Effect[] = [];
    if (current.notified.confirmation && current.startMin !== null) {
      const pushed = pushMessage(draft, {
        dayOffset: 0,
        atMin: DEMO_NOW,
        direction: "out",
        phone: job.phone,
        customerName: job.customerName,
        body: "Update from Gulf Breeze Comfort Air: your visit was pulled back to the queue. We'll text a new time.",
        kind: "confirmation",
        queued: false,
        jobId: job.id,
      });
      draft = pushed.state;
      const effect = liveEffect(pushed.message, true);
      if (effect) effects.push(effect);
    }
    draft = pushActivity(draft, `${job.customerName} moved back to the unassigned queue.`);
    return { state: draft, effects, flash: `${job.customerName} is back in the queue.` };
  }

  const tech = techById(techId);
  if (!tech) return { state, effects: [], flash: "Unknown technician." };
  const start = nearestStart(tech.id, current.durationMin, state.jobs, targetMin ?? DEMO_NOW, new Set([current.id]));
  if (start === null) {
    return { state, effects: [], flash: `${tech.first} has no open gap long enough for this job.` };
  }
  const certified = tech.trades.includes(current.trade);
  const zone = tech.zones.includes(current.city) ? `${current.city} zone` : `outside ${tech.first}'s usual zone`;
  const reason = certified
    ? `Dispatcher override. Assigned to ${tech.first}: ${tradeCertPhrase(current.trade)}, ${zone}, manual placement`
    : `Dispatcher override — ${tech.first} is not ${tradeCertPhrase(current.trade)}. Placed at ${formatTime(start)} anyway.`;
  const job: Job = { ...current, techId: tech.id, startMin: start, status: "scheduled", assignmentReason: reason };
  let draft: DemoState = { ...state, jobs: state.jobs.map((item) => (item.id === jobId ? job : item)) };
  const effects: Effect[] = [];
  const changed = current.techId !== tech.id || current.startMin !== start;
  if (changed && current.notified.confirmation) {
    const pushed = pushMessage(draft, {
      dayOffset: 0,
      atMin: DEMO_NOW,
      direction: "out",
      phone: job.phone,
      customerName: job.customerName,
      body: `Update from Gulf Breeze Comfort Air: your visit is now ${formatRange(start, job.durationMin)} with ${tech.first}.`,
      kind: "confirmation",
      queued: false,
      jobId: job.id,
    });
    draft = pushed.state;
    const effect = liveEffect(pushed.message, true);
    if (effect) effects.push(effect);
  }
  const nudged = targetMin !== null && Math.abs(start - targetMin) >= 20;
  draft = pushActivity(draft, `${job.customerName} moved to ${tech.first} at ${formatTime(start)}.`);
  return {
    state: draft,
    effects,
    flash: nudged
      ? `Placed at ${formatTime(start)} — ${formatTime(targetMin ?? start)} overlapped another job.`
      : `${job.customerName} is with ${tech.first} at ${formatTime(start)}.`,
    jobId,
  };
}

export function applyRoute(state: DemoState, techId: string, updates: { jobId: string; startMin: number }[]): Mutation {
  const tech = techById(techId);
  const jobs = state.jobs.map((job) => {
    const update = updates.find((item) => item.jobId === job.id);
    return update ? { ...job, startMin: update.startMin } : job;
  });
  const draft = pushActivity(state, `${tech?.first ?? "Tech"}'s remaining stops were put in drive order.`);
  return {
    state: { ...draft, jobs },
    effects: [],
    flash: `${tech?.first ?? "Tech"}'s remaining stops now follow the shorter drive.`,
  };
}
