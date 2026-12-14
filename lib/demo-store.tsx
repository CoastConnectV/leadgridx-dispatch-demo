"use client";

import { planRouteOrder } from "@/lib/assign";
import { STORAGE_KEY } from "@/lib/constants";
import {
  applyRoute,
  applyStatus,
  bookIntake,
  commitPlacement,
  moveJob,
  type Intake,
  type Mutation,
} from "@/lib/intake";
import { createSeed } from "@/lib/seed";
import { deliverSms } from "@/lib/sms-transport";
import { TECHS } from "@/lib/techs";
import type { DemoState, JobStatus } from "@/lib/types";
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from "react";

type DemoContextValue = {
  state: DemoState;
  techs: typeof TECHS;
  epoch: number;
  flash: string | null;
  book: (input: Intake) => Promise<Mutation>;
  placeStep: (jobId: string, placement: Parameters<typeof commitPlacement>[2]) => Promise<Mutation>;
  setJobStatus: (jobId: string, status: JobStatus) => Promise<Mutation>;
  move: (jobId: string, techId: string | null, targetMin: number | null) => Promise<Mutation>;
  reorderRoute: (techId: string) => Promise<Mutation | null>;
  reset: () => void;
};

const DemoContext = createContext<DemoContextValue | null>(null);
const SERVER_STATE = createSeed();
const listeners = new Set<() => void>();
let clientSnapshot = SERVER_STATE;
let clientReady = false;

function isDemoState(value: unknown): value is DemoState {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<DemoState>;
  return record.version === 1 && Array.isArray(record.jobs) && Array.isArray(record.messages) && Array.isArray(record.calls);
}

function readStored(): DemoState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isDemoState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function getServerSnapshot(): DemoState {
  return SERVER_STATE;
}

function getClientSnapshot(): DemoState {
  if (!clientReady) {
    clientReady = true;
    clientSnapshot = readStored() ?? SERVER_STATE;
  }
  return clientSnapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(next: DemoState) {
  clientSnapshot = next;
  clientReady = true;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* The sample day still lives in memory if storage is full. */
  }
  listeners.forEach((listener) => listener());
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const [epoch, setEpoch] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);

  const notify = useCallback((text: string) => {
    setFlash(text);
    window.setTimeout(() => {
      setFlash((current) => (current === text ? null : current));
    }, 4800);
  }, []);

  const commit = useCallback(
    async (mutation: Mutation) => {
      emit(mutation.state);
      if (mutation.flash) notify(mutation.flash);
      for (const effect of mutation.effects) {
        const result = await deliverSms({ to: effect.to, body: effect.body });
        if (result.mode !== "twilio") continue;
        const current = getClientSnapshot();
        emit({
          ...current,
          messages: current.messages.map((message) =>
            message.id === effect.messageId
              ? { ...message, status: result.status === "sent" ? "sent" : "failed" }
              : message,
          ),
        });
        if (result.status === "failed") notify(result.error);
      }
      return mutation;
    },
    [notify],
  );

  const book = useCallback((input: Intake) => commit(bookIntake(getClientSnapshot(), input)), [commit]);
  const placeStep = useCallback(
    (jobId: string, placement: Parameters<typeof commitPlacement>[2]) =>
      commit(commitPlacement(getClientSnapshot(), jobId, placement)),
    [commit],
  );
  const setJobStatus = useCallback(
    (jobId: string, status: JobStatus) => commit(applyStatus(getClientSnapshot(), jobId, status)),
    [commit],
  );
  const move = useCallback(
    (jobId: string, techId: string | null, targetMin: number | null) =>
      commit(moveJob(getClientSnapshot(), jobId, techId, targetMin)),
    [commit],
  );
  const reorderRoute = useCallback(
    async (techId: string) => {
      const updates = planRouteOrder(techId, getClientSnapshot().jobs);
      if (updates === null) {
        notify("There isn't an open stretch long enough to reorder that route.");
        return null;
      }
      if (updates.length === 0) {
        notify("Those stops are already in drive order.");
        return null;
      }
      return commit(applyRoute(getClientSnapshot(), techId, updates));
    },
    [commit, notify],
  );
  const reset = useCallback(() => {
    emit(createSeed());
    setEpoch((value) => value + 1);
    notify("Demo reset to the 9:42 AM sample day.");
  }, [notify]);

  const value = useMemo<DemoContextValue>(
    () => ({ state, techs: TECHS, epoch, flash, book, placeStep, setJobStatus, move, reorderRoute, reset }),
    [state, epoch, flash, book, placeStep, setJobStatus, move, reorderRoute, reset],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoContextValue {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo must be used within DemoProvider");
  return value;
}
