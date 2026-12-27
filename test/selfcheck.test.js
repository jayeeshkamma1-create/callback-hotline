const test = require('node:test');
const assert = require('node:assert');
const booking = require('../src/booking');
const { respond, executeTool } = require('../src/agent');

const FUTURE = () => {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return d.toISOString().slice(0, 10);
};

// ---- booking engine ----
test('books a valid reservation and returns confirmation', () => {
  booking._reset();
  const r = booking.createReservation('Ana', FUTURE(), '19:00', 4, '+15550001111');
  assert.ok(r.ok && /^R[A-Z0-9]{6}$/.test(r.reservation.id));
});

test('rejects outside opening hours and off-slot times', () => {
  booking._reset();
  assert.ok(!booking.checkAvailability(FUTURE(), '15:00', 2).ok);
  assert.ok(!booking.checkAvailability(FUTURE(), '19:15', 2).ok);
  assert.ok(booking.checkAvailability(FUTURE(), '19:30', 2).ok);
});

test('rejects past dates and bad party sizes', () => {
  booking._reset();
  assert.ok(!booking.checkAvailability('2020-01-01', '19:00', 2).ok);
  assert.ok(!booking.checkAvailability(FUTURE(), '19:00', 21).ok);
});

test('capacity: refuses to overbook a slot but fills exactly to capacity', () => {
  booking._reset();
  const d = FUTURE();
  assert.ok(booking.createReservation('A', d, '18:00', 5).ok);
  assert.ok(booking.createReservation('B', d, '18:00', 3).ok); // exactly 8
  assert.ok(!booking.createReservation('C', d, '18:00', 1).ok); // full
  assert.ok(booking.createReservation('D', d, '18:30', 1).ok); // other slot fine
});

test('normalizes 7:00 pm-style input to 19:00', () => {
  booking._reset();
  const r = booking.createReservation('Ana', FUTURE(), '7:00', 2);
  assert.ok(r.ok && r.reservation.time === '19:00');
});

test('find by phone returns latest; cancel works', () => {
  booking._reset();
  const a = booking.createReservation('A', FUTURE(), '18:00', 2, '+15550001111').reservation;
  const b = booking.createReservation('B', FUTURE(), '19:00', 2, '+15550001111').reservation;
  assert.equal(booking.findReservation({ phone: '+15550001111' }).id, b.id);
  assert.ok(booking.cancelReservation(a.id));
  assert.equal(booking.findReservation({ id: a.id }), null);
});

// ---- agent: tool execution ----
test('executeTool books and confirms', () => {
  booking._reset();
  const out = executeTool('book_table', { name: 'Ana', date: FUTURE(), time: '19:00', party: 2 });
  assert.match(out, /^Booked\. Confirmation R/);
});

// ---- agent: tool-use loop with a scripted (fake) LLM ----
test('respond loops tool_use then text, history grows correctly', async () => {
  booking._reset();
  const date = FUTURE();
  const turns = [
    { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'book_table', input: { name: 'Ana', date, time: '19:00', party: 4 } }] },
    'All set, Ana — four on Friday at 7.',
  ];
  let i = 0;
  const fake = async (_sys, msgs, _tools) => {
    if (i > 0) assert.equal(msgs.at(-1).content[0].type, 'tool_result'); // tool result fed back
    return turns[i++];
  };
  const { say, history } = await respond('Table for four Friday at 7', [], fake);
  assert.equal(say, 'All set, Ana — four on Friday at 7.');
  assert.ok(history.length === 4); // user, tool_use, tool_result, final text
});

test('respond returns plain reply when LLM answers without tools', async () => {
  const fake = async (sys) => {
    assert.match(sys, /Caf\u00e9 Verlaine/); // prompt got today injected, not raw template
    return 'Hi!';
  };
  const { say } = await respond('hello', [], fake);
  assert.equal(say, 'Hi!');
});
