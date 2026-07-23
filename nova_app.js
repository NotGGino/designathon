/* ============================================================
   MAP SETUP
   ============================================================ */
let utsMap = null;
if(window.L){
  utsMap = L.map('uts-map', {
    center:[-33.8832,151.2005],
    zoom:17,
    zoomControl:false,
    attributionControl:true,
    dragging:false,
    touchZoom:false,
    scrollWheelZoom:false,
    doubleClickZoom:false,
    boxZoom:false,
    keyboard:false
  });
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png', {
    maxZoom:19,
    subdomains:'abcd',
    attribution:'&copy; OpenStreetMap contributors &copy; CARTO'
  }).addTo(utsMap);
}

const ACTIVITY = {
  study:  {label:'Studying',        color:'#C1663D', emoji:'📖'},
  sports: {label:'Playing sports',  color:'#5C85B3', emoji:'🏀'},
  chill:  {label:'Chilling',        color:'#4B8A5A', emoji:'🌿'},
  food:   {label:'Grabbing food',   color:'#E1CC6C', emoji:'🍴'}
};
const PINS = {
  priya: {alias:'Bookish Comet', initials:'BC', gender:'Female', level:'1st Year', faculty:'Business', activity:'study', xPct:0.20, yPct:0.38, time:'Free'},
  sam:   {alias:'Food Rover', initials:'FR', gender:'Non-binary', level:'2nd Year', faculty:'Science', activity:'food', xPct:0.74, yPct:0.30, time:'30 min'},
  leo:   {alias:'Quad Drifter', initials:'QD', gender:'Male', level:'3rd Year', faculty:'Engineering', activity:'chill', xPct:0.64, yPct:0.52, time:'45 min'}
};
const EVENT_COLOR = '#8A38F5';
const EVENTS = {
  oday: {
    kind:'event', title:"UTS O'Day", desc:"Freebies, clubs, chaos — all in one day.",
    host:'UTS Activate', xPct:0.45, yPct:0.20,
    endsAt: Date.now() + 2*60*60*1000
  }
};
const DEFAULT_HISTORY = [
  {name:'Priya Kapoor', initials:'PK', level:'1st Year', gender:'Female', faculty:'Business', activity:'study', date:'Jul 18', location:'Library Courtyard'},
  {name:'Sam Taylor', initials:'ST', level:'2nd Year', gender:'Non-binary', faculty:'Science', activity:'food', date:'Jul 14', location:'Campus Cafe'},
  {name:'Leo Martinez', initials:'LM', level:'3rd Year', gender:'Male', faculty:'Engineering', activity:'sports', date:'Jul 9', location:'Court 2'},
  {name:'Nadia Okafor', initials:'NO', level:'Postgrad', gender:'Female', faculty:'Design & Architecture', activity:'chill', date:'Jul 3', location:'Quad Lawn'}
];
const DEFAULT_PROFILE = {
  name:'Ava Chen', level:'2nd Year', faculty:'Design & Architecture', gender:'Female',
  theme:'light', defaultActivity:'study', defaultTime:'Free'
};
const ALIAS_ADJ = ['Quiet','Sunny','Curious','Wandering','Bright','Restless','Gentle','Bold'];
const ALIAS_NOUN = ['Fox','Comet','Otter','Drifter','Sparrow','Wanderer','Lantern','Rover'];

/* LIVE_PINS holds computed data for people currently sharing via window.storage */
let LIVE_PINS = {};
let HISTORY_LIST = [];

let state = {
  activity:'study', time:'Free', defaultActivity:'study', defaultTime:'Free',
  editing:false, activePin:null, historyPerson:null, theme:'light',
  live:false, presenceId: (crypto.randomUUID ? crypto.randomUUID() : 'p'+Math.random().toString(36).slice(2)),
  myAlias:null, profile: {...DEFAULT_PROFILE}
};

function getPin(id){ return LIVE_PINS[id] || PINS[id] || EVENTS[id]; }
function formatCountdown(endsAt){
  const mins = Math.max(0, Math.round((endsAt - Date.now()) / 60000));
  if(mins <= 0) return 'Ending now';
  if(mins < 60) return 'Ends in ' + mins + 'm';
  return 'Ends in ' + Math.round(mins / 60) + 'h';
}

/* ============================================================
   STORAGE HELPERS (window.storage — no accounts, just persistence)
   ============================================================ */
function wait(ms){ return new Promise(r => setTimeout(r, ms)); }
async function storageGetJSON(key, shared){
  if(typeof window.storage === 'undefined') return null;
  for(let attempt = 0; attempt < 2; attempt++){
    try{
      const res = await window.storage.get(key, !!shared);
      if(!res) return null;
      return JSON.parse(res.value);
    }catch(e){
      if(attempt === 0){ await wait(300); continue; }
      return null;
    }
  }
}
async function storageSetJSON(key, value, shared){
  if(typeof window.storage === 'undefined') return;
  for(let attempt = 0; attempt < 2; attempt++){
    try{
      await window.storage.set(key, JSON.stringify(value), !!shared);
      return;
    }catch(e){
      if(attempt === 0){ await wait(300); continue; }
      console.error('storage set failed', key, e);
    }
  }
}

async function loadProfile(){
  const saved = await storageGetJSON('profile', false);
  state.profile = saved || {...DEFAULT_PROFILE};
  if(!saved) await storageSetJSON('profile', state.profile, false);
  applyProfileToUI();
}
function applyProfileToUI(){
  const p = state.profile;
  document.getElementById('profile-name-big').textContent = p.name;
  const rows = document.querySelectorAll('#detail-fields .detail-simple');
  rows.forEach(row=>{
    const field = row.dataset.field;
    const b = row.querySelector('b');
    if(field === 'level') b.textContent = p.level;
    if(field === 'faculty') b.textContent = p.faculty;
    if(field === 'gender') b.textContent = p.gender;
  });
  state.defaultActivity = p.defaultActivity;
  state.activity = p.defaultActivity || 'study';
  document.querySelectorAll('.activity-opt').forEach(o => o.classList.toggle('selected', o.dataset.act === state.activity));
  state.defaultTime = p.defaultTime;
  state.time = p.defaultTime || 'Free';
  document.querySelectorAll('.avail-row .avail-chip').forEach(c => c.classList.toggle('active', c.textContent.trim() === state.time || (c.textContent.trim() === '+ set' && !['Free','15m','30m','1h'].includes(state.time))));
  setTheme(p.theme || 'light', true);
  updateCurrentMode();
}
async function saveProfile(){ await storageSetJSON('profile', state.profile, false); }

async function loadHistory(){
  const saved = await storageGetJSON('history', false);
  if(saved && Array.isArray(saved)){
    HISTORY_LIST = saved;
  } else {
    HISTORY_LIST = DEFAULT_HISTORY.map(h => ({...h}));
    await storageSetJSON('history', HISTORY_LIST, false);
  }
  renderHistoryList();
}
async function saveHistory(){ await storageSetJSON('history', HISTORY_LIST, false); }

function renderHistoryList(){
  const wrap = document.getElementById('history-list');
  wrap.innerHTML = '';
  if(!HISTORY_LIST.length){
    wrap.innerHTML = '<div class="hist-empty">No meetups yet — go wander and say hi 👋</div>';
    return;
  }
  HISTORY_LIST.forEach((h, idx) => {
    const a = ACTIVITY[h.activity] || ACTIVITY.chill;
    const verb = h.activity === 'study' ? 'Studied with' : h.activity === 'food' ? 'Food with' : h.activity === 'sports' ? 'Pickup game with' : 'Chilled with';
    const firstName = h.name.split(' ')[0];
    const btn = document.createElement('button');
    btn.className = 'hist-item';
    btn.onclick = () => openHistoryDetail(idx);
    btn.innerHTML = `
      <div class="hist-tag" style="background:${a.color};">${a.emoji}</div>
      <div class="hist-copy"><div class="hist-title">${verb} ${firstName}</div><div class="hist-sub">${h.date.toUpperCase()}</div></div>
      <span class="hist-chev">›</span>`;
    wrap.appendChild(btn);
  });
}

/* ============================================================
   SHEETS / UI (mostly unchanged from original)
   ============================================================ */
function toggleSheet(which){
  const other = which === 'availability' ? 'filter' : 'availability';
  const target = document.getElementById('sheet-' + which);
  const otherEl = document.getElementById('sheet-' + other);
  otherEl.classList.remove('show');
  closePin();
  const willOpen = !target.classList.contains('show');
  target.classList.toggle('show', willOpen);
  document.getElementById('dim').classList.toggle('show', willOpen);
  if(which === 'availability' && willOpen) updateEventBanner();
}
function updateEventBanner(){
  return;
}
function openEventFromSheet(id){
  closeSheets();
  openPin({ stopPropagation(){} }, id);
}
function closeSheets(){
  document.getElementById('sheet-availability').classList.remove('show');
  document.getElementById('sheet-filter').classList.remove('show');
  document.getElementById('dim').classList.remove('show');
}

function selectActivity(el, key){
  document.querySelectorAll('.activity-opt').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  state.activity = key;
  updateCurrentMode();
}
function selectTime(el, label){
  document.querySelectorAll('.avail-row .avail-chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  if(label === 'Custom'){
    const mins = parseInt(prompt('Free for how many minutes?', '20'), 10);
    if(!isNaN(mins) && mins > 0){ label = mins + 'm'; state.customMinutes = mins; }
    else { label = 'Free'; }
  }
  state.time = label;
  updateCurrentMode();
}
const ACTIVITY_VERB = { study:'study', sports:'play sports', chill:'chill', food:'grab food' };
function updateCurrentMode(){
  const a = ACTIVITY[state.activity];
  document.getElementById('avail-pill-emoji').textContent = a.emoji;
  document.getElementById('avail-pill-text').textContent = 'Default: ' + ACTIVITY_VERB[state.activity].replace(/^./, c => c.toUpperCase()) + ' · ' + state.time;
}
async function setDefaultMode(){
  state.defaultActivity = state.activity;
  state.profile.defaultActivity = state.activity;
  state.defaultTime = state.time;
  state.profile.defaultTime = state.time;
  await saveProfile();
  showToast('Saved as your default: ' + ACTIVITY_VERB[state.activity] + ' · ' + state.time);
}
function toggleChip(el){ el.classList.toggle('on'); }
function applyFilters(){ closeSheets(); showToast('Filter updated'); }

/* ============================================================
   GO LIVE — share real (or tapped) location via shared storage
   ============================================================ */
function minutesForTime(label){
  if(label === 'Free') return 180;
  if(label === 'Custom') return state.customMinutes || 20;
  const n = parseInt(label, 10);
  if(label.endsWith('h')) return n * 60;
  return n || 20;
}
function ensureAlias(){
  if(!state.myAlias){
    const adj = ALIAS_ADJ[Math.floor(Math.random()*ALIAS_ADJ.length)];
    const noun = ALIAS_NOUN[Math.floor(Math.random()*ALIAS_NOUN.length)];
    state.myAlias = adj + ' ' + noun;
  }
  return state.myAlias;
}
function toggleLive(){
  if(state.live){ stopLive(); } else { startLive(); }
}
function startLive(){
  if(!navigator.geolocation){
    armMapTapFallback();
    return;
  }
  showToast('Getting your location…');
  navigator.geolocation.getCurrentPosition(
    pos => publishPresence(pos.coords.latitude, pos.coords.longitude),
    () => armMapTapFallback(),
    {timeout:8000}
  );
}
function armMapTapFallback(){
  showToast('Location blocked — tap the map to drop your pin');
  closeSheets();
  if(!utsMap) return;
  const handler = (e) => {
    publishPresence(e.latlng.lat, e.latlng.lng);
    utsMap.off('click', handler);
  };
  utsMap.on('click', handler);
}
async function publishPresence(lat, lng){
  const alias = ensureAlias();
  const words = alias.split(' ');
  const initials = (words[0][0] + (words[1] ? words[1][0] : '')).toUpperCase();
  const minutes = minutesForTime(state.time);
  const data = {
    alias, initials, lat, lng,
    activity: state.activity,
    gender: state.profile.gender,
    level: state.profile.level,
    faculty: state.profile.faculty,
    expiresAt: Date.now() + minutes * 60000
  };
  await storageSetJSON('presence:' + state.presenceId, data, true);
  state.live = true;
  updateLiveButton();
  showToast("Simulating: your Wander is now active as " + alias + ' for ' + state.time);
  refreshLivePins();
}
async function stopLive(){
  try{ await window.storage.delete('presence:' + state.presenceId, true); }catch(e){}
  state.live = false;
  updateLiveButton();
  showToast('Simulated double-tap off');
  refreshLivePins();
}
function updateLiveButton(){
  const btn = document.getElementById('live-btn');
  btn.textContent = state.live ? 'Stop simulating' : 'Simulate device double-tap';
  btn.classList.toggle('on', state.live);
}

/* Poll shared storage for everyone else's live presence, render as pins */
let livePollTimer = null;
async function refreshLivePins(){
  if(!utsMap) return;
  try{
    const list = await window.storage.list('presence:', true);
    const container = document.getElementById('live-pins');
    if(!list || !list.keys){ return; }
    const now = Date.now();
    const seen = new Set();
    const size = utsMap.getSize();
    for(const key of list.keys){
      if(key === 'presence:' + state.presenceId) continue; // don't show my own pin to myself
      const data = await storageGetJSON(key, true);
      if(!data){ continue; }
      if(data.expiresAt && data.expiresAt < now){
        window.storage.delete(key, true).catch(()=>{});
        continue;
      }
      seen.add(key);
      const pt = utsMap.latLngToContainerPoint([data.lat, data.lng]);
      const xPct = pt.x / size.x, yPct = pt.y / size.y;
      const minsLeft = Math.max(1, Math.round((data.expiresAt - now) / 60000));
      LIVE_PINS[key] = {
        alias: data.alias, initials: data.initials,
        gender: data.gender || 'Not specified', level: data.level || '—', faculty: data.faculty || '—',
        activity: data.activity, xPct, yPct, time: minsLeft + ' min'
      };
      const act = ACTIVITY[data.activity] || ACTIVITY.chill;
      let btn = container.querySelector(`[data-id="${CSS.escape(key)}"]`);
      if(!btn){
        btn = document.createElement('button');
        btn.className = 'avail-circle';
        btn.dataset.live = '1';
        btn.dataset.id = key;
        btn.onclick = (e) => openPin(e, key);
        container.appendChild(btn);
      }
      btn.style.left = (xPct * 100) + '%';
      btn.style.top = (yPct * 100) + '%';
      btn.style.background = act.color;
      btn.textContent = act.emoji;
      btn.setAttribute('aria-label', 'Open ' + data.alias);
    }
    container.querySelectorAll('[data-live]').forEach(btn => {
      if(!seen.has(btn.dataset.id)){ btn.remove(); delete LIVE_PINS[btn.dataset.id]; }
    });
  }catch(e){ console.error('refreshLivePins failed', e); }
}

/* ============================================================
   PIN POPUP / WANDER (uses getPin() so it works for demo + live pins)
   ============================================================ */
function openPin(e, id){
  e.stopPropagation();
  closeSheets();
  const p = getPin(id);
  if(!p) return;
  state.activePin = id;
  const popup = document.getElementById('pin-popup');
  const hostRow = document.getElementById('pp-host');

  if(p.kind === 'event'){
    document.getElementById('pp-tag').style.background = EVENT_COLOR;
    document.getElementById('pp-tag').style.color = '#FFFCF5';
    document.getElementById('pp-tag').textContent = '🎉 Event';
    document.getElementById('pp-name').textContent = p.title;
    document.getElementById('pp-meta1').textContent = formatCountdown(p.endsAt).toUpperCase();
    document.getElementById('pp-meta2').textContent = p.desc;
    document.getElementById('pp-host-text').textContent = 'Hosted by ' + p.host;
    hostRow.classList.remove('hidden');
    document.getElementById('pp-wander').style.background = EVENT_COLOR;
    document.getElementById('pp-wander').style.color = '#FFFCF5';
    document.getElementById('pp-wander-text').textContent = 'Navigate';
  } else {
    const a = ACTIVITY[p.activity];
    document.getElementById('pp-tag').style.background = a.color;
    document.getElementById('pp-tag').style.color = (p.activity === 'food') ? '#282320' : '#FFFCF5';
    document.getElementById('pp-tag').textContent = a.emoji + ' Free to ' + a.label.replace('Studying','study').replace('Playing sports','play sports').replace('Chilling','chill').replace('Grabbing food','grab food');
    document.getElementById('pp-name').textContent = p.alias;
    document.getElementById('pp-meta1').textContent = 'AVAILABLE · ' + p.time.toUpperCase();
    document.getElementById('pp-meta2').textContent = p.gender + ' - ' + p.level + ' - ' + p.faculty;
    hostRow.classList.add('hidden');
    document.getElementById('pp-wander').style.background = a.color;
    document.getElementById('pp-wander').style.color = (p.activity === 'food') ? '#282320' : '#FFFCF5';
    document.getElementById('pp-wander-text').textContent = 'Head over';
  }

  const app = document.getElementById('app');
  const appRect = app.getBoundingClientRect();
  const popupWidth = popup.offsetWidth;
  const popupHeight = popup.offsetHeight;
  const targetX = p.xPct * appRect.width;
  const targetY = p.yPct * appRect.height;
  const margin = 12;
  const topbarBottom = document.querySelector('.home-topbar').getBoundingClientRect().bottom - appRect.top + margin;

  const left = Math.min(
    Math.max(targetX - popupWidth / 2, margin),
    appRect.width - popupWidth - margin
  );
  const aboveTop = targetY - popupHeight - 30;
  const belowTop = targetY + 30;
  const placeBelow = aboveTop < topbarBottom && belowTop + popupHeight <= appRect.height - margin;
  const top = placeBelow
    ? belowTop
    : Math.min(Math.max(aboveTop, topbarBottom), appRect.height - popupHeight - margin);

  popup.classList.toggle('below', placeBelow);
  popup.style.setProperty('--pointer-left', `${targetX - left}px`);
  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
  popup.classList.add('show');
}
function closePin(){
  document.getElementById('pin-popup').classList.remove('show', 'below');
}

function wander(){
  const id = state.activePin;
  if(!id) return;
  const p = getPin(id);
  if(!p) return;
  const isEvent = p.kind === 'event';
  const color = isEvent ? EVENT_COLOR : ACTIVITY[p.activity].color;
  closePin();

  const svgW=460, svgH=900;
  const you = {x:0.48*svgW, y:0.62*svgH};
  const target = {x:p.xPct*svgW, y:p.yPct*svgH};
  const dx = target.x - you.x;
  const dy = target.y - you.y;
  const distance = Math.hypot(dx, dy);
  const bend = Math.min(72, distance * 0.18);
  const normal = {x:-dy / distance, y:dx / distance};
  const c1 = {x:you.x + dx * 0.32 + normal.x * bend, y:you.y + dy * 0.32 + normal.y * bend};
  const c2 = {x:you.x + dx * 0.68 + normal.x * bend, y:you.y + dy * 0.68 + normal.y * bend};
  const route = `M${you.x} ${you.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${target.x} ${target.y}`;
  const path = document.getElementById('route-path');
  const glow = document.getElementById('route-path-glow');
  path.setAttribute('d', route);
  glow.setAttribute('d', route);
  path.setAttribute('stroke', color);
  glow.setAttribute('stroke', color);

  document.getElementById('rs-avatar').style.background = color;
  document.getElementById('rs-wander-btn').style.background = color;
  document.getElementById('rs-wander-btn').style.color = '#FFFCF5';
  if(isEvent){
    document.getElementById('rs-avatar').textContent = '🎉';
    document.getElementById('rs-name').textContent = p.title;
    document.getElementById('rs-meta').textContent = 'Hosted by ' + p.host;
    document.getElementById('rs-wander-btn').textContent = 'Navigating to ' + p.title;
    document.querySelector('#rs-timeleft .num').textContent = formatCountdown(p.endsAt).replace('Ends in ','');
  } else {
    document.getElementById('rs-avatar').textContent = p.initials;
    document.getElementById('rs-name').textContent = p.alias;
    document.getElementById('rs-meta').textContent = p.gender + ' - ' + p.level + ' - ' + p.faculty;
    document.getElementById('rs-wander-btn').style.color = (p.activity === 'food') ? '#282320' : '#FFFCF5';
    document.getElementById('rs-wander-btn').textContent = 'Heading over to ' + p.alias;
    document.querySelector('#rs-timeleft .num').textContent = p.time;
  }

  document.getElementById('route-sheet').classList.add('show');
}
function cancelWander(){
  document.getElementById('route-sheet').classList.remove('show');
  document.getElementById('route-path').setAttribute('d','');
  document.getElementById('route-path-glow').setAttribute('d','');
  state.activePin = null;
}
async function confirmMeetup(){
  const id = state.activePin;
  const p = id ? getPin(id) : null;
  if(p && p.kind === 'event'){
    document.getElementById('route-sheet').classList.remove('show');
    showToast('Have fun at ' + p.title + ' 🎉');
    return;
  }
  if(p){
    const today = new Date();
    const dateLabel = today.toLocaleDateString('en-US', {month:'short', day:'numeric'});
    HISTORY_LIST.unshift({
      name: p.alias, initials: p.initials, level: p.level, gender: p.gender,
      faculty: p.faculty, activity: p.activity, date: dateLabel, location: 'Somewhere on campus'
    });
    await saveHistory();
    if(document.getElementById('view-history').classList.contains('hidden') === false){
      renderHistoryList();
    }
  }
  document.getElementById('route-sheet').classList.remove('show');
  showToast('Nice — say hi 👋');
}

document.getElementById('view-home').addEventListener('click', function(e){
  if(e.target.closest('.avail-circle') || e.target.closest('.pin-popup') || e.target.closest('.topsheet') || e.target.closest('.home-topbar') || e.target.closest('.route-sheet')) return;
  closePin();
});

/* ============================================================
   VIEW NAVIGATION
   ============================================================ */
function goTo(view){
  document.getElementById('view-home').classList.toggle('hidden', view !== 'home');
  document.getElementById('view-settings').classList.toggle('hidden', view !== 'settings');
  document.getElementById('view-history').classList.toggle('hidden', view !== 'history');
  if(view === 'home'){ closeSheets(); closePin(); }
  if(view !== 'history') closeHistoryDetail();
  if(view === 'history') renderHistoryList();
}

function setTheme(theme, skipSave){
  state.theme = theme;
  document.getElementById('app').classList.toggle('dark', theme === 'dark');
  document.getElementById('theme-light').classList.toggle('active', theme === 'light');
  document.getElementById('theme-dark').classList.toggle('active', theme === 'dark');
  if(!skipSave){
    state.profile.theme = theme;
    saveProfile();
    showToast(theme === 'dark' ? 'Dark mode on' : 'Light mode on');
  }
}

function openHistoryDetail(idx){
  const person = HISTORY_LIST[idx];
  if(!person) return;
  const activity = ACTIVITY[person.activity] || ACTIVITY.chill;
  state.historyPerson = idx;
  document.getElementById('hd-avatar').style.background = activity.color;
  document.getElementById('hd-avatar').textContent = person.initials;
  document.getElementById('hd-name').textContent = person.name;
  document.getElementById('hd-meetup').textContent = person.date;
  document.getElementById('hd-location').textContent = person.location;
  document.getElementById('hd-level').textContent = person.level;
  document.getElementById('hd-gender').textContent = person.gender;
  document.getElementById('hd-faculty').textContent = person.faculty;
  document.getElementById('history-detail').classList.add('show');
}
function closeHistoryDetail(){
  document.getElementById('history-detail').classList.remove('show');
  state.historyPerson = null;
}
function reportHistoryPerson(){
  const person = HISTORY_LIST[state.historyPerson];
  if(person) showToast(person.name + ' reported (demo)');
}
function blockHistoryPerson(){
  const person = HISTORY_LIST[state.historyPerson];
  if(person && confirm('Block ' + person.name + '?')) showToast(person.name + ' blocked (demo)');
}

function toggleEdit(){
  state.editing = !state.editing;
  const btn = document.getElementById('edit-btn');
  document.querySelectorAll('#detail-fields .detail-simple').forEach(row => {
    const bEl = row.querySelector('b');
    if(state.editing){
      const val = bEl.textContent;
      row.dataset.original = val;
      bEl.innerHTML = '';
      const input = document.createElement('input');
      input.type = 'text'; input.value = val;
      bEl.appendChild(input);
    } else {
      const input = bEl.querySelector('input');
      const newVal = input ? input.value : row.dataset.original;
      bEl.textContent = newVal;
      state.profile[row.dataset.field] = newVal;
    }
  });
  btn.textContent = state.editing ? 'Save changes' : 'Edit profile details';
  btn.classList.toggle('saving', state.editing);
  if(!state.editing){
    saveProfile();
    showToast('Profile updated');
  }
}

function signOut(){ if(confirm('Sign out of Nova?')) showToast('Signed out (demo)'); }
function deleteAccount(){ if(confirm('Delete your account? This cannot be undone.')) showToast('Account deleted (demo)'); }

let toastTimer;
function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ============================================================
   INIT
   ============================================================ */
async function init(){
  await loadProfile();
  await loadHistory();
  updateEventBanner();
  if(utsMap){
    utsMap.whenReady(() => {
      refreshLivePins();
      livePollTimer = setInterval(refreshLivePins, 5000);
    });
  }
}
setTimeout(init, 150);
