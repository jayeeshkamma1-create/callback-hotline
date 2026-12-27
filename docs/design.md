# The Callback Hotline — voice-agent booking hotline (Track 1)

Short design, per the rules: approved approach = Track 1, booking hotline that does real work.

**Intent & why.** Hackathon pitch: callers hate menus and hold music. One phone number, natural conversation, books a table. Judges dial it and hear a human-sounding host, not a robot tree. Twilio handles voice; we bring the LLM and the workflow.

**Goals.** Answer a real call; hold natural conversation; book/check/modify/cancel reservations by voice; confirmation read back and confirmable; graceful fallback (repeat, transfer to voicemail note) when the caller drifts off-script.

**Non-goals.** No IVR menus, no hold music, no SMS campaign, no web dashboard, no multi-language. Anti-goal: anything that makes the caller repeat themselves or wait.

**Constraints.** Bring-your-own LLM; Twilio voice layer; phone number for judges (user's Twilio account); public repo with license at top; <3 min demo video; testing access = dial-in number or hosted outbound trigger.

**Stack (my calls).** Node 26 + Express (webhooks) + `ws` (media/relay websocket) + the Anthropic SDK for the LLM (starter kits list OpenAI/Anthropic/Gemini; Anthropic chosen, configurable via `LLM_PROVIDER` env if trivial). Twilio product: Conversation Relay / Agent Connect (recommended by the rules) — wiring pinned in `twilio/` notes pending doc verification.

**What's left to the builder (me).** Exact Twilio API shapes (blocked web docs — verify before wiring), phone provisioning, demo video script.
