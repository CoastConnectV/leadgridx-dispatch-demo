import { planAutoSchedule, planRouteOrder, placeJob } from "../lib/assign";
import { applyStatus, bookIntake, commitPlacement } from "../lib/intake";
import { formatRange, formatTime } from "../lib/format";
import { driveTimeSaved, techRoute } from "../lib/metrics";
import { createSeed } from "../lib/seed";
import { TECHS } from "../lib/techs";
import type { Job } from "../lib/types";

function overlaps(jobs: Job[]): string[] {
  const problems: string[] = [];
  for (const tech of TECHS) {
    const mine = jobs
      .filter((job) => job.techId === tech.id && job.startMin !== null && job.status !== "unassigned")
      .sort((a, b) => (a.startMin ?? 0) - (b.startMin ?? 0));
    for (let index = 1; index < mine.length; index += 1) {
      const previous = mine[index - 1];
      const current = mine[index];
      if ((previous.startMin ?? 0) + previous.durationMin > (current.startMin ?? 0)) {
        problems.push(`${tech.first}: ${previous.customerName} overlaps ${current.customerName}`);
      }
    }
  }
  return problems;
}

const seed = createSeed();
const seedOverlaps = overlaps(seed.jobs);
if (seedOverlaps.length) {
  console.error("Seed overlaps", seedOverlaps);
  process.exit(1);
}

const ruth = seed.jobs.find((job) => job.id === "job_ruth");
if (!ruth) throw new Error("missing ruth");
const emergency = placeJob(ruth, seed.jobs, TECHS);
if (!emergency || emergency.techId !== "andre") {
  console.error("Emergency placement", emergency);
  process.exit(1);
}
if (!/Assigned to Andre: HVAC certified, Pensacola zone, \d+ open slots/.test(emergency.reason)) {
  console.error("Reason format", emergency.reason);
  process.exit(1);
}
if (!emergency.bumps.some((bump) => bump.jobId === "job_ben" && bump.startMin !== null)) {
  console.error("Expected Ben to be bumped", emergency);
  process.exit(1);
}

const plan = planAutoSchedule(seed.jobs, TECHS);
const plannedOverlaps = overlaps(plan.jobs);
if (plan.unplaced.length || plannedOverlaps.length) {
  console.error("Auto schedule failed", plan.unplaced, plannedOverlaps);
  process.exit(1);
}

const ruthPlaced = plan.jobs.find((job) => job.id === "job_ruth");
const ben = plan.jobs.find((job) => job.id === "job_ben");
const greg = plan.jobs.find((job) => job.id === "job_greg");
if (ruthPlaced?.techId !== "andre" || ruthPlaced.status !== "scheduled") {
  console.error("Ruth not on Andre", ruthPlaced);
  process.exit(1);
}
if (!ben || ben.status === "unassigned") {
  console.error("Ben was dropped", ben);
  process.exit(1);
}
if (greg?.techId !== "luis") {
  console.error("Greg should stay with Luis, who is already in Navarre", greg);
  process.exit(1);
}

const savings = driveTimeSaved(seed.jobs);
const priya = techRoute("priya", seed.jobs);
const luis = techRoute("luis", seed.jobs);
if (priya.savedMin <= 0 || luis.savedMin <= 0 || savings.savedMin < 15) {
  console.error("Expected visible drive-time savings", { savings, priya: priya.savedMin, luis: luis.savedMin });
  process.exit(1);
}

let jobs = seed.jobs;
const priyaOrder = planRouteOrder("priya", jobs);
if (!priyaOrder || priyaOrder.length < 2) {
  console.error("Priya route order", priyaOrder);
  process.exit(1);
}
jobs = jobs.map((job) => {
  const update = priyaOrder.find((item) => item.jobId === job.id);
  return update ? { ...job, startMin: update.startMin } : job;
});
if (overlaps(jobs).length) {
  console.error("Route apply overlaps", overlaps(jobs));
  process.exit(1);
}

const after = driveTimeSaved(jobs);
if (after.savedMin >= savings.savedMin) {
  console.error("Applying Priya's order should reduce fleet savings", { before: savings.savedMin, after: after.savedMin });
  process.exit(1);
}

console.log("Ruth", emergency.reason, formatTime(emergency.startMin));
console.log(
  "Ben",
  formatTime(ben.startMin ?? 0),
  ben.assignmentReason,
);
console.log("Greg", greg?.assignmentReason, greg?.startMin && formatRange(greg.startMin, greg.durationMin));
console.log("Unplaced", plan.unplaced.length, "jobs", plan.jobs.filter((job) => job.status !== "unassigned").length);
console.log("Drive saved", savings);
console.log("Priya", priya.savedMin, "booked", priya.bookedMin, "opt", priya.optimizedMin);
console.log("Luis", luis.savedMin, "booked", luis.bookedMin, "opt", luis.optimizedMin);
console.log("Priya order", priyaOrder.map((item) => `${item.jobId} ${formatTime(item.startMin)}`).join(", "));
const tara = bookIntake(seed, {
  customerName: "Tara Bennett",
  phone: "(850) 555-0194",
  address: "418 Shoreline Drive",
  city: "Gulf Breeze",
  lat: 30.3662,
  lng: -87.1518,
  trade: "hvac",
  issue: "AC running, warm air, indoor temp 84",
  urgency: "soon",
  durationMin: 90,
  preferred: "first",
  source: "ai_receptionist",
  responseSeconds: 6,
  call: {
    kind: "answered",
    responseSeconds: 6,
    recovered: false,
    note: "AI booked a no-cool call.",
  },
});
const taraJob = tara.state.jobs.find((job) => job.id === tara.jobId);
if (!taraJob || taraJob.techId !== "marcus" || taraJob.startMin !== 10 * 60 + 30) {
  console.error("Tara should land on Marcus at 10:30", taraJob);
  process.exit(1);
}
if (!taraJob.assignmentReason?.startsWith("Assigned to Marcus: HVAC certified, Gulf Breeze zone")) {
  console.error(taraJob.assignmentReason);
  process.exit(1);
}
if (!tara.state.messages.some((message) => message.jobId === tara.jobId && message.kind === "confirmation" && !message.queued)) {
  console.error("missing confirmation");
  process.exit(1);
}
if (!tara.state.messages.some((message) => message.jobId === tara.jobId && message.kind === "reminder" && message.queued)) {
  console.error("missing queued reminder");
  process.exit(1);
}
if (overlaps(tara.state.jobs).length) {
  console.error(overlaps(tara.state.jobs));
  process.exit(1);
}

let scheduled = seed;
for (const step of plan.steps) {
  scheduled = commitPlacement(scheduled, step.jobId, step.placement).state;
}
const ruthDone = scheduled.jobs.find((job) => job.id === "job_ruth");
if (ruthDone?.status !== "scheduled" || !ruthDone.notified.confirmation) {
  console.error("auto schedule commit failed", ruthDone);
  process.exit(1);
}
if (overlaps(scheduled.jobs).length) {
  console.error("commit overlaps", overlaps(scheduled.jobs));
  process.exit(1);
}

const lila = seed.jobs.find((job) => job.id === "job_lila");
if (!lila) throw new Error("lila");
const enRoute = applyStatus(
  { ...seed, jobs: seed.jobs.map((job) => (job.id === "job_pete" ? { ...job, status: "scheduled" as const } : job)) },
  "job_pete",
  "en_route",
);
const peteText = enRoute.state.messages.find((message) => message.jobId === "job_pete" && message.kind === "on_my_way");
if (!peteText || !peteText.body.includes("ETA")) {
  console.error("missing on my way", peteText, enRoute.flash);
  process.exit(1);
}

console.log("Tara", taraJob.assignmentReason, formatRange(taraJob.startMin ?? 0, taraJob.durationMin));
console.log("On my way", peteText.body);
console.log("logic ok");
