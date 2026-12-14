/**
 * Customer texts go through this adapter.
 *
 * Demo default: messages are marked simulated and stored in the in-browser outbox.
 * Nothing is sent, and no credentials are read.
 *
 * Real Twilio:
 *   NEXT_PUBLIC_SMS_PROVIDER=twilio
 *   SMS_PROVIDER=twilio
 *   TWILIO_ACCOUNT_SID
 *   TWILIO_AUTH_TOKEN
 *   TWILIO_FROM_NUMBER
 * With the public flag set, the browser posts to /api/sms, and that route
 * performs the Twilio request. If the flag is on but the keys are missing,
 * the route returns 503 and the outbox records a failure.
 */

export type SmsDelivery = {
  to: string;
  body: string;
};

export type SmsDeliveryResult =
  | { mode: "simulated"; status: "simulated" }
  | { mode: "twilio"; status: "sent"; sid: string }
  | { mode: "twilio"; status: "failed"; error: string };

export function smsProvider(): "simulated" | "twilio" {
  return process.env.NEXT_PUBLIC_SMS_PROVIDER === "twilio" ? "twilio" : "simulated";
}

export async function deliverSms(message: SmsDelivery): Promise<SmsDeliveryResult> {
  if (smsProvider() !== "twilio") {
    return { mode: "simulated", status: "simulated" };
  }

  try {
    const response = await fetch("/api/sms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
    const payload = (await response.json()) as { sid?: string; error?: string };
    if (!response.ok || !payload.sid) {
      return { mode: "twilio", status: "failed", error: payload.error ?? "Twilio did not accept the text." };
    }
    return { mode: "twilio", status: "sent", sid: payload.sid };
  } catch {
    return { mode: "twilio", status: "failed", error: "The text could not reach the SMS route." };
  }
}
