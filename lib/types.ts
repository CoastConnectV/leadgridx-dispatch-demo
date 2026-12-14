export type Trade = "hvac" | "plumbing" | "electrical";

export type Urgency = "routine" | "soon" | "emergency";

export type JobStatus = "unassigned" | "scheduled" | "en_route" | "on_site" | "done";

export type JobSource =
  | "ai_receptionist"
  | "missed_call_recovery"
  | "web_booking"
  | "phone"
  | "dispatcher";

export type PreferredWindow = "morning" | "afternoon" | "first";

export type Tech = {
  id: string;
  name: string;
  first: string;
  trades: Trade[];
  zones: string[];
  certifications: string[];
  color: string;
  phone: string;
};

export type Job = {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  trade: Trade;
  issue: string;
  urgency: Urgency;
  status: JobStatus;
  techId: string | null;
  startMin: number | null;
  durationMin: number;
  preferred: PreferredWindow;
  source: JobSource;
  assignmentReason: string | null;
  responseSeconds: number | null;
  notified: {
    confirmation: boolean;
    reminder: boolean;
    onMyWay: boolean;
    review: boolean;
  };
  sample: boolean;
  createdMin: number;
};

export type SmsKind =
  | "text_back"
  | "reply"
  | "offer"
  | "confirmation"
  | "reminder"
  | "on_my_way"
  | "review";

export type SmsMessage = {
  id: string;
  seq: number;
  dayOffset: number;
  atMin: number;
  direction: "out" | "in";
  phone: string;
  customerName: string;
  body: string;
  kind: SmsKind;
  status: "simulated" | "sent" | "failed";
  queued: boolean;
  jobId?: string;
  sample: boolean;
};

export type CallKind = "answered" | "missed";

export type CallRecord = {
  id: string;
  customerName: string;
  phone: string;
  dayOffset: number;
  atMin: number;
  kind: CallKind;
  responseSeconds: number;
  recovered: boolean;
  jobId?: string;
  note: string;
};

export type Activity = {
  id: string;
  seq: number;
  dayOffset: number;
  atMin: number;
  text: string;
};

export type DemoState = {
  version: 1;
  jobs: Job[];
  messages: SmsMessage[];
  calls: CallRecord[];
  activity: Activity[];
  seq: number;
};
