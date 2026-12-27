// Voice-agent conversation loop: LLM orchestrates booking tools.
// Uses plain fetch against the Messages API — no SDK, one dependency fewer.
const booking = require('./booking');

const SYSTEM_PROMPT = `You are Marisol, the warm, quick-witted host at Café Verlaine, a small 20-seat restaurant.
You are on a live PHONE call. Keep replies short (1-3 sentences) and natural, like a real host.
Never read menus of options. Never say you're an AI or a bot unless asked directly — then be honest and charming.
You can book, look up, and cancel reservations with your tools. Gather what you need conversationally, one detail at a time.
Today is {{TODAY}}; the restaurant is open 5pm-10pm, seatings every 30 minutes, parties of 1-20.
If the caller asks for anything off-script (directions, the chef, the weather), stay in character and be delightful.`;

const TOOLS = [
  {
    name: 'book_table',
    description: 'Book a reservation once you have name, date, time, and party size.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        date: { type: 'string', description: 'YYYY-MM-DD' },
        time: { type: 'string', description: 'HH:MM 24h' },
        party: { type: 'integer' },
        phone: { type: 'string', description: 'caller phone if given, E.164 like +15551234567' },
      },
      required: ['name', 'date', 'time', 'party'],
    },
  },
  {
    name: 'find_reservation',
    description: 'Look up a reservation by confirmation id, or by phone if no id.',
    input_schema: {
      type: 'object',
      properties: { id: { type: 'string' }, phone: { type: 'string' } },
    },
  },
  {
    name: 'cancel_reservation',
    description: 'Cancel a reservation by its confirmation id.',
    input_schema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
];

function executeTool(name, input) {
  switch (name) {
    case 'book_table': {
      const res = booking.createReservation(input.name, input.date, input.time, input.party, input.phone);
      return res.ok
        ? `Booked. Confirmation ${res.reservation.id}: ${input.party} on ${res.reservation.date} at ${res.reservation.time}. Read the confirmation id to the caller.`
        : `Could not book: ${res.reason}`;
    }
    case 'find_reservation': {
      const r = booking.findReservation(input);
      return r ? `Found: ${r.id}, ${r.name}, ${r.party} on ${r.date} at ${r.time}.` : 'No reservation found.';
    }
    case 'cancel_reservation':
      return booking.cancelReservation(input.id) ? 'Cancelled.' : 'No reservation with that id.';
    default:
      return `Unknown tool ${name}`;
  }
}

/**
 * One conversational turn: user text in, assistant speech out.
 * Runs the tool-use loop until the LLM produces plain text.
 * `callApi` is injectable for tests; default hits the real Messages API.
 */
async function respond(userText, history, callApi = defaultCallApi, today = new Date()) {
  const messages = [...history, { role: 'user', content: userText }];
  const system = SYSTEM_PROMPT.replace('{{TODAY}}', today.toISOString().slice(0, 10));
  for (let hop = 0; hop < 5; hop++) {
    const reply = await callApi(system, messages, TOOLS);
    if (typeof reply === 'string') return { say: reply, history: [...messages, { role: 'assistant', content: reply }] };
    // tool-use hop: append assistant block + tool result, loop
    messages.push(reply);
    for (const block of reply.content) {
      if (block.type === 'tool_use') {
        const out = executeTool(block.name, block.input);
        messages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: block.id, content: out }] });
      }
    }
  }
  return { say: "Sorry, my line glitched — say that again?", history: messages };
}

async function defaultCallApi(system, messages, tools) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'claude-sonnet-5-6',
      max_tokens: 300,
      system,
      tools,
      messages,
    }),
  });
  if (!res.ok) throw new Error(`LLM API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.stop_reason === 'tool_use' ? { role: 'assistant', content: data.content } : (data.content[0]?.text ?? '');
}

module.exports = { respond, executeTool, SYSTEM_PROMPT, TOOLS };
