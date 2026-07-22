if(window.L){
  const utsMap = L.map('uts-map', {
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
const HISTORY = {
  priya: {name:'Priya Kapoor', initials:'PK', level:'1st Year', gender:'Female', faculty:'Business', activity:'study', date:'Jul 18', location:'Library Courtyard', meetup:'Studying · Jul 18 · Library Courtyard'},
  sam: {name:'Sam Taylor', initials:'ST', level:'2nd Year', gender:'Non-binary', faculty:'Science', activity:'food', date:'Jul 14', location:'Campus Cafe', meetup:'Food · Jul 14 · Campus Cafe'},
  leo: {name:'Leo Martinez', initials:'LM', level:'3rd Year', gender:'Male', faculty:'Engineering', activity:'sports', date:'Jul 9', location:'Court 2', meetup:'Sports · Jul 9 · Court 2'},
  nadia: {name:'Nadia Okafor', initials:'NO', level:'Postgrad', gender:'Female', faculty:'Design & Architecture', activity:'chill', date:'Jul 3', location:'Quad Lawn', meetup:'Chill · Jul 3 · Quad Lawn'}
};

let state = { activity:'study', time:'Free', defaultActivity:'study', defaultTime:'Free', editing:false, activePin:null, historyPerson:null, theme:'light' };

function toggleSheet(which){
  const other = which === 'availability' ? 'filter' : 'availability';
  const target = document.getElementById('sheet-' + which);
  const otherEl = document.getElementById('sheet-' + other);
  otherEl.classList.remove('show');
  closePin();
  const willOpen = !target.classList.contains('show');
  target.classList.toggle('show', willOpen);
  document.getElementById('dim').classList.toggle('show', willOpen);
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
  state.time = label;
  updateCurrentMode();
}
function updateCurrentMode(){
  const label = ACTIVITY[state.activity].label.replace('Studying','Study').replace('Playing sports','Sports').replace('Chilling','Chill').replace('Grabbing food','Food');
  document.getElementById('avail-pill').title = label + ' · ' + state.time;
}
function setDefaultMode(){
  state.defaultActivity = state.activity;
  state.defaultTime = state.time;
  showToast('Default Wanderer mode updated');
}
function toggleChip(el){ el.classList.toggle('on'); }
function applyFilters(){ closeSheets(); showToast('Visibility updated'); }

function openPin(e, id){
  e.stopPropagation();
  closeSheets();
  const p = PINS[id];
  state.activePin = id;
  const a = ACTIVITY[p.activity];
  const popup = document.getElementById('pin-popup');
  document.getElementById('pp-tag').style.background = a.color;
  document.getElementById('pp-tag').style.color = (p.activity === 'food') ? '#282320' : '#FFFCF5';
  document.getElementById('pp-tag').textContent = a.emoji + ' Free to ' + a.label.replace('Studying','study').replace('Playing sports','play sports').replace('Chilling','chill').replace('Grabbing food','grab food');
  document.getElementById('pp-name').textContent = p.alias;
  document.getElementById('pp-meta1').textContent = 'AVAILABLE · ' + p.time.toUpperCase();
  document.getElementById('pp-meta2').textContent = p.gender + ' - ' + p.level + ' - ' + p.faculty;
  document.getElementById('pp-wander').style.background = a.color;
  document.getElementById('pp-wander').style.color = (p.activity === 'food') ? '#282320' : '#FFFCF5';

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
  const p = PINS[id];
  const a = ACTIVITY[p.activity];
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
  path.setAttribute('stroke', a.color);
  glow.setAttribute('stroke', a.color);

  document.getElementById('rs-avatar').style.background = a.color;
  document.getElementById('rs-avatar').textContent = p.initials;
  document.getElementById('rs-name').textContent = p.alias;
  document.getElementById('rs-meta').textContent = p.gender + ' - ' + p.level + ' - ' + p.faculty;
  document.getElementById('rs-wander-btn').style.background = a.color;
  document.getElementById('rs-wander-btn').style.color = (p.activity === 'food') ? '#282320' : '#FFFCF5';
  document.getElementById('rs-wander-btn').textContent = 'Wandering toward ' + p.alias;
  document.querySelector('#rs-timeleft .num').textContent = p.time;

  document.getElementById('route-sheet').classList.add('show');
}
function cancelWander(){
  document.getElementById('route-sheet').classList.remove('show');
  document.getElementById('route-path').setAttribute('d','');
  document.getElementById('route-path-glow').setAttribute('d','');
  state.activePin = null;
}

document.getElementById('view-home').addEventListener('click', function(e){
  if(e.target.closest('.avail-circle') || e.target.closest('.pin-popup') || e.target.closest('.topsheet') || e.target.closest('.home-topbar') || e.target.closest('.route-sheet')) return;
  closePin();
});

function goTo(view){
  document.getElementById('view-home').classList.toggle('hidden', view !== 'home');
  document.getElementById('view-settings').classList.toggle('hidden', view !== 'settings');
  document.getElementById('view-history').classList.toggle('hidden', view !== 'history');
  if(view === 'home'){ closeSheets(); closePin(); }
  if(view !== 'history') closeHistoryDetail();
}

function setTheme(theme){
  state.theme = theme;
  document.getElementById('app').classList.toggle('dark', theme === 'dark');
  document.getElementById('theme-light').classList.toggle('active', theme === 'light');
  document.getElementById('theme-dark').classList.toggle('active', theme === 'dark');
  showToast(theme === 'dark' ? 'Dark mode on' : 'Light mode on');
}

function openHistoryDetail(id){
  const person = HISTORY[id];
  const activity = ACTIVITY[person.activity];
  state.historyPerson = id;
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
  const person = HISTORY[state.historyPerson];
  if(person) showToast(person.name + ' reported (demo)');
}
function blockHistoryPerson(){
  const person = HISTORY[state.historyPerson];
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
    }
  });
  btn.textContent = state.editing ? 'Save changes' : 'Edit profile details';
  btn.classList.toggle('saving', state.editing);
  if(!state.editing) showToast('Profile updated');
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
