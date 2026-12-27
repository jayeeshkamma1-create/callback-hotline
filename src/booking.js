// Reservation domain logic — pure, no I/O, fully testable.
const HOURS = { open: 17, close: 22 }; // 5pm-10pm
const SLOTS_EVERY_MIN = 30;
const CAPACITY_PER_SLOT = 8; // seats per 30-min slot

// In-memory store. shortcut: lost on restart, fine for a demo hotline; swap for a DB when numbers persist
const reservations = new Map(); // id -> {id, name, date 'YYYY-MM-DD', time 'HH:MM', party, phone}

const pad = (n) => String(n).padStart(2, '0');
const id = () => 'R' + Math.random().toString(36).slice(2, 8).toUpperCase();

function normalizeTime(time) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time || '');
  if (!m || +m[2] % SLOTS_EVERY_MIN !== 0) return null;
  let h = +m[1];
  if (h >= 1 && h <= 10) h += 12; // callers say 7 for 7pm; we only seat evenings
  if (h < HOURS.open || h > HOURS.close) return null;
  return `${pad(h)}:${m[2]}`;
}

function validTime(date, time) {
  const norm = normalizeTime(time);
  if (!norm) return false;
  const dt = new Date(`${date}T${norm}:00`);
  if (isNaN(dt) || dt < new Date()) return false; // no past dates
  return true;
}

function seatsTaken(date, time) {
  let seats = 0;
  for (const r of reservations.values())
    if (r.date === date && r.time === time) seats += r.party;
  return seats;
}

/** Returns {ok:true, reservation} or {ok:false, reason} — reasons are caller-friendly. */
function checkAvailability(date, time, party) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return { ok: false, reason: "I need a full date, like March 3rd." };
  if (!Number.isInteger(party) || party < 1 || party > 20) return { ok: false, reason: "I can seat parties of 1 to 20." };
  const norm = validTime(date, time) ? normalizeTime(time) : null;
  if (!norm) return { ok: false, reason: `We're open 5 to 10 pm, seating on the half hour. When works for you?` };
  const left = CAPACITY_PER_SLOT - seatsTaken(date, norm);
  if (party > left) return { ok: false, reason: `That time is nearly full — ${left} seat${left === 1 ? '' : 's'} left.` };
  return { ok: true, time: norm };
}

function createReservation(name, date, time, party, phone) {
  const avail = checkAvailability(date, time, party);
  if (!avail.ok) return avail;
  const r = { id: id(), name: name || 'Guest', date, time: avail.time, party, phone: phone || null };
  reservations.set(r.id, r);
  return { ok: true, reservation: r };
}

function findReservation(query) {
  if (query.id) return reservations.get(query.id.toUpperCase()) || null;
  const byPhone = query.phone
    ? [...reservations.values()].filter((r) => r.phone === query.phone)
    : [];
  return byPhone.length ? byPhone[byPhone.length - 1] : null;
}

function cancelReservation(resId) {
  return reservations.delete(String(resId).toUpperCase());
}

// Test seam: reset between tests
function _reset() { reservations.clear(); }

module.exports = { checkAvailability, createReservation, findReservation, cancelReservation, HOURS, _reset };
