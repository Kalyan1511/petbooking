/**
 * data.js – localStorage-based data store for PawCare
 * Simulates a backend with slot management and bookings.
 */

const DB_KEY_SLOTS    = 'pawcare_slots';
const DB_KEY_BOOKINGS = 'pawcare_bookings';

const PET_TYPES = [
  { id: 1, name: 'Dog',     icon: '🐕' },
  { id: 2, name: 'Cat',     icon: '🐈' },
  { id: 3, name: 'Bird',    icon: '🦜' },
  { id: 4, name: 'Rabbit',  icon: '🐇' },
  { id: 5, name: 'Hamster', icon: '🐹' },
  { id: 6, name: 'Fish',    icon: '🐠' },
  { id: 7, name: 'Reptile', icon: '🦎' },
  { id: 8, name: 'Other',   icon: '🐾' },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function generateRef() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let ref = 'PB-';
  for (let i = 0; i < 7; i++) ref += chars[Math.floor(Math.random() * chars.length)];
  return ref;
}

function isoDate(d) { return d.toISOString().split('T')[0]; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

function pad(n) { return String(n).padStart(2, '0'); }
function timeLabel(h) {
  const ampm = h < 12 ? 'AM' : 'PM';
  const h12  = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${ampm}`;
}

// ── Slot generation ───────────────────────────────────────────────────────────
function generateSlots() {
  const slots = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < 14; i++) {
    const d = addDays(today, i);
    if (d.getDay() === 0) continue; // skip Sunday
    for (let h = 9; h < 18; h++) {
      slots.push({
        id:          `${isoDate(d)}-${pad(h)}`,
        slot_date:   isoDate(d),
        start_hour:  h,
        end_hour:    h + 1,
        start_time:  timeLabel(h),
        end_time:    timeLabel(h + 1),
        capacity:    3,
        booked_count: 0,
      });
    }
  }
  return slots;
}

// ── Initialise slots ──────────────────────────────────────────────────────────
function initSlots() {
  let slots = loadSlots();
  const today = isoDate(new Date());

  // Remove past-week slots & add new ones for rolling 14-day window
  const existing = new Set(slots.map(s => s.id));
  const fresh = generateSlots();
  fresh.forEach(s => { if (!existing.has(s.id)) slots.push(s); });

  // Remove slots older than today
  slots = slots.filter(s => s.slot_date >= today);

  saveSlots(slots);
  return slots;
}

// ── CRUD ──────────────────────────────────────────────────────────────────────
function loadSlots() {
  try { return JSON.parse(localStorage.getItem(DB_KEY_SLOTS)) || []; }
  catch { return []; }
}

function saveSlots(slots) {
  localStorage.setItem(DB_KEY_SLOTS, JSON.stringify(slots));
}

function loadBookings() {
  try { return JSON.parse(localStorage.getItem(DB_KEY_BOOKINGS)) || []; }
  catch { return []; }
}

function saveBookings(bookings) {
  localStorage.setItem(DB_KEY_BOOKINGS, JSON.stringify(bookings));
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Return all slots for a specific date, enriched with status. */
function getSlotsForDate(dateStr) {
  const now   = new Date();
  const slots = loadSlots().filter(s => s.slot_date === dateStr);
  return slots.map(s => enrichSlot(s, now));
}

/** Return unique dates that have at least one available slot. */
function getAvailableDates() {
  const now = new Date();
  const slots = loadSlots();
  const dateSet = new Set();
  slots.forEach(s => {
    const e = enrichSlot(s, now);
    if (e.status === 'available') dateSet.add(s.slot_date);
  });
  return [...dateSet].sort();
}

/** Return all slots grouped by date for calendar view. */
function getAllSlotsByDate() {
  const now   = new Date();
  const slots = loadSlots();
  const map   = {};
  slots.forEach(s => {
    const e = enrichSlot(s, now);
    if (!map[s.slot_date]) map[s.slot_date] = [];
    map[s.slot_date].push(e);
  });
  return map;
}

function enrichSlot(s, now) {
  const slotEnd = new Date(`${s.slot_date}T${pad(s.end_hour)}:00:00`);
  let status;
  if (slotEnd < now)               status = 'past';
  else if (s.booked_count >= s.capacity) status = 'booked';
  else                             status = 'available';
  return {
    ...s,
    available_spots: Math.max(0, s.capacity - s.booked_count),
    status,
    date_label: formatDateLabel(s.slot_date),
  };
}

function formatDateLabel(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const today    = isoDate(new Date());
  const tomorrow = isoDate(addDays(new Date(), 1));
  if (dateStr === today)    return `Today · ${d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`;
  if (dateStr === tomorrow) return `Tomorrow · ${d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`;
  return d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** Create a booking. Throws error string on failure. */
function createBooking(data) {
  const slots    = loadSlots();
  const bookings = loadBookings();

  const slotIdx = slots.findIndex(s => s.id === data.slot_id);
  if (slotIdx === -1) throw 'Slot not found.';

  const slot = enrichSlot(slots[slotIdx], new Date());
  if (slot.status === 'past')    throw 'Cannot book a past slot.';
  if (slot.status === 'booked')  throw 'This slot is fully booked. Please choose another.';

  // Duplicate check
  const dup = bookings.find(
    b => b.slot_id === data.slot_id && b.owner_email === data.owner_email.toLowerCase() && b.status === 'confirmed'
  );
  if (dup) throw 'You already have a confirmed booking for this slot.';

  // Generate unique ref
  let ref;
  do { ref = generateRef(); } while (bookings.find(b => b.booking_ref === ref));

  slots[slotIdx].booked_count += 1;
  saveSlots(slots);

  const booking = {
    booking_ref:  ref,
    slot_id:      data.slot_id,
    slot_date:    slots[slotIdx].slot_date,
    start_time:   slots[slotIdx].start_time,
    end_time:     slots[slotIdx].end_time,
    date_label:   formatDateLabel(slots[slotIdx].slot_date),
    owner_name:   data.owner_name.trim(),
    owner_email:  data.owner_email.trim().toLowerCase(),
    owner_phone:  data.owner_phone.trim(),
    pet_name:     data.pet_name.trim(),
    pet_type_id:  Number(data.pet_type_id),
    pet_type:     PET_TYPES.find(p => p.id === Number(data.pet_type_id))?.name || '',
    pet_icon:     PET_TYPES.find(p => p.id === Number(data.pet_type_id))?.icon || '🐾',
    pet_breed:    (data.pet_breed || '').trim(),
    pet_age:      data.pet_age !== '' ? Number(data.pet_age) : null,
    notes:        (data.notes || '').trim(),
    status:       'confirmed',
    booked_at:    new Date().toISOString(),
  };

  bookings.unshift(booking);
  saveBookings(bookings);
  return booking;
}

/** Get all bookings, optionally filtered. */
function getBookings(status = 'confirmed', query = '') {
  let list = loadBookings();
  if (status !== 'all') list = list.filter(b => b.status === status);
  if (query) {
    const q = query.toLowerCase();
    list = list.filter(b =>
      b.owner_name.toLowerCase().includes(q)  ||
      b.owner_email.toLowerCase().includes(q) ||
      b.booking_ref.toLowerCase().includes(q) ||
      b.pet_name.toLowerCase().includes(q)
    );
  }
  return list;
}

/** Get single booking by ref. */
function getBookingByRef(ref) {
  return loadBookings().find(b => b.booking_ref === ref.toUpperCase()) || null;
}

/** Cancel a booking. */
function cancelBooking(ref) {
  const bookings = loadBookings();
  const idx = bookings.findIndex(b => b.booking_ref === ref);
  if (idx === -1) throw 'Booking not found.';
  if (bookings[idx].status === 'cancelled') throw 'Already cancelled.';

  bookings[idx].status = 'cancelled';
  bookings[idx].cancelled_at = new Date().toISOString();
  saveBookings(bookings);

  // Decrement slot counter
  const slots = loadSlots();
  const si = slots.findIndex(s => s.id === bookings[idx].slot_id);
  if (si !== -1) { slots[si].booked_count = Math.max(0, slots[si].booked_count - 1); saveSlots(slots); }

  return bookings[idx];
}

// Initialise on load
initSlots();

// Export for other scripts
window.DB = {
  PET_TYPES,
  getSlotsForDate,
  getAvailableDates,
  getAllSlotsByDate,
  createBooking,
  getBookings,
  getBookingByRef,
  cancelBooking,
  formatDateLabel,
};
