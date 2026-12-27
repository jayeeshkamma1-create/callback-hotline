# The Callback Hotline 📞

A voice-AI reservation hotline for **Café Verlaine** — Twilio Voice AI Hackathon, Track 1.
Call the number, talk like a human, get a table. No menus, no hold music, no "please listen
carefully as our options have changed." Just Marisol, a warm host who books, looks up, and
cancels reservations in natural conversation.

**Twilio handles the voice** (speech recognition, text-to-speech, turn-taking).
**We bring the brain**: an LLM agent with three tools — `book_table`, `find_reservation`,
`cancel_reservation` — over a pure booking engine with real capacity limits.

## Status

- [x] Booking engine (capacity, opening hours, evening-time normalization, lookup, cancel) — tested
- [x] LLM agent loop (tool calling, in-character host prompt) — tested with a scripted LLM
- [x] Twilio wiring: Express `/voice` webhook → Conversation Relay WebSocket at `/websocket`, message loop handled — 11/11 tests pass
- [ ] Phone number provisioning + judge dial-in (needs your Twilio account — see below)
- [ ] Demo video (<3 min, live call in first 10s)

## Run

```bash
npm test        # self-check, no keys needed
npm start       # http webhook + websocket on :3000 (set PORT to override)
```

## Connect a real phone number

1. Get a public `wss://` endpoint for `/websocket` (ngrok, Cloudflare Tunnel, or any public host) and set `PUBLIC_WS_URL` to it, e.g. `wss://abc.ngrok.io/websocket`.
2. Set `ANTHROPIC_API_KEY` so Marisol can actually talk (see `.env.example`).
3. `npm start` — the server listens on `:3000` by default.
4. In Twilio Console, point your voice number's webhook at `https://<your-host>/voice` (HTTP POST). Twilio answers with Conversation Relay and the call flows straight to Marisol — no menus, no hold music.

Judges can dial the number directly, or you can trigger an outbound call from the Twilio console/API — both satisfy the "dial-in or hosted outbound trigger" requirement.

## Design doc

See [docs/design.md](docs/design.md).

## License

MIT — see [LICENSE](LICENSE).
