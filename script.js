const STORAGE = {
  USERS: 'cfr_users_v1',
  FACILITIES: 'cfr_facilities_v1',
  BOOKINGS: 'cfr_bookings_v1'
};

const DEFAULT_FACILITIES = [
  { id: 'R101', name: 'Room 101', img: 'https://www.pasigcatholic.edu.ph/assets/logo/00.png', desc: 'Lecture room, 30 seats' },
  { id: 'LAB-A', name: 'Computer Lab A', img: 'https://www.pasigcatholic.edu.ph/assets/logo/00.png', desc: 'PC lab with 20 computers' },
  { id: 'HALL-1', name: 'Crown Jewel', img: 'https://storage.googleapis.com/school_sites/spud/images/facilities/C031B0A2CA-1721691919.jpg', desc: 'Large hall for events' },
  { id: 'AV-R', name: 'Audio Visual Room', img: 'https://www.pasigcatholic.edu.ph/assets/logo/00.png', desc: 'Projector and sound system' }
];

/* ------------------- DOM Elements ------------------- */
const els = {
  authBox: document.getElementById('authBox'),
  loginForm: document.getElementById('loginForm'),
  signupForm: document.getElementById('signupForm'),
  app: document.getElementById('app'),
  userInfo: document.getElementById('userInfo'),
  facilityList: document.getElementById('facilityList'),
  selectedFacilityName: document.getElementById('selectedFacilityName'),
  date: document.getElementById('date'),
  from: document.getElementById('from'),
  to: document.getElementById('to'),
  purpose: document.getElementById('purpose'),
  availabilityInfo: document.getElementById('availabilityInfo'),
  reservationsTbody: document.getElementById('reservationsTbody'),
  filterUser: document.getElementById('filterUser'),
  adminPanel: document.getElementById('adminPanel'),
  currentFacilities: document.getElementById('currentFacilities'),
  facilityEditor: document.getElementById('facilityEditor')
};

/* ------------------- State ------------------- */
let currentUser = null;
let facilities = [];
let selectedFacilityId = null;
let editingFacilityId = null;

/* ------------------- Helpers ------------------- */
const timeToMinutes = t => t ? t.split(':').reduce((h, m) => h*60 + +m) : null;

const hasConflict = (facId, date, from, to, ignoreId = null) => {
  const bookings = JSON.parse(localStorage.getItem(STORAGE.BOOKINGS) || '[]');
  const start = timeToMinutes(from), end = timeToMinutes(to);
  if (start >= end) return true;
  return bookings.some(b => {
    if (ignoreId && b.id === ignoreId) return false;
    if (b.facilityId !== facId || b.date !== date) return false;
    if (!['Pending','Approved'].includes(b.status)) return false;
    const bs = timeToMinutes(b.from), be = timeToMinutes(b.to);
    return start < be && bs < end;
  });
};

/* ------------------- Render ------------------- */
const renderFacilities = () => {
  els.facilityList.innerHTML = '';
  facilities.forEach(f => {
    const div = document.createElement('div');
    div.className = 'facility';
    div.innerHTML = `<img src="${f.img}" onerror="this.src='https://www.pasigcatholic.edu.ph/assets/logo/00.png'" alt="">
                     <div><strong>${f.name}</strong><div class="small muted">${f.desc}</div></div>`;
    div.onclick = () => {
      selectedFacilityId = f.id;
      els.selectedFacilityName.textContent = f.name;
      updateAvailability();
      document.querySelectorAll('.facility').forEach(el => el.style.borderColor = el === div ? '#dbeafe' : 'transparent');
    };
    els.facilityList.appendChild(div);
  });
};

const renderReservations = () => {
  const bookings = JSON.parse(localStorage.getItem(STORAGE.BOOKINGS) || '[]');
  const filter = els.filterUser.value;
  els.reservationsTbody.innerHTML = '';

  bookings
    .sort((a,b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from))
    .forEach(b => {
      if (filter === 'mine' && b.username !== currentUser?.username) return;
      const fac = facilities.find(f => f.id === b.facilityId) || {name: b.facilityId};
      let actions = '';
      if (currentUser && b.username === currentUser.username)
        actions += `<button class="btn-ghost" onclick="cancelBooking('${b.id}')">Cancel</button>`;
      if (currentUser?.role === 'admin' && b.status === 'Pending')
        actions += `<button onclick="changeStatus('${b.id}','Approved')">Approve</button>
                    <button class="btn-ghost" onclick="changeStatus('${b.id}','Rejected')">Reject</button>`;

      els.reservationsTbody.innerHTML += `
        <tr>
          <td>${fac.name}</td>
          <td>${b.date}</td>
          <td>${b.from} - ${b.to}</td>
          <td>${b.displayName || b.username}</td>
          <td><span class="status ${b.status.toLowerCase()}">${b.status}</span></td>
          <td class="actions">${actions}</td>
        </tr>`;
    });
};

const updateAvailability = () => {
  if (!selectedFacilityId || !els.date.value) {
    els.availabilityInfo.textContent = 'Choose a facility and date to see availability.';
    return;
  }
  const bookings = JSON.parse(localStorage.getItem(STORAGE.BOOKINGS) || '[]')
    .filter(b => b.facilityId === selectedFacilityId && b.date === els.date.value);
  if (!bookings.length) {
    els.availabilityInfo.textContent = 'No bookings for this date — available!';
  } else {
    const lines = bookings.map(b => `${b.from}-${b.to} • ${b.status} (${b.displayName||b.username})`);
    els.availabilityInfo.innerHTML = '<strong>Booked slots:</strong><br>' + lines.join('<br>');
  }
};

const renderAdminFacilities = () => {
  if (currentUser?.role !== 'admin') return;
  els.currentFacilities.innerHTML = '<h4>Current Facilities:</h4>';
  facilities.forEach(f => {
    const div = document.createElement('div');
    div.style.cssText = 'padding:8px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;align-items:center';
    div.innerHTML = `<div><strong>${f.name}</strong> <small>(${f.id})</small><br><small>${f.desc}</small></div>
                     <div>
                       <button onclick="editFacility('${f.id}')">Edit</button>
                       <button class="btn-ghost" onclick="deleteFacility('${f.id}')">Delete</button>
                     </div>`;
    els.currentFacilities.appendChild(div);
  });
};

/* ------------------- Actions ------------------- */
window.editFacility = id => {
  const f = facilities.find(x => x.id === id);
  editingFacilityId = id;
  document.getElementById('facId').value = f.id;
  document.getElementById('facName').value = f.name;
  document.getElementById('facDesc').value = f.desc;
  document.getElementById('facImg').value = f.img || '';
  els.facilityEditor.classList.remove('hidden');
  document.getElementById('btnAddFacility').textContent = 'Cancel';
};

window.deleteFacility = id => {
  if (confirm('Delete facility? Bookings will remain but name lost.')) {
    facilities = facilities.filter(f => f.id !== id);
    localStorage.setItem(STORAGE.FACILITIES, JSON.stringify(facilities));
    renderFacilities();
    renderAdminFacilities();
  }
};

window.cancelBooking = id => {
  if (confirm('Cancel this booking?')) {
    let bookings = JSON.parse(localStorage.getItem(STORAGE.BOOKINGS) || '[]');
    bookings = bookings.filter(b => b.id !== id);
    localStorage.setItem(STORAGE.BOOKINGS, JSON.stringify(bookings));
    renderReservations();
    updateAvailability();
  }
};

window.changeStatus = (id, status) => {
  const bookings = JSON.parse(localStorage.getItem(STORAGE.BOOKINGS) || '[]');
  const b = bookings.find(x => x.id === id);
  if (b) { b.status = status; localStorage.setItem(STORAGE.BOOKINGS, JSON.stringify(bookings)); }
  renderReservations();
  updateAvailability();
};

/* ------------------- Event Listeners ------------------- */
document.getElementById('showSignup').onclick = () => { els.loginForm.classList.add('hidden'); els.signupForm.classList.remove('hidden'); };
document.getElementById('showLogin').onclick  = () => { els.signupForm.classList.add('hidden'); els.loginForm.classList.remove('hidden'); };

document.getElementById('btnSignup').onclick = () => {
  const u = document.getElementById('signupUser').value.trim();
  const p = document.getElementById('signupPass').value;
  const n = document.getElementById('signupName').value.trim();
  if (!u || !p || !n) return alert('Fill all fields');
  let users = JSON.parse(localStorage.getItem(STORAGE.USERS) || '[]');
  if (users.some(x => x.username === u)) return alert('Username taken');
  users.push({username:u, password:p, name:n, role:'user'});
  localStorage.setItem(STORAGE.USERS, JSON.stringify(users));
  alert('Account created! Now login.');
  document.getElementById('showLogin').click();
};

document.getElementById('btnLogin').onclick = () => {
  const u = document.getElementById('loginUser').value.trim();
  const p = document.getElementById('loginPass').value;
  const users = JSON.parse(localStorage.getItem(STORAGE.USERS) || '[]');
  const user = users.find(x => x.username === u && x.password === p);
  if (!user) return alert('Wrong username or password');
  currentUser = {username: user.username, name: user.name, role: user.role};
  els.authBox.classList.add('hidden');
  els.app.classList.remove('hidden');
  els.userInfo.textContent = `${currentUser.name} (${currentUser.role})`;
  els.adminPanel.classList.toggle('hidden', currentUser.role !== 'admin');
  renderReservations();
  renderAdminFacilities();
};

document.getElementById('btnBook').onclick = () => {
  if (!currentUser) return alert('Login first');
  if (!selectedFacilityId) return alert('Select a facility');
  const date = els.date.value, from = els.from.value, to = els.to.value, purpose = els.purpose.value.trim();
  if (!date || !from || !to) return alert('Fill date and time');
  if (hasConflict(selectedFacilityId, date, from, to)) return alert('Time conflict!');
  const bookings = JSON.parse(localStorage.getItem(STORAGE.BOOKINGS) || '[]');
  bookings.push({
    id: 'bk_' + Date.now(),
    facilityId: selectedFacilityId,
    date, from, to, purpose,
    username: currentUser.username,
    displayName: currentUser.name,
    status: 'Pending',
    createdAt: new Date().toISOString()
  });
  localStorage.setItem(STORAGE.BOOKINGS, JSON.stringify(bookings));
  alert('Booking submitted — Pending');
  renderReservations();
  updateAvailability();
  els.from.value = els.to.value = els.purpose.value = '';
};

document.getElementById('btnClear').onclick = () => { els.from.value = els.to.value = els.purpose.value = ''; };
els.filterUser.onchange = renderReservations;
els.date.onchange = updateAvailability;

document.getElementById('btnAddFacility').onclick = () => {
  editingFacilityId = null;
  els.facilityEditor.classList.toggle('hidden');
  document.getElementById('btnAddFacility').textContent = els.facilityEditor.classList.contains('hidden') ? '+ Add New Facility' : 'Cancel';
  if (!els.facilityEditor.classList.contains('hidden')) {
    document.getElementById('facId').value = document.getElementById('facName').value = document.getElementById('facDesc').value = document.getElementById('facImg').value = '';
  }
};

document.getElementById('btnCancelFacility').onclick = () => {
  els.facilityEditor.classList.add('hidden');
  document.getElementById('btnAddFacility').textContent = '+ Add New Facility';
};

document.getElementById('btnSaveFacility').onclick = () => {
  const id = document.getElementById('facId').value.trim();
  const name = document.getElementById('facName').value.trim();
  const desc = document.getElementById('facDesc').value.trim();
  const img = document.getElementById('facImg').value.trim() || 'https://www.pasigcatholic.edu.ph/assets/logo/00.png';
  if (!id || !name || !desc) return alert('Fill required fields');
  if (!editingFacilityId) facilities.push({id, name, desc, img});
  else {
    const f = facilities.find(x => x.id === editingFacilityId);
    if (f) Object.assign(f, {id, name, desc, img});
  }
  localStorage.setItem(STORAGE.FACILITIES, JSON.stringify(facilities));
  renderFacilities();
  renderAdminFacilities();
  els.facilityEditor.classList.add('hidden');
  document.getElementById('btnAddFacility').textContent = '+ Add New Facility';
};

/* ------------------- Init ------------------- */
(() => {
  // default admin
  if (!localStorage.getItem(STORAGE.USERS)) {
    localStorage.setItem(STORAGE.USERS, JSON.stringify([{username:'admin',password:'admin123',name:'Administrator',role:'admin'}]));
  }
  // facilities
  const saved = localStorage.getItem(STORAGE.FACILITIES);
  facilities = saved ? JSON.parse(saved) : DEFAULT_FACILITIES;
  if (!saved) localStorage.setItem(STORAGE.FACILITIES, JSON.stringify(facilities));
  // bookings
  if (!localStorage.getItem(STORAGE.BOOKINGS)) localStorage.setItem(STORAGE.BOOKINGS, '[]');

  renderFacilities();
  els.date.value = new Date().toISOString().split('T')[0];
  renderReservations();
})();