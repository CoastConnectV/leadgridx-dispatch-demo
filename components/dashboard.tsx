"use client";

import { StatusPill, UrgencyPill } from "@/components/bits";
import { demoDateLabel, formatWhen, plural } from "@/lib/format";
import { useDemo } from "@/lib/demo-store";
import { SOURCE_LABEL } from "@/lib/labels";
import { driveTimeSaved } from "@/lib/metrics";
import { techById } from "@/lib/techs";
import type { Urgency } from "@/lib/types";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";

const URGENCY_RANK: Record<Urgency, number> = { emergency: 0, soon: 1, routine: 2 };

function subscribeToNothing() {
  return () => {};
}

function clientDateLabel() {
  return demoDateLabel();
}

function serverDateLabel() {
  return "Sample day";
}

export function Dashboard() {
  const { state } = useDemo();
  const dateLabel = useSyncExternalStore(subscribeToNothing, clientDateLabel, serverDateLabel);
  const drive = useMemo(() => driveTimeSaved(state.jobs), [state.jobs]);
  const bookedByAi = state.jobs.filter(
    (job) => job.source === "ai_receptionist" || job.source === "missed_call_recovery",
  ).length;
  const recovered = state.calls.filter((call) => call.kind === "missed" && call.recovered).length;
  const averageResponse = state.calls.length
    ? Math.round(state.calls.reduce((sum, call) => sum + call.responseSeconds, 0) / state.calls.length)
    : 0;
  const queue = state.jobs
    .filter((job) => job.status === "unassigned")
    .sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.createdMin - b.createdMin);
  const activity = state.activity
    .slice()
    .sort((a, b) => b.dayOffset - a.dayOffset || b.atMin - a.atMin || b.seq - a.seq)
    .slice(0, 7);
  const active = state.jobs.filter((job) => job.status === "on_site" || job.status === "en_route");

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl text-sand shadow-sm">
        <div className="hero-mesh px-6 py-7 lg:px-8 lg:py-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sun">Gulf Breeze Comfort Air</p>
              <h1 className="mt-2 font-display text-4xl text-white lg:text-5xl">{dateLabel}</h1>
              <p className="mt-2 max-w-xl text-sm text-sand/80">
                Demo clock 9:42 AM. Pensacola to Destin. Every number on this page is computed from the sample day in this browser.
              </p>
            </div>
            <p className="rounded-full bg-black/20 px-3 py-1 text-xs font-semibold text-sand">Sample day · not a live account</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 bg-gulf-deep/95 lg:grid-cols-5">
          <Metric label="Jobs today" value={String(state.jobs.length)} detail="On the board, including the queue" />
          <Metric label="Booked by AI" value={String(bookedByAi)} detail="Receptionist plus missed-call recovery" />
          <Metric label="Missed calls recovered" value={String(recovered)} detail="Text-back turned into a booked job" />
          <Metric label="Avg response" value={`${averageResponse} sec`} detail="Answered calls and auto text-backs" />
          <Metric
            label="Drive time to reclaim"
            value={`${drive.savedMin} min`}
            detail={`${drive.bookedMin} min booked order · ${drive.optimizedMin} min optimized`}
          />
        </dl>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <section className="rounded-3xl border border-line bg-foam p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-gulf-deep">In the field right now</h2>
            <Link href="/tech" className="text-sm font-semibold text-gulf">
              Open a tech phone
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {active.map((job) => {
              const tech = techById(job.techId);
              return (
                <li key={job.id} className="flex items-start justify-between gap-3 rounded-2xl bg-sand/70 px-4 py-3">
                  <div>
                    <p className="font-semibold">{job.customerName}</p>
                    <p className="text-sm text-ink-soft">
                      {job.issue} · {job.city}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">
                      {tech ? tech.name : "Unassigned"} · {SOURCE_LABEL[job.source]}
                    </p>
                  </div>
                  <StatusPill status={job.status} />
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-3xl border border-line bg-foam p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-gulf-deep">Unassigned queue</h2>
            <Link href="/dispatch" className="text-sm font-semibold text-gulf">
              Auto-schedule
            </Link>
          </div>
          <p className="mt-1 text-sm text-ink-soft">{plural(queue.length, "job")} waiting. Emergencies sort first.</p>
          <ul className="mt-4 space-y-3">
            {queue.map((job) => (
              <li key={job.id} className="rounded-2xl border border-line px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{job.customerName}</p>
                  <UrgencyPill urgency={job.urgency} />
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  {job.urgency === "emergency" ? "Jumps the queue. " : ""}
                  {job.issue} · {job.city}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-3xl border border-line bg-foam p-5">
        <h2 className="font-display text-2xl text-gulf-deep">This morning</h2>
        <ol className="mt-4 space-y-3">
          {activity.map((item) => (
            <li key={item.id} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 text-sm">
              <time className="text-ink-soft">{formatWhen(item.dayOffset, item.atMin)}</time>
              <p>{item.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <details className="rounded-3xl border border-dashed border-line bg-sand/50 px-5 py-4">
        <summary className="cursor-pointer text-sm font-semibold">Screen-share script</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink-soft">
          <li>Stay here and point at missed calls recovered, response time, and drive time still on the table.</li>
          <li>Open Book and play the incoming call. The assistant qualifies the job and names the tech and the reason.</li>
          <li>Open Board. Ruth Ellison is the emergency. Auto-schedule the day and watch her jump a routine outlet repair.</li>
          <li>Drag any block to override. The reason updates, and a confirmed customer gets a new text.</li>
          <li>Open Routes. Priya&apos;s afternoon doubles back. Apply the shorter order.</li>
          <li>Open a tech phone, mark the next stop en route, then show the on-the-way text with an ETA.</li>
        </ol>
      </details>
      </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="border-t border-white/10 px-4 py-4 lg:border-t-0 lg:border-l lg:first:border-l-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sand/65">{label}</dt>
      <dd className="mt-1 font-display text-3xl text-white" data-testid={label === "Drive time to reclaim" ? "drive-saved" : undefined}>
        {value}
      </dd>
      <p className="mt-1 text-xs leading-snug text-sand/70">{detail}</p>
    </div>
  );
}
