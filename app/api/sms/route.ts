import { NextResponse } from "next/server";

type SmsBody = {
  to?: unknown;
  body?: unknown;
};

/**
 * Twilio plug-in. The demo never calls this unless SMS_PROVIDER=twilio.
 * Missing credentials return 503. The auth token is never written to the response.
 */
export async function POST(request: Request) {
  if (process.env.SMS_PROVIDER !== "twilio") {
    return NextResponse.json(
      {
        error:
          "SMS is in demo mode. Set SMS_PROVIDER=twilio plus TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER.",
      },
      { status: 409 },
    );
  }

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    return NextResponse.json(
      { error: "Twilio credentials are not set on the server." },
      { status: 503 },
    );
  }

  let payload: SmsBody;
  try {
    payload = (await request.json()) as SmsBody;
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  const to = typeof payload.to === "string" ? payload.to.trim() : "";
  const text = typeof payload.body === "string" ? payload.body.trim() : "";
  if (!to || !text) {
    return NextResponse.json({ error: "Both to and body are required." }, { status: 400 });
  }

  const form = new URLSearchParams({ To: to, From: from, Body: text });
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form,
  });

  if (!response.ok) {
    return NextResponse.json({ error: "Twilio refused the message." }, { status: 502 });
  }

  const data = (await response.json()) as { sid?: string };
  if (!data.sid) {
    return NextResponse.json({ error: "Twilio did not return a message id." }, { status: 502 });
  }
  return NextResponse.json({ sid: data.sid });
}
