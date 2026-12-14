import type { Intake, PrefaceLine } from "@/lib/intake";
import { DEMO_NOW } from "@/lib/constants";
import type { Trade, Urgency } from "@/lib/types";

export type CheckName = "issue" | "urgency" | "address" | "window" | "booked";

export type ScriptLine = {
  speaker: "ai" | "customer" | "system";
  text: string;
  check?: CheckName;
};

type Slot = { tech: string; window: string; reason: string } | null;

type Built = {
  lines: ScriptLine[];
  preface: PrefaceLine[];
  call: NonNullable<Intake["call"]>;
};

export type Scenario = {
  id: string;
  mode: "call" | "sms";
  kicker: string;
  title: string;
  intake: Omit<Intake, "preface" | "call" | "responseSeconds">;
  responseSeconds: number;
  build: (slot: Slot) => Built;
};

const tara: Scenario = {
  id: "tara",
  mode: "call",
  kicker: "Incoming call",
  title: "No-cool in Gulf Breeze",
  responseSeconds: 6,
  intake: {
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
  },
  build: (slot) => ({
    lines: [
      { speaker: "system", text: "Incoming call · (850) 555-0194 · Gulf Breeze" },
      { speaker: "customer", text: "Hi — the AC is running but it's blowing warm air. It's already 84 in the house." },
      {
        speaker: "ai",
        text: "I'm the assistant for Gulf Breeze Comfort Air. A system that's running but not cooling is a same-day visit. Is anyone elderly, an infant, or dealing with a medical issue?",
        check: "issue",
      },
      { speaker: "customer", text: "No, just us. It's uncomfortable, not an emergency." },
      {
        speaker: "ai",
        text: "I'll mark it same-day, not a full emergency. What's the service address?",
        check: "urgency",
      },
      { speaker: "customer", text: "418 Shoreline Drive, Gulf Breeze." },
      {
        speaker: "ai",
        text: slot
          ? `Thank you. ${slot.tech} is open ${slot.window}. ${slot.tech} is HVAC-certified and already covers Gulf Breeze. Does that window work?`
          : "Thank you. I'm checking the board for a Gulf Breeze HVAC tech.",
        check: "address",
      },
      { speaker: "customer", text: "Yes, that works." },
      {
        speaker: "ai",
        text: slot
          ? `${slot.tech} is booked. You'll get a confirmation text now, a reminder the morning of the visit, and an on-the-way text with an ETA.`
          : "I'll have a dispatcher confirm the window by text.",
        check: "window",
      },
    ],
    preface: [],
    call: {
      kind: "answered",
      responseSeconds: 6,
      recovered: false,
      note: "AI receptionist qualified a no-cool call and booked it.",
      atMin: DEMO_NOW,
    },
  }),
};

const malik: Scenario = {
  id: "malik",
  mode: "call",
  kicker: "Incoming call",
  title: "Burst pipe in Navarre",
  responseSeconds: 5,
  intake: {
    customerName: "Malik Jordan",
    phone: "(850) 555-0196",
    address: "880 Navarre Court",
    city: "Navarre",
    lat: 30.3994,
    lng: -86.876,
    trade: "plumbing",
    issue: "Supply line burst under the kitchen sink",
    urgency: "emergency",
    durationMin: 90,
    preferred: "first",
    source: "ai_receptionist",
  },
  build: (slot) => ({
    lines: [
      { speaker: "system", text: "Incoming call · (850) 555-0196 · Navarre" },
      { speaker: "customer", text: "There's water pouring out under the kitchen sink. I shut the valve but it's still a mess." },
      {
        speaker: "ai",
        text: "That's an emergency. I'm the assistant for Gulf Breeze Comfort Air. Is the water stopped now, and is anyone injured?",
        check: "issue",
      },
      { speaker: "customer", text: "Valve is closed. Nobody's hurt. I need someone today." },
      {
        speaker: "ai",
        text: "I'm putting this at the front of the queue, ahead of routine work. What's the address?",
        check: "urgency",
      },
      { speaker: "customer", text: "880 Navarre Court, Navarre." },
      {
        speaker: "ai",
        text: slot
          ? `${slot.tech} can take a burst supply line ${slot.window}. ${slot.tech} is plumbing-certified in Navarre. Should I book that?`
          : "I'm looking for the soonest plumber who covers Navarre.",
        check: "address",
      },
      { speaker: "customer", text: "Yes. Please send them." },
      {
        speaker: "ai",
        text: "Booked. You'll get a confirmation text, and an on-the-way text when the tech rolls.",
        check: "window",
      },
    ],
    preface: [],
    call: {
      kind: "answered",
      responseSeconds: 5,
      recovered: false,
      note: "AI receptionist booked a burst-pipe emergency.",
      atMin: DEMO_NOW,
    },
  }),
};

const helen: Scenario = {
  id: "helen",
  mode: "call",
  kicker: "Incoming call",
  title: "Buzzing panel in Pensacola",
  responseSeconds: 7,
  intake: {
    customerName: "Helen Cho",
    phone: "(850) 555-0197",
    address: "15 West Gregory Court",
    city: "Pensacola",
    lat: 30.4272,
    lng: -87.2144,
    trade: "electrical",
    issue: "Panel buzzing, burning smell near the breakers",
    urgency: "emergency",
    durationMin: 75,
    preferred: "first",
    source: "ai_receptionist",
  },
  build: (slot) => ({
    lines: [
      { speaker: "system", text: "Incoming call · (850) 555-0197 · Pensacola" },
      { speaker: "customer", text: "The breaker panel is buzzing and I smell something hot. I turned the main off." },
      {
        speaker: "ai",
        text: "Stay clear of the panel. With the main off and a hot smell, this is an electrical emergency. Is everyone out of that room?",
        check: "issue",
      },
      { speaker: "customer", text: "Yes. We're in the kitchen." },
      { speaker: "ai", text: "Good. I'll jump this ahead of routine calls. What's the service address?", check: "urgency" },
      { speaker: "customer", text: "15 West Gregory Court, Pensacola." },
      {
        speaker: "ai",
        text: slot
          ? `${slot.tech} can be there ${slot.window}. ${slot.tech} is electrical-certified in Pensacola. Book it?`
          : "I'm checking which electrician can roll first.",
        check: "address",
      },
      { speaker: "customer", text: "Book it." },
      { speaker: "ai", text: "You're booked. Confirmation text is going out now.", check: "window" },
    ],
    preface: [],
    call: {
      kind: "answered",
      responseSeconds: 7,
      recovered: false,
      note: "AI receptionist booked a buzzing-panel emergency.",
      atMin: DEMO_NOW,
    },
  }),
};

export const CALL_SCENARIOS: Scenario[] = [tara, malik, helen];

export const MISSED_CALL: Scenario = {
  id: "ivy",
  mode: "sms",
  kicker: "Missed call",
  title: "Auto text-back in Fort Walton Beach",
  responseSeconds: 42,
  intake: {
    customerName: "Ivy Nolan",
    phone: "(850) 555-0177",
    address: "18 Pelican Court",
    city: "Fort Walton Beach",
    lat: 30.4095,
    lng: -86.6224,
    trade: "plumbing",
    issue: "Shower drain is very slow",
    urgency: "soon",
    durationMin: 60,
    preferred: "first",
    source: "missed_call_recovery",
  },
  build: (slot) => {
    const offer = slot
      ? `${slot.tech} can take a slow shower drain ${slot.window} in Fort Walton Beach. Reply YES to book.`
      : "We got your note about the shower drain. A dispatcher will text a window shortly.";
    return {
      lines: [
        { speaker: "system", text: "Missed call · (850) 555-0177 · nobody picked up" },
        {
          speaker: "ai",
          text: "Sorry we missed you — this is Gulf Breeze Comfort Air. Reply 1 for AC or heat, 2 for plumbing, 3 for electrical, or tell us what's going on.",
        },
        { speaker: "customer", text: "2. Shower drain is really slow. Fort Walton Beach, 18 Pelican Court.", check: "issue" },
        { speaker: "ai", text: offer, check: "address" },
        { speaker: "customer", text: "YES", check: "window" },
      ],
      preface: [
        {
          direction: "out",
          kind: "text_back",
          atMin: DEMO_NOW,
          body: "Sorry we missed you — this is Gulf Breeze Comfort Air. Reply 1 for AC or heat, 2 for plumbing, 3 for electrical, or tell us what's going on.",
        },
        {
          direction: "in",
          kind: "reply",
          atMin: DEMO_NOW,
          body: "2. Shower drain is really slow. Fort Walton Beach, 18 Pelican Court.",
        },
        { direction: "out", kind: "offer", atMin: DEMO_NOW, body: offer },
        { direction: "in", kind: "reply", atMin: DEMO_NOW, body: "YES" },
      ],
      call: {
        kind: "missed",
        responseSeconds: 42,
        recovered: true,
        note: "Missed call. Auto text-back booked the drain.",
        atMin: DEMO_NOW,
      },
    };
  },
};

export function tradeName(trade: Trade): string {
  if (trade === "hvac") return "HVAC";
  if (trade === "plumbing") return "plumbing";
  return "electrical";
}

export function urgencyName(urgency: Urgency): string {
  if (urgency === "emergency") return "Emergency";
  if (urgency === "soon") return "Same-day";
  return "Routine";
}
