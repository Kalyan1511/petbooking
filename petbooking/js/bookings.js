/**
 * bookings.js – Bookings list, detail modal, cancel flow
 */

let currentStatus = 'confirmed';
let pendingCancelRef = null;

window.addEventListener('DOMContentLoaded', () => loadBookings());

function loadBookings() {
  const query = document.getElementById('search-input').value;
  const list  = DB.getBookings(currentStatus, query);
  render(list);
}

function render(list) {
  const listEl  = document.getElementById('bookings-list');
  const emptyEl = document.getElementById('bookings-empty');
  const loadEl  = document.getElementById('bookings-loading');

  loadEl.classList.add('hidden');

  if (!list.length) {
    listEl.classList.add('hidden');
    emptyEl.classList.remove('hidden');
    document.getElementById('empty-msg').textContent =
      currentStatus === 'confirmed' ? 'No confirmed bookings yet.'
      : currentStatus === 'cancelled' ? 'No cancelled bookings.'
      : 'No bookings found.';
    return;
  }

  emptyEl.classList.add('hidden');
  listEl.innerHTML = list.map(b => `
    <div class="booking-card ${b.status === 'cancelled' ? 'booking-card--cancelled' : ''}"
         onclick="openDetail('${b.booking_ref}')">
      <div class="bcard__icon">${b.pet_icon}</div>
      <div class="bcard__info">
        <div class="bcard__pet">${b.pet_name} <span style="font-weight:400;color:var(--muted);font-size:0.85rem">${b.pet_type}</span></div>
        <div class="bcard__owner">${b.owner_name} · ${b.owner_email}</div>
        <div class="bcard__slot">📅 ${b.date_label} · ${b.start_time} – ${b.end_time}</div>
      </div>
      <div class="bcard__meta">
        <span class="bcard__ref">${b.booking_ref}</span>
        <span class="badge badge--${b.status}">${b.status}</span>
      </div>
    </div>
  `).join('');
  listEl.classList.remove('hidden');
}

function switchTab(status, btn) {
  currentStatus = status;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('search-input').value = '';
  loadBookings();
}

function onSearch() { loadBookings(); }

// ── Detail Modal ──────────────────────────────────────────────────────────────
function openDetail(ref) {
  const b = DB.getBookingByRef(ref);
  if (!b) return;

  const bookedDate = new Date(b.booked_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  document.getElementById('detail-modal').innerHTML = `
    <div class="detail-modal__top">
      <div>
        <div style="font-size:2.5rem;margin-bottom:0.4rem">${b.pet_icon} ${b.pet_name}</div>
        <span class="badge badge--${b.status}">${b.status}</span>
      </div>
      <button class="modal__close" onclick="closeDetail()">✕</button>
    </div>

    <div class="detail-section">
      <div class="detail-section-label">Appointment</div>
      <div class="detail-row"><span class="detail-key">Date</span><span class="detail-val">${b.date_label}</span></div>
      <div class="detail-row"><span class="detail-key">Time</span><span class="detail-val">${b.start_time} – ${b.end_time}</span></div>
      <div class="detail-row"><span class="detail-key">Ref</span><span class="detail-val" style="font-family:monospace;font-weight:700">${b.booking_ref}</span></div>
      <div class="detail-row"><span class="detail-key">Booked At</span><span class="detail-val">${bookedDate}</span></div>
    </div>

    <div class="detail-section">
      <div class="detail-section-label">Pet Details</div>
      <div class="detail-row"><span class="detail-key">Pet Name</span><span class="detail-val">${b.pet_name}</span></div>
      <div class="detail-row"><span class="detail-key">Type</span><span class="detail-val">${b.pet_icon} ${b.pet_type}</span></div>
      ${b.pet_breed ? `<div class="detail-row"><span class="detail-key">Breed</span><span class="detail-val">${b.pet_breed}</span></div>` : ''}
      ${b.pet_age != null ? `<div class="detail-row"><span class="detail-key">Age</span><span class="detail-val">${b.pet_age} yr${b.pet_age !== 1 ? 's' : ''}</span></div>` : ''}
      ${b.notes ? `<div class="detail-row"><span class="detail-key">Notes</span><span class="detail-val">${b.notes}</span></div>` : ''}
    </div>

    <div class="detail-section">
      <div class="detail-section-label">Owner Details</div>
      <div class="detail-row"><span class="detail-key">Name</span><span class="detail-val">${b.owner_name}</span></div>
      <div class="detail-row"><span class="detail-key">Email</span><span class="detail-val">${b.owner_email}</span></div>
      <div class="detail-row"><span class="detail-key">Phone</span><span class="detail-val">${b.owner_phone}</span></div>
    </div>

    <div class="detail-modal__actions">
      ${b.status === 'confirmed' ? `
        <button class="btn btn--danger" onclick="initCancel('${b.booking_ref}')">Cancel Booking</button>
      ` : ''}
      <a href="book.html" class="btn btn--primary">Book New Slot →</a>
      <button class="btn btn--ghost" onclick="closeDetail()">Close</button>
    </div>
  `;

  document.getElementById('detail-overlay').classList.remove('hidden');
}

function closeDetail() {
  document.getElementById('detail-overlay').classList.add('hidden');
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('detail-overlay')) closeDetail();
}

// ── Cancel flow ───────────────────────────────────────────────────────────────
function initCancel(ref) {
  pendingCancelRef = ref;
  closeDetail();
  document.getElementById('cancel-overlay').classList.remove('hidden');

  document.getElementById('confirm-cancel-btn').onclick = () => {
    try {
      DB.cancelBooking(pendingCancelRef);
      closeCancelModal();
      loadBookings();
    } catch (err) {
      closeCancelModal();
      alert(`Error: ${err}`);
    }
  };
}

function closeCancelModal() {
  document.getElementById('cancel-overlay').classList.add('hidden');
  pendingCancelRef = null;
}
