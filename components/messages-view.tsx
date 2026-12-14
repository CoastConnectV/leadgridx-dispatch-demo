"use client";

import { useDemo } from "@/lib/demo-store";
import { formatWhen } from "@/lib/format";
import { smsProvider } from "@/lib/sms-transport";
import type { SmsKind, SmsMessage } from "@/lib/types";
import { useMemo, useState } from "react";

const FILTERS: { id: "all" | SmsKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "text_back", label: "Text-back" },
  { id: "confirmation", label: "Confirmation" },
  { id: "reminder", label: "Reminder" },
  { id: "on_my_way", label: "On the way" },
  { id: "review", label: "Review" },
];

const KIND_LABEL: Record<SmsKind, string> = {
  text_back: "Text-back",
  reply: "Reply",
  offer: "Offer",
  confirmation: "Confirmation",
  reminder: "Reminder",
  on_my_way: "On the way",
  review: "Review",
};

export function MessagesView() {
  const { state } = useDemo();
  const provider = smsProvider();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const threads = useMemo(() => groupThreads(state.messages), [state.messages]);
  const visible = threads.filter((thread) => filter === "all" || thread.items.some((item) => item.kind === filter));
  const [selectedPhone, setSelectedPhone] = useState<string | null>("(850) 555-0148");
  const selected = visible.find((thread) => thread.phone === selectedPhone) ?? visible[0] ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-4xl text-gulf-deep">Texts</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Simulated outbox. Booking confirmation, the morning reminder, an on-the-way text with ETA, and a review request after the job is done.
        </p>
      </div>
      <section className="rounded-3xl border border-dashed border-gulf/40 bg-lagoon/60 px-4 py-3 text-sm">
        <p className="font-semibold text-gulf-deep">Transport · {provider === "twilio" ? "Twilio" : "simulated"}</p>
        <p className="mt-1 text-ink-soft">
          Live texts call <code className="rounded bg-white px-1">deliverSms()</code> in <code className="rounded bg-white px-1">lib/sms-transport.ts</code>.
          It posts to <code className="rounded bg-white px-1">/api/sms</code> only when <code className="rounded bg-white px-1">NEXT_PUBLIC_SMS_PROVIDER=twilio</code>.
          The route sends through Twilio when <code className="rounded bg-white px-1">SMS_PROVIDER=twilio</code> and the account keys are set. This demo leaves them unset.
        </p>
      </section>
      <div className="flex gap-2 overflow-x-auto">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${filter === item.id ? "bg-gulf-deep text-white" : "bg-sand"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <ul className="max-h-[280px] space-y-2 overflow-y-auto lg:max-h-[640px]">
          {visible.map((thread) => {
            const last = thread.items[thread.items.length - 1];
            const active = selected?.phone === thread.phone;
            return (
              <li key={thread.phone}>
                <button
                  type="button"
                  onClick={() => setSelectedPhone(thread.phone)}
                  className={`w-full rounded-2xl border px-3 py-3 text-left ${active ? "border-gulf bg-lagoon" : "border-line bg-foam"}`}
                >
                  <span className="block text-sm font-semibold">{thread.customerName}</span>
                  <span className="block truncate text-xs text-ink-soft">{last?.body}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <section className="rounded-3xl border border-line bg-foam p-4" data-testid="sms-thread">
          {selected ? (
            <>
              <h2 className="font-display text-2xl text-gulf-deep">{selected.customerName}</h2>
              <p className="text-sm text-ink-soft">{selected.phone} · sample thread</p>
              <ol className="mt-4 space-y-3">
                {selected.items.map((message) => (
                  <li key={message.id} className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${message.direction === "out" ? "bg-gulf-deep text-sand" : "ml-auto bg-sand text-ink"}`}>
                    <p className={`text-[10px] font-semibold uppercase tracking-wide ${message.direction === "out" ? "text-sun" : "text-ink-soft"}`}>
                      {KIND_LABEL[message.kind]} · {message.queued ? "Queued" : message.status === "simulated" ? "Simulated" : message.status}
                    </p>
                    <p className="mt-1">{message.body}</p>
                    <p className={`mt-1 text-[11px] ${message.direction === "out" ? "text-sand/70" : "text-ink-soft"}`}>
                      {formatWhen(message.dayOffset, message.atMin, message.queued)}
                    </p>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="text-sm text-ink-soft">No texts in this filter.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function groupThreads(messages: SmsMessage[]) {
  const map = new Map<string, SmsMessage[]>();
  for (const message of messages) {
    const list = map.get(message.phone) ?? [];
    list.push(message);
    map.set(message.phone, list);
  }
  return [...map.entries()]
    .map(([phone, items]) => ({
      phone,
      customerName: items[items.length - 1]?.customerName ?? phone,
      items: items.slice().sort((a, b) => a.dayOffset - b.dayOffset || a.atMin - b.atMin || a.seq - b.seq),
    }))
    .sort((a, b) => {
      const lastA = a.items[a.items.length - 1];
      const lastB = b.items[b.items.length - 1];
      return lastB.dayOffset - lastA.dayOffset || lastB.atMin - lastA.atMin || lastB.seq - lastA.seq;
    });
}
