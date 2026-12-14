"use client";

import { StatusPill } from "@/components/bits";
import { useDemo } from "@/lib/demo-store";
import { formatRange } from "@/lib/format";
import { techRoute } from "@/lib/metrics";
import type { Job, JobStatus } from "@/lib/types";
import { useState } from "react";

export function TechView() {
  const { state, techs, setJobStatus } = useDemo();
  const [techId, setTechId] = useState(techs[0].id);
  const tech = techs.find((item) => item.id === techId) ?? techs[0];
  const jobs = state.jobs
    .filter((job) => job.techId === tech.id && job.status !== "unassigned")
    .sort((a, b) => (a.startMin ?? 0) - (b.startMin ?? 0));
  const route = techRoute(tech.id, state.jobs);
  const focus = jobs.find((job) => job.status !== "done") ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-gulf-deep">Tech phone</h1>
          <p className="mt-1 text-sm text-ink-soft">The view a technician gets. Status buttons send the matching sample text.</p>
        </div>
        <label className="text-sm font-semibold">
          <span className="mr-2 text-ink-soft">Showing</span>
          <select className="rounded-full border border-line bg-foam px-3 py-2" value={tech.id} onChange={(event) => setTechId(event.target.value)}>
            {techs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mx-auto w-full max-w-[420px] rounded-[2rem] border border-ink/15 bg-ink p-2 shadow-xl max-lg:border-0 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none">
        <div className="overflow-hidden rounded-[1.5rem] bg-sand max-lg:rounded-3xl max-lg:border max-lg:border-line">
          <header className="bg-gulf-deep px-4 py-4 text-sand">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sun">{tech.first}&apos;s run</p>
            <p className="font-display text-3xl text-white">{jobs.length} stops</p>
            <p className="text-xs text-sand/75">
              {route.savedMin > 0 ? `${route.savedMin} min still available if dispatch reorders the rest.` : "Remaining stops are already in drive order."}
            </p>
          </header>
          <ol className="space-y-3 px-3 py-3">
            {jobs.map((job, index) => (
              <li key={job.id} className={`rounded-2xl bg-foam p-3 ${focus?.id === job.id ? "ring-2 ring-gulf" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">
                    {index + 1}. {job.customerName}
                  </p>
                  <StatusPill status={job.status} />
                </div>
                <p className="mt-1 text-sm">{job.issue}</p>
                <p className="text-sm text-ink-soft">
                  {job.address}, {job.city}
                </p>
                <p className="text-xs text-ink-soft">{job.startMin != null ? formatRange(job.startMin, job.durationMin) : "Unscheduled"}</p>
                {focus?.id === job.id ? <Actions job={job} onStatus={(status) => void setJobStatus(job.id, status)} /> : null}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function Actions({ job, onStatus }: { job: Job; onStatus: (status: JobStatus) => void }) {
  if (job.status === "done") return <p className="mt-3 text-sm text-ink-soft">Wrapped. The review text is in the outbox.</p>;
  const next: { status: JobStatus; label: string; note: string; testId?: string } =
    job.status === "en_route"
      ? { status: "on_site", label: "On site", note: "No new text. The customer already has the ETA." }
      : job.status === "on_site"
        ? { status: "done", label: "Mark done", note: "Queues a review request." }
        : { status: "en_route", label: "En route", note: "Sends an on-the-way text with ETA.", testId: "mark-en-route" };
  return (
    <div className="mt-3">
      <button type="button" data-testid={next.testId} onClick={() => onStatus(next.status)} className="w-full rounded-full bg-gulf px-3 py-2.5 text-sm font-semibold text-white">
        {next.label}
      </button>
      <p className="mt-2 text-xs text-ink-soft">{next.note}</p>
    </div>
  );
}
