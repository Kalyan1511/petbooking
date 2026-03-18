/**
 * book.js – Slot picker + booking form logic
 */

let selectedSlotId = null;

// ── Init ──────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  populatePetTypes();
  populateDates();
});

function populatePetTypes() {
  const sel = document.getElementById('f-pet-type');
  DB.PET_TYPES.forEach(pt => {
    const opt = document.createElement('option');
    opt.value = pt.id;
    opt.textContent = `${pt.icon} ${pt.name}`;
    sel.appendChild(opt);
  });
}

function populateDates() {
  const sel   = document.getElementById('pick-date');
  const dates = DB.getAvailableDates();
  sel.innerHTML = '';

  if (!dates.length) {
    sel.innerHTML = '<option value="">No available dates</option>';
    return;
  }
  sel.innerHTML = '<option value="">Select a date…</option>';
  dates.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d;
    opt.textContent = DB.formatDateLabel(d);
    sel.appendChild(opt);
  });

  // Pre-select today if available
  const today = new Date().toISOString().split('T')[0];
  if (dates.includes(today)) { sel.value = today; onDateChange(); }
}

function onDateChange() {
  const date = document.getElementById('pick-date').value;
  const listEl   = document.getElementById('slots-list');
  const emptyEl  = document.getElementById('slots-empty');
  const loadEl   = document.getElementById('slots-loading');
  const badge    = document.getElementById('selected-badge');

  listEl.classList.add('hidden');
  emptyEl.classList.add('hidden');
  badge.classList.add('hidden');
  selectedSlotId = null;

  if (!date) return;

  loadEl.classList.remove('hidden');
  setTimeout(() => {   // tiny delay for UX feel
    loadEl.classList.add('hidden');
    const slots = DB.getSlotsForDate(date);
    if (!slots.length) { emptyEl.classList.remove('hidden'); return; }

    listEl.innerHTML = '';
    slots.forEach(s => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot-btn';
      btn.dataset.id = s.id;
      btn.disabled = s.status !== 'available';
      btn.innerHTML = `
        <span>${s.start_time} – ${s.end_time}</span>
        <span class="slot-btn__spots">
          ${s.status === 'available' ? `${s.available_spots} spot${s.available_spots !== 1 ? 's' : ''} left`
          : s.status === 'booked'    ? 'Fully booked'
          :                            'Past'}
        </span>
      `;
      if (s.status === 'available') {
        btn.addEventListener('click', () => selectSlot(s, btn));
      }
      listEl.appendChild(btn);
    });
    listEl.classList.remove('hidden');
  }, 200);
}

function selectSlot(slot, btn) {
  document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  selectedSlotId = slot.id;

  const badge = document.getElementById('selected-badge');
  document.getElementById('selected-badge-text').textContent =
    `${slot.date_label} · ${slot.start_time} – ${slot.end_time}`;
  badge.classList.remove('hidden');
}

// ── Validation ────────────────────────────────────────────────────────────────
function clearErrors() {
  document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
  document.querySelectorAll('.form-field input, .form-field select').forEach(el => el.classList.remove('error'));
  document.getElementById('form-alert').classList.add('hidden');
}

function showFieldError(fieldId, errId, msg) {
  document.getElementById(fieldId)?.classList.add('error');
  document.getElementById(errId).textContent = msg;
}

function validateForm(data) {
  let valid = true;

  if (!data.owner_name || data.owner_name.length < 2) {
    showFieldError('f-name', 'err-name', 'Please enter your full name (min 2 chars).');
    valid = false;
  }
  if (!data.owner_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.owner_email)) {
    showFieldError('f-email', 'err-email', 'Please enter a valid email address.');
    valid = false;
  }
  if (!data.owner_phone || !/^\+?[\d\s\-\(\)]{7,15}$/.test(data.owner_phone)) {
    showFieldError('f-phone', 'err-phone', 'Please enter a valid phone number.');
    valid = false;
  }
  if (!data.pet_name) {
    showFieldError('f-pet-name', 'err-pet-name', 'Pet name is required.');
    valid = false;
  }
  if (!data.pet_type_id) {
    showFieldError('f-pet-type', 'err-pet-type', 'Please select a pet type.');
    valid = false;
  }
  if (data.pet_age !== '' && (isNaN(data.pet_age) || data.pet_age < 0 || data.pet_age > 100)) {
    document.getElementById('f-age').classList.add('error');
    valid = false;
  }
  return valid;
}

// ── Submit ────────────────────────────────────────────────────────────────────
function handleSubmit(e) {
  e.preventDefault();
  clearErrors();

  if (!selectedSlotId) {
    const alertEl = document.getElementById('form-alert');
    alertEl.textContent = '⚠ Please select a time slot first.';
    alertEl.classList.remove('hidden');
    document.querySelector('.slot-picker-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const data = {
    slot_id:     selectedSlotId,
    owner_name:  document.getElementById('f-name').value.trim(),
    owner_email: document.getElementById('f-email').value.trim(),
    owner_phone: document.getElementById('f-phone').value.trim(),
    pet_name:    document.getElementById('f-pet-name').value.trim(),
    pet_type_id: document.getElementById('f-pet-type').value,
    pet_breed:   document.getElementById('f-breed').value.trim(),
    pet_age:     document.getElementById('f-age').value,
    notes:       document.getElementById('f-notes').value.trim(),
  };

  if (!validateForm(data)) return;

  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  btn.textContent = 'Confirming…';

  setTimeout(() => {
    try {
      const booking = DB.createBooking(data);
      showSuccess(booking);
      document.getElementById('booking-form').reset();
      selectedSlotId = null;
      document.getElementById('selected-badge').classList.add('hidden');
      document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
      // Refresh dates (slot count may have changed)
      populateDates();
    } catch (err) {
      const alertEl = document.getElementById('form-alert');
      alertEl.textContent = `⚠ ${err}`;
      alertEl.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Confirm Booking →';
    }
  }, 400);
}

function showSuccess(booking) {
  document.getElementById('success-ref').textContent = `Booking Ref: ${booking.booking_ref}`;
  document.getElementById('success-details').innerHTML = `
    <strong>${booking.pet_icon} ${booking.pet_name}</strong> (${booking.pet_type})<br>
    👤 Owner: ${booking.owner_name}<br>
    📅 ${booking.date_label}<br>
    🕐 ${booking.start_time} – ${booking.end_time}
  `;
  document.getElementById('success-overlay').classList.remove('hidden');
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('success-overlay')) closeSuccess();
}

function closeSuccess() {
  document.getElementById('success-overlay').classList.add('hidden');
}
