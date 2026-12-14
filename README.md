# LeadGridX dispatch demo

A screen-share demo for **LeadGridX**, built around a fictional Florida Panhandle shop: **Gulf Breeze Comfort Air** (HVAC and plumbing in Pensacola, Gulf Breeze, Navarre, Fort Walton Beach, and Destin).

Everything runs in the browser. Sample customers use 555 numbers and example.com emails. No API keys, no Twilio account, and no paid services are required. A **Demo by LeadGridX** badge sits in the sidebar and on small screens.

## Run it

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `npm run build` is the production build and needs no extra Vercel config.

**Reset demo** (sidebar, or the link on small screens) restores the sample morning. The demo clock stays at **9:42 AM** so the board does not drift while you talk. Actions are saved in `localStorage` under `leadgridx-demo-v1` until you reset.

## Walk a prospect through it

The logged-in business is Gulf Breeze Comfort Air. Eli is the one sharing the screen.

1. **Today.** Start on the dashboard. Point at jobs on the board, jobs booked by the AI, missed calls recovered, average first response, and drive time still on the table. Those figures are computed from this sample day, not typed in.
2. **Book.** Press **Play incoming call**. The assistant qualifies the issue, urgency, address, and window, then books Tara Bennett with Marcus and shows the reason, in the form `Assigned to Marcus: HVAC certified, Gulf Breeze zone, 5 open slots`. **Play missed-call recovery** is the other story: a missed call, an automatic text-back, a YES, and a job on the board. The left side is the homeowner form their website would embed.
3. **Board.** Ruth Ellison is the heat-pump emergency in the queue. **Auto-schedule the day** places the queue and jumps her ahead of Ben Carter's routine outlet repair. Drag a block onto another tech to override. The reason updates, and a customer who already had a confirmation gets a new text.
4. **Routes.** Priya's remaining stops double back between Destin and Fort Walton Beach. The solid line is nearest-neighbor plus 2-opt. The dashed line is the order the jobs were booked. **Put the board in this order** rewrites her afternoon.
5. **Tech.** Switch to a technician, mark the next stop **En route**, then open **Texts**. The on-the-way message includes an ETA. **On site** does not send another text. **Mark done** queues a review request.
6. **Texts.** The outbox already holds booking confirmations, morning reminders, on-the-way notes, review requests, and Camille Brooks's missed-call thread. New bookings also queue tomorrow's 7:05 AM reminder.

Reset before the next call.

## What is real in the demo, and what is not

| Piece | In this demo |
| --- | --- |
| Assignment | Real rules in `lib/assign.ts`: trade certification, service zone, open slots, current load. Emergencies can bump a routine job that has not started. |
| Routing | Real nearest-neighbor plus 2-opt in `lib/routing.ts`. Drive minutes use straight-line distance with a road factor and 38 mph. Pins are sample coordinates, not geocoded addresses. |
| Map | Leaflet with OpenStreetMap tiles. No API key. |
| Texts | Written to the on-screen outbox through `deliverSms()` in `lib/sms-transport.ts`. |
| State | Seed data plus `localStorage`. Refresh keeps the story. Reset clears it. |

## What needs credentials later

Twilio is the only integration stub. Leave the variables unset and every text stays simulated.

```bash
# .env.example
NEXT_PUBLIC_SMS_PROVIDER=twilio   # browser calls /api/sms
SMS_PROVIDER=twilio               # server actually sends
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM_NUMBER=
```

`app/api/sms/route.ts` is the plug-in. Without `SMS_PROVIDER=twilio` it returns 409 and sends nothing. With the flag on but keys missing, it returns 503. The auth token is never written to the response.

Nothing else is waiting on a key: no maps key, no model key, no database.

## Screenshots

Desktop dispatch, routes, and the AI receptionist:

![Dispatch board on desktop](docs/screenshots/dispatch-desktop.png)

![Routes map on desktop](docs/screenshots/routes-desktop.png)

![AI booking panel on desktop](docs/screenshots/booking-desktop.png)

The same three on a phone:

![Dispatch board on a phone](docs/screenshots/dispatch-mobile.png)

![Routes map on a phone](docs/screenshots/routes-mobile.png)

![AI booking panel on a phone](docs/screenshots/booking-mobile.png)

## Stack

Next.js (App Router) and TypeScript, Tailwind CSS, Leaflet. Pages are static. The SMS route is the only server handler, and the demo does not call it.
