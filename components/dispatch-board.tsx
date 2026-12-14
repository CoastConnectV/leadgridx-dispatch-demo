"use client";

import { StatusPill, TradePill, UrgencyPill } from "@/components/bits";
import { planAutoSchedule } from "@/lib/assign";
import { DAY_END, DAY_START, DEMO_NOW } from "@/lib/constants";
import { useDemo } from "@/lib/demo-store";
import { formatRange, formatTime } from "@/lib/format";
import { SOURCE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { techById } from "@/lib/techs";
import type { Job, JobStatus, Urgency } from "@/lib/types";
import { useEffect, useMemo, useRef, useState } from "react";

const PX_PER_MIN = 1.62;
const LABEL_W = 188;
const TIMELINE_W = (DAY_END - DAY_START) * PX_PER_MIN;
const URGENCY_RANK: Record<Urgency, number> = { emergency: 0, soon: 1, routine: 2 };

export function DispatchBoard() {
  const { state, techs, placeStep, setJobStatus, move, epoch } = useDemo();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [dropTech, setDropTech] = useState<string | null>(null);
  const epochRef = useRef(epoch);
  useEffect(() => {
    epochRef.current = epoch;
  }, [epoch]);
  const selected = state.jobs.find((job) => job.id === selectedId) ?? null;
  const queue = useMemo(
    () =>
      state.jobs
        .filter((job) => job.status === "unassigned")
        .sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.createdMin - b.createdMin),
    [state.jobs],
  );
  const hours = useMemo(() => {
    const labels: number[] = [];
    for (let minute = DAY_START; minute <= DAY_END; minute += 60) labels.push(minute);
    return labels;
  }, []);

  async function autoSchedule() {
    if (running || queue.length === 0) return;
    const started = epochRef.current;
    const plan = planAutoSchedule(state.jobs, techs);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setRunning(true);
    if (reduced) {
      for (const step of plan.steps) {
        if (epochRef.current !== started) break;
        await placeStep(step.jobId, step.placement);
      }
      setRunning(false);
      return;
    }
    for (const step of plan.steps) {
      if (epochRef.current !== started) break;
      await wait(280);
      if (epochRef.current !== started) break;
      await placeStep(step.jobId, step.placement);
    }
    setRunning(false);
  }

  function onDropTimeline(event: React.DragEvent<HTMLDivElement>, techId: string) {
    event.preventDefault();
    setDropTech(null);
    const jobId = event.dataTransfer.getData("text/plain");
    if (!jobId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minute = DAY_START + (event.clientX - rect.left) / PX_PER_MIN;
    void move(jobId, techId, minute);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-gulf-deep">Dispatch</h1>
          <p className="mt-1 text-sm text-ink-soft">Demo clock 9:42 AM. Drag a job onto a tech, or auto-schedule the queue.</p>
        </div>
        <button
          type="button"
          data-testid="auto-schedule"
          onClick={() => void autoSchedule()}
          disabled={running || queue.length === 0}
          className="rounded-full bg-gulf px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {running ? "Scheduling…" : queue.length === 0 ? "Day is fully scheduled" : "Auto-schedule the day"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs text-ink-soft">
        <Legend swatch="bg-[#e7f5f2]" label="HVAC" />
        <Legend swatch="bg-[#e8eef7]" label="Plumbing" />
        <Legend swatch="bg-[#fbf4df]" label="Electrical" />
        <span className="inline-flex items-center gap-1"><span className="h-3 w-0.5 bg-coral" /> Now 9:42</span>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <section
          className="rounded-3xl border border-line bg-foam p-3"
          data-unassigned="true"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const jobId = event.dataTransfer.getData("text/plain");
            if (jobId) void move(jobId, null, null);
          }}
        >
          <h2 className="px-1 text-sm font-semibold">Unassigned · {queue.length}</h2>
          <div className="mt-2 flex gap-2 overflow-x-auto xl:flex-col xl:overflow-visible">
            {queue.length === 0 ? (
              <p className="px-1 py-6 text-sm text-ink-soft">Queue clear. The day is covered.</p>
            ) : (
              queue.map((job) => (
                <article
                  key={job.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", job.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  className="min-w-[230px] rounded-2xl border border-line bg-sand/50 p-3 xl:min-w-0"
                  data-job-id={job.id}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{job.customerName}</p>
                    <UrgencyPill urgency={job.urgency} />
                  </div>
                  <p className="mt-1 text-sm text-ink-soft">{job.issue}</p>
                  <p className="text-xs text-ink-soft">{job.city} · {job.durationMin} min</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button type="button" className="text-xs font-semibold text-gulf" onClick={() => setSelectedId(job.id)}>
                      Details
                    </button>
                    <label className="text-xs text-ink-soft">
                      <span className="sr-only">Assign {job.customerName}</span>
                      <select
                        className="rounded-lg border border-line bg-white px-2 py-1"
                        defaultValue=""
                        onChange={(event) => {
                          const techId = event.target.value;
                          event.target.value = "";
                          if (techId) void move(job.id, techId, DEMO_NOW);
                        }}
                      >
                        <option value="">Assign…</option>
                        {techs.map((tech) => (
                          <option key={tech.id} value={tech.id}>
                            {tech.first}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>

        <div className="overflow-x-auto rounded-3xl border border-line bg-foam" data-testid="dispatch-board">
          <div className="relative" style={{ width: LABEL_W + TIMELINE_W }}>
            <div className="flex border-b border-line">
              <div className="sticky left-0 z-20 flex w-[188px] items-end bg-foam px-3 py-2 text-xs font-semibold text-ink-soft">Tech</div>
              <div className="relative h-9" style={{ width: TIMELINE_W }}>
                {hours.map((minute) => (
                  <span
                    key={minute}
                    className="absolute top-2 text-[11px] text-ink-soft"
                    style={{ left: (minute - DAY_START) * PX_PER_MIN }}
                  >
                    {formatTime(minute).replace(":00", "")}
                  </span>
                ))}
              </div>
            </div>
            <div
              className="now-line"
              style={{ left: LABEL_W + (DEMO_NOW - DAY_START) * PX_PER_MIN }}
              aria-hidden
            />
            {techs.map((tech) => {
              const jobs = state.jobs.filter((job) => job.techId === tech.id && job.startMin !== null && job.status !== "unassigned");
              return (
                <div key={tech.id} className="flex border-b border-line/80 last:border-b-0">
                  <div className="sticky left-0 z-20 w-[188px] bg-foam px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-full text-xs font-bold text-white" style={{ background: tech.color }}>
                        {tech.first.slice(0, 1)}
                      </span>
                      <span>
                        <span className="block text-sm font-semibold">{tech.first}</span>
                        <span className="block text-[11px] text-ink-soft">{tech.certifications[0]}</span>
                      </span>
                    </div>
                  </div>
                  <div
                    className={`timeline-row relative h-[76px] ${dropTech === tech.id ? "drop-target" : ""}`}
                    style={{ width: TIMELINE_W }}
                    data-timeline={tech.id}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDropTech(tech.id);
                    }}
                    onDragLeave={() => setDropTech((current) => (current === tech.id ? null : current))}
                    onDrop={(event) => onDropTimeline(event, tech.id)}
                  >
                    {hours.map((minute) => (
                      <span
                        key={minute}
                        className="absolute inset-y-0 border-l border-line/70"
                        style={{ left: (minute - DAY_START) * PX_PER_MIN }}
                      />
                    ))}
                    {jobs.map((job) => (
                      <button
                        key={job.id}
                        type="button"
                        draggable
                        data-job-id={job.id}
                        data-trade={job.trade}
                        data-status={job.status}
                        data-urgency={job.urgency}
                        className="job-block"
                        style={{
                          left: ((job.startMin ?? DAY_START) - DAY_START) * PX_PER_MIN,
                          width: Math.max(job.durationMin * PX_PER_MIN - 6, 72),
                        }}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", job.id);
                          event.dataTransfer.effectAllowed = "move";
                        }}
                        onClick={() => setSelectedId(job.id)}
                      >
                        <span className="block truncate text-xs font-semibold">{job.customerName}</span>
                        <span className="block truncate text-[10px] opacity-80">
                          {formatTime(job.startMin ?? 0)} · {STATUS_LABEL[job.status]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {selected ? (
        <JobDrawer
          job={selected}
          onClose={() => setSelectedId(null)}
          onStatus={(status) => void setJobStatus(selected.id, status)}
          onMove={(techId) => void move(selected.id, techId, selected.startMin ?? DEMO_NOW)}
        />
      ) : null}
    </div>
  );
}

function JobDrawer({
  job,
  onClose,
  onStatus,
  onMove,
}: {
  job: Job;
  onClose: () => void;
  onStatus: (status: JobStatus) => void;
  onMove: (techId: string | null) => void;
}) {
  const { techs } = useDemo();
  const tech = techById(job.techId);
  const statuses: JobStatus[] = ["unassigned", "scheduled", "en_route", "on_site", "done"];
  return (
    <aside className="fixed inset-x-3 bottom-3 z-40 rounded-3xl border border-line bg-foam p-4 shadow-xl lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[380px]" role="dialog" aria-label={`${job.customerName} job`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Sample customer</p>
          <h2 className="font-display text-2xl text-gulf-deep">{job.customerName}</h2>
        </div>
        <button type="button" onClick={onClose} className="rounded-full bg-sand px-3 py-1 text-sm font-semibold">
          Close
        </button>
      </div>
      <p className="mt-2 text-sm">{job.issue}</p>
      <p className="text-sm text-ink-soft">
        {job.address}, {job.city}
      </p>
      <p className="text-sm text-ink-soft">{job.phone} · {job.email}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <StatusPill status={job.status} />
        <TradePill trade={job.trade} />
        <UrgencyPill urgency={job.urgency} />
      </div>
      <p className="mt-3 text-sm">
        {job.startMin != null ? formatRange(job.startMin, job.durationMin) : "No window yet"}
        {tech ? ` · ${tech.name}` : ""}
      </p>
      <p className="mt-2 rounded-2xl bg-sand px-3 py-2 text-sm">{job.assignmentReason ?? "Not assigned yet."}</p>
      <p className="mt-2 text-xs text-ink-soft">Source · {SOURCE_LABEL[job.source]}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {statuses.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => onStatus(status)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${job.status === status ? "bg-gulf-deep text-white" : "bg-sand"}`}
          >
            {STATUS_LABEL[status]}
          </button>
        ))}
      </div>
      <label className="mt-3 grid gap-1 text-xs font-semibold">
        Move to
        <select
          className="rounded-xl border border-line px-2 py-2 font-normal"
          value={job.techId ?? ""}
          onChange={(event) => onMove(event.target.value || null)}
        >
          <option value="">Unassigned queue</option>
          {techs.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
    </aside>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded-sm border border-line ${swatch}`} />
      {label}
    </span>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
