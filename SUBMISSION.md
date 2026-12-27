# Twilio Voice AI Hackathon — Submission: The Callback Hotline

**Track:** 1 — booking hotline
**Repo:** https://github.com/jayeeshkamma1-create/callback-hotline
**License:** MIT

## What it does

The Callback Hotline is a voice-AI reservation hotline for **Café Verlaine**, a fictional 20-seat restaurant. Callers dial one number and talk to **Marisol**, a warm, quick-witted host who takes bookings, looks up existing reservations, and cancels them — all in natural conversation. There are no IVR menus, no hold music, and no "please listen carefully as our options have changed." Just a human-sounding host on a live phone line.

Marisol handles:
- **Booking** — name, date, time, party size, read-back confirmation
- **Lookup** — by confirmation ID or caller phone
- **Cancellation** — by confirmation ID

She enforces real constraints: opening hours 5pm–10pm, 30-minute seatings, evening-time normalization ("7:00" → 19:00), past-date rejection, party sizes 1–20, and hard capacity limits (20 seats). She stays in character for off-script questions (directions, the chef, the weather) and glitches gracefully ("Sorry, my line glitched — say that again?").

## Who it's for

Anyone who calls a restaurant and wants to talk to a person instead of a phone tree — and hackathon judges, who can dial the number themselves or receive a hosted outbound call to hear a live voice agent in action.

## How it uses Twilio

Twilio owns the entire voice layer:
- **Speech recognition & text-to-speech** — Twilio Conversation Relay transcribes the caller's speech and speaks Marisol's replies; we never touch audio.
- **`/voice` webhook** (Express) — Twilio POSTs here when the call arrives; we answer with TwiML `<Connect><ConversationRelay url="wss://…" welcomeGreeting="…"/>`, which hands the media stream to the relay.
- **`/websocket`** — a `ws` WebSocket server speaks the Conversation Relay protocol: `setup` resets per-call history, `utterance` (final transcripts only) feeds the caller's words into the LLM agent loop, `interrupted` clears in-flight state on barge-in, and `close` cleans up.
- **Phone number** — a Twilio voice number points its webhook at `/voice`; judges dial it directly, or an outbound call can be triggered from the Twilio console/API.

The "brain" is a plain-`fetch` loop against the Anthropic Messages API with three tools (`book_table`, `find_reservation`, `cancel_reservation`) over a pure, well-tested booking engine. Twilio does the voice; we bring the conversation.

## Running it

```bash
npm test        # 11 self-checks, no keys needed
npm start       # HTTP webhook + WebSocket on :3000
```

Required env: `PUBLIC_WS_URL` (public `wss://` for `/websocket`), `ANTHROPIC_API_KEY` (live LLM). Point your Twilio number's voice webhook at `https://<your-host>/voice`.
