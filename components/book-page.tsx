"use client";

import { StatusPill } from "@/components/bits";
import { CITIES, pointNear } from "@/lib/constants";
import { useDemo } from "@/lib/demo-store";
import { formatRange } from "@/lib/format";
import { previewPlacement, type Intake } from "@/lib/intake";
import { TRADE_LABEL } from "@/lib/labels";
import { CALL_SCENARIOS, MISSED_CALL, tradeName, urgencyName, type CheckName, type Scenario, type ScriptLine } from "@/lib/scenarios";
import { techById } from "@/lib/techs";
import type { Job, PreferredWindow, Trade, Urgency } from "@/lib/types";
import { useEffect, useRef, useState } from "react";

const CHECKS: { id: CheckName; label: string }[] = [
  { id: "issue", label: "Issue" },
  { id: "urgency", label: "Urgency" },
  { id: "address", label: "Address" },
  { id: "window", label: "Window" },
  { id: "booked", label: "Booked" },
];

const EMPTY_CHECKS: Record<CheckName, boolean> = {
  issue: false,
  urgency: false,
  address: false,
  window: false,
  booked: false,
};

export function BookPage() {
  const { state, book, epoch } = useDemo();
  const [scenarioId, setScenarioId] = useState(CALL_SCENARIOS[0].id);
  const [lines, setLines] = useState<ScriptLine[]>([]);
  const [checks, setChecks] = useState(EMPTY_CHECKS);
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<"call" | "sms">("call");
  const [result, setResult] = useState<Job | null>(null);
  const [webLead, setWebLead] = useState<Job | null>(null);
  const token = useRef(0);
  const epochRef = useRef(epoch);
  const jobs = state.jobs;

  useEffect(() => {
    if (epochRef.current === epoch) return;
    epochRef.current = epoch;
    token.current += 1;
    setLines([]);
    setChecks(EMPTY_CHECKS);
    setPlaying(false);
    setResult(null);
    setWebLead(null);
  }, [epoch]);

  async function runScenario(scenario: Scenario) {
    if (playing) return;
    if (jobs.some((job) => job.phone === scenario.intake.phone)) {
      setLines([
        {
          speaker: "system",
          text: `${scenario.intake.customerName} is already on the board. Pick another scenario or reset the demo.`,
        },
      ]);
      return;
    }
    const run = ++token.current;
    setMode(scenario.mode);
    setPlaying(true);
    setResult(null);
    setLines([]);
    setChecks(EMPTY_CHECKS);
    const preview = previewPlacement({ ...scenario.intake, responseSeconds: scenario.responseSeconds }, jobs);
    const tech = preview ? techById(preview.techId) : undefined;
    const slot = preview
      ? {
          tech: tech?.first ?? "A tech",
          window: formatRange(preview.startMin, scenario.intake.durationMin),
          reason: preview.reason,
        }
      : null;
    const built = scenario.build(slot);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const line of built.lines) {
      if (token.current !== run) return;
      if (!reduced) await wait(line.speaker === "system" ? 650 : 1050);
      if (token.current !== run) return;
      setLines((current) => [...current, line]);
      if (line.check) setChecks((current) => ({ ...current, [line.check!]: true }));
    }
    if (token.current !== run) return;
    const mutation = await book({
      ...scenario.intake,
      responseSeconds: scenario.responseSeconds,
      preface: built.preface,
      call: built.call,
    });
    if (token.current !== run) return;
    const job = mutation.state.jobs.find((item) => item.id === mutation.jobId) ?? null;
    setResult(job);
    setChecks((current) => ({ ...current, booked: true }));
    const sameWindow = job?.startMin != null && preview && job.startMin === preview.startMin && job.techId === preview.techId;
    const summary = job?.assignmentReason ?? "Saved to the unassigned queue.";
    const windowText = job?.startMin != null ? formatRange(job.startMin, job.durationMin) : "queue";
    setLines((current) => [
      ...current,
      {
        speaker: "system",
        text: sameWindow || !job?.startMin ? `${windowText}. ${summary}` : `Window updated to ${windowText}. ${summary}`,
        check: "booked",
      },
    ]);
    setPlaying(false);
  }

  const scenario = CALL_SCENARIOS.find((item) => item.id === scenarioId) ?? CALL_SCENARIOS[0];

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <section className="order-2 xl:order-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">What the homeowner sees</p>
        <CustomerWidget
          onBook={async (intake) => {
            const mutation = await book(intake);
            const job = mutation.state.jobs.find((item) => item.id === mutation.jobId) ?? null;
            setWebLead(job);
            return job;
          }}
        />
      </section>
      <section className="order-1 xl:order-2" data-testid="ai-panel">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">What the office sees</p>
        <div className="mt-2 rounded-3xl border border-line bg-foam p-4 shadow-sm lg:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl text-gulf-deep">AI receptionist</h1>
              <p className="mt-1 text-sm text-ink-soft">Scripted call. It qualifies the job, then books a real slot on this board.</p>
            </div>
            <span className="rounded-full bg-lagoon px-3 py-1 text-xs font-semibold text-gulf-deep">Sample transcript</span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Call scenarios">
            {CALL_SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScenarioId(item.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${scenarioId === item.id ? "bg-gulf-deep text-white" : "bg-sand text-ink"}`}
                aria-pressed={scenarioId === item.id}
              >
                {item.title}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="play-call"
              disabled={playing}
              onClick={() => runScenario(scenario)}
              className="rounded-full bg-coral px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {playing && mode === "call" ? "On the call…" : "Play incoming call"}
            </button>
            <button
              type="button"
              data-testid="play-missed"
              disabled={playing}
              onClick={() => runScenario(MISSED_CALL)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {playing && mode === "sms" ? "Texting…" : "Play missed-call recovery"}
            </button>
          </div>

          <ol className="mt-4 grid grid-cols-5 gap-2">
            {CHECKS.map((check) => (
              <li key={check.id} className={`rounded-xl px-2 py-2 text-center text-[11px] font-semibold ${checks[check.id] ? "bg-lagoon text-gulf-deep" : "bg-sand text-ink-soft"}`}>
                {checks[check.id] ? "✓ " : ""}
                {check.label}
              </li>
            ))}
          </ol>

          {result?.assignmentReason ? (
            <div className="mt-4 rounded-2xl bg-gulf-deep px-4 py-3 text-sand" data-testid="assignment-reason">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sun">Why this tech</p>
              <p className="mt-1 text-sm">{result.assignmentReason}</p>
            </div>
          ) : null}

          {webLead ? (
            <div className="mt-4 rounded-2xl border border-line bg-sand/60 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">Web lead just qualified</p>
              <p className="mt-1 text-sm font-semibold">{webLead.customerName}</p>
              <p className="mt-1 text-sm text-ink-soft">{webLead.assignmentReason ?? "Waiting in the queue."}</p>
            </div>
          ) : null}

          <div className="mt-4 max-h-[440px] space-y-3 overflow-y-auto pr-1" aria-live="polite">
            {lines.length === 0 ? (
              <p className="rounded-2xl bg-sand px-4 py-6 text-sm text-ink-soft">
                Press play. The next sample is <span className="font-semibold text-ink">{scenario.title}</span>. The missed-call button is the text-back story already seeded with Camille Brooks.
              </p>
            ) : (
              lines.map((line, index) => <Bubble key={`${line.text}-${index}`} line={line} sms={mode === "sms"} />)
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Bubble({ line, sms }: { line: ScriptLine; sms: boolean }) {
  if (line.speaker === "system") {
    return <p className="rounded-xl bg-sand px-3 py-2 text-center text-xs font-medium text-ink-soft">{line.text}</p>;
  }
  const ai = line.speaker === "ai";
  const label = sms ? (ai ? "Shop" : "Customer") : ai ? "Assistant" : "Caller";
  return (
    <div className={`max-w-[95%] rounded-2xl px-3 py-2 text-sm ${ai ? "bg-gulf-deep text-sand" : "ml-auto bg-sand text-ink"}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-wide ${ai ? "text-sun" : "text-ink-soft"}`}>{label}</p>
      <p className="mt-1">{line.text}</p>
    </div>
  );
}

function CustomerWidget({ onBook }: { onBook: (intake: Intake) => Promise<Job | null> }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState<(typeof CITIES)[number]>("Gulf Breeze");
  const [trade, setTrade] = useState<Trade>("hvac");
  const [issue, setIssue] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("soon");
  const [preferred, setPreferred] = useState<PreferredWindow>("first");
  const [error, setError] = useState("");
  const [booked, setBooked] = useState<Job | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !phone.trim() || !address.trim() || !issue.trim()) {
      setError("Name, phone, address, and the problem are required.");
      return;
    }
    setError("");
    setPending(true);
    const point = pointNear(city, `${address}${name}`);
    const job = await onBook({
      customerName: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      city,
      lat: point.lat,
      lng: point.lng,
      trade,
      issue: issue.trim(),
      urgency,
      durationMin: urgency === "emergency" ? 90 : 60,
      preferred,
      source: "web_booking",
    });
    setPending(false);
    setBooked(job);
  }

  return (
    <div className="mt-2 overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-line bg-sand px-4 py-2 text-xs text-ink-soft">
        <span className="h-2.5 w-2.5 rounded-full bg-[#e7c1b6]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#ead7a4]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#b7d7cf]" />
        <span className="ml-2 truncate">gulfbreezecomfort.example/book</span>
      </div>
      <div className="bg-gulf-deep px-5 py-5 text-sand">
        <p className="font-display text-3xl text-white">Gulf Breeze Comfort Air</p>
        <p className="mt-1 text-sm text-sand/80">Heating, cooling, and plumbing. Pensacola to Destin.</p>
      </div>
      {booked ? (
        <div className="space-y-3 px-5 py-5">
          <p className="text-sm font-semibold text-gulf">Request received. This is sample data and stays in the demo.</p>
          <p className="font-display text-2xl text-gulf-deep">{booked.customerName}</p>
          <p className="text-sm">
            {booked.startMin != null
              ? `${formatRange(booked.startMin, booked.durationMin)} · ${techById(booked.techId)?.name ?? "Dispatch queue"}`
              : "A dispatcher still needs to place this one."}
          </p>
          <StatusPill status={booked.status} />
          <p className="text-sm text-ink-soft">{booked.assignmentReason}</p>
          <button type="button" className="text-sm font-semibold text-gulf" onClick={() => setBooked(null)}>
            Book another
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-3 px-5 py-5">
          <h2 className="font-display text-2xl text-gulf-deep">Book service</h2>
          <Field label="Name" value={name} onChange={setName} placeholder="Jordan Hale" />
          <Field label="Mobile" value={phone} onChange={setPhone} placeholder="(850) 555-0100" />
          <Field label="Street address" value={address} onChange={setAddress} placeholder="100 Sample Street" />
          <label className="grid gap-1 text-sm font-semibold">
            City
            <select className="rounded-xl border border-line bg-white px-3 py-2 font-normal" value={city} onChange={(event) => setCity(event.target.value as (typeof CITIES)[number])}>
              {CITIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Trade" value={trade} onChange={(value) => setTrade(value as Trade)} options={["hvac", "plumbing", "electrical"]} display={(value) => TRADE_LABEL[value as Trade]} />
            <Select label="Urgency" value={urgency} onChange={(value) => setUrgency(value as Urgency)} options={["routine", "soon", "emergency"]} display={(value) => urgencyName(value as Urgency)} />
          </div>
          <Select
            label="Preferred window"
            value={preferred}
            onChange={(value) => setPreferred(value as PreferredWindow)}
            options={["first", "morning", "afternoon"]}
            display={(value) => (value === "first" ? "First available" : value === "morning" ? "Morning" : "Afternoon")}
          />
          <label className="grid gap-1 text-sm font-semibold">
            What&apos;s going on?
            <textarea className="min-h-20 rounded-xl border border-line px-3 py-2 font-normal" value={issue} onChange={(event) => setIssue(event.target.value)} placeholder="Warm air, slow drain, dead outlet…" />
          </label>
          {error ? <p className="text-sm text-coral">{error}</p> : null}
          <button type="submit" disabled={pending} className="rounded-full bg-sun px-4 py-2.5 text-sm font-semibold text-ink disabled:opacity-60">
            {pending ? "Sending…" : "Request service"}
          </button>
          <p className="text-xs text-ink-soft">
            Submits into the sample board on this browser. No text leaves the demo. A {tradeName(trade)} job is assigned with the same rules as a phone call.
          </p>
        </form>
      )}
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      {label}
      <input className="rounded-xl border border-line px-3 py-2 font-normal" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  display,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  display: (value: string) => string;
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      {label}
      <select className="rounded-xl border border-line bg-white px-3 py-2 font-normal" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {display(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
