// LinguaLab Pro - App Logic (modular)
// Ensure you run via http://localhost:8000 (or any local server) due to ES Modules.

// ===== Firebase SDK (modular) via CDN imports =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// --- Firebase config ---
const firebaseConfig = {
  apiKey: "AIzaSyAVSux-JUn8tmQA5jqCy9clWzYRgBkNZwU",
  authDomain: "cl-english.firebaseapp.com",
  projectId: "cl-english",
  storageBucket: "cl-english.firebasestorage.app",
  messagingSenderId: "629186632292",
  appId: "1:629186632292:web:d65ddde473f771f0d35d71"
};

function scenarioIndex(id){ return LEARNING_PATH.findIndex(s=>s.id===id); }
function isUnlocked(id){
  const idx = scenarioIndex(id);
  if (idx <= 0) return true; // first lesson is always unlocked
  const prevId = LEARNING_PATH[idx-1].id;
  return state.completedList.includes(prevId);
}

const appFB = initializeApp(firebaseConfig);
const auth = getAuth(appFB);
const db   = getFirestore(appFB);

// ===== Voiceflow project IDs (from your original) =====
const VF_PROJECT = {
  ordering:    '68985df43b90d9d386b3e573',
  appointment: '689af5bc3b90d9d386b4b06f',
  telephone:   '689af8fe3b90d9d386b4b1c9',
  travel:      '689b05df3b90d9d386b4b87f',
  smalltalks:  '689b0e5c3b90d9d386b4ba66',
  interview:   '689b2fa13b90d9d386b4c4f5',
  negotiating: '689b32823b90d9d386b4c5e2',
  networking:  '689b35373b90d9d386b4c76a',
  presentation:'689b376e9f2f40a7aa3ea337',
  prospects:   '689b3ef19f2f40a7aa3ea834',
};

// ===== Learning path (10 items) =====
const LEARNING_PATH = [
  { id: 'ordering', title: 'Ordering Food', desc: 'Order food & drinks, ask for recommendations, confirm the bill.' },
  { id: 'appointment', title: 'Making an Appointment', desc: 'Book, confirm or reschedule a clinic/salon/business appointment.' },
  { id: 'telephone', title: 'Telephone Talk', desc: 'Ask for someone, clarify on a bad line, confirm details.' },
  { id: 'travel', title: 'Travel', desc: 'Flights, hotels, baggage, cancellations, itinerary & changes.' },
  { id: 'smalltalks', title: 'Small Talks', desc: 'Open questions, reconnect, light topics, polite closing.' },
  { id: 'interview', title: 'Interview', desc: 'STAR answers, strengths, value-add, pressure & mistakes.' },
  { id: 'negotiating', title: 'Negotiating', desc: 'Proposals, counters, meet-in-the-middle, polite rejection.' },
  { id: 'networking', title: 'Networking', desc: 'Open questions, highlights, plans, swap contacts.' },
  { id: 'presentation', title: 'Presentation (Signposting)', desc: 'Openers, transitions, examples, clear close.' },
  { id: 'prospects', title: 'Talking to Prospects', desc: 'Discovery, objections, and next steps with a buyer.' },
];

// Icons for topics
const TOPIC_ICON = {
  ordering: '🍽️',
  appointment: '📅',
  telephone: '📞',
  travel: '✈️',
  smalltalks: '💬',
  interview: '👔',
  negotiating: '🤝',
  networking: '🌐',
  presentation: '🗣️',
  prospects: '🧭'
};

// Curated free icons (Lucide static SVGs)
const TOPIC_IMG = {
  ordering: 'https://unpkg.com/lucide-static@latest/icons/utensils.svg',
  appointment: 'https://unpkg.com/lucide-static@latest/icons/calendar.svg',
  telephone: 'https://unpkg.com/lucide-static@latest/icons/phone.svg',
  travel: 'https://unpkg.com/lucide-static@latest/icons/plane.svg',
  smalltalks: 'https://unpkg.com/lucide-static@latest/icons/messages-square.svg',
  interview: 'https://unpkg.com/lucide-static@latest/icons/briefcase.svg',
  negotiating: 'https://unpkg.com/lucide-static@latest/icons/handshake.svg',
  networking: 'https://unpkg.com/lucide-static@latest/icons/globe.svg',
  presentation: 'https://unpkg.com/lucide-static@latest/icons/presentation.svg',
  prospects: 'https://unpkg.com/lucide-static@latest/icons/compass.svg'
};

// ===== State =====
const state = {
  uid: null,
  name: localStorage.getItem('ll_name') || '',
  points: Number(localStorage.getItem('ll_points') || 0),
  completedCount: Number(localStorage.getItem('ll_completed') || 0),
  lastScenario: localStorage.getItem('ll_lastScenario') || '',
  streak: Number(localStorage.getItem('ll_streak') || 0),
  sessionStart: 0, timerId: null,
};

// Initialize completedList from localStorage (must occur after state is declared)
try {
  const savedList = localStorage.getItem('ll_completedList');
  state.completedList = savedList ? JSON.parse(savedList) : [];
  if (!Array.isArray(state.completedList)) state.completedList = [];
} catch { state.completedList = []; }

// ===== Helpers =====
const $ = (id)=> document.getElementById(id);
const pad = n => String(n).padStart(2,'0');
function fmtDate(d){ return d.toISOString().slice(0,10); }

function persistLocal(){
  localStorage.setItem('ll_name', state.name);
  localStorage.setItem('ll_points', String(state.points));
  localStorage.setItem('ll_completed', String(state.completedCount));
  localStorage.setItem('ll_lastScenario', state.lastScenario);
  localStorage.setItem('ll_streak', String(state.streak));
  localStorage.setItem('ll_completedList', JSON.stringify(state.completedList || []));
}

let saveTimer = null;
async function persistCloud(){
  if (!state.uid) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async ()=>{
    try{
      await setDoc(doc(db,'users',state.uid),{
        name: state.name, points: state.points, completedCount: state.completedCount,
        lastScenario: state.lastScenario, streak: state.streak, completedList: state.completedList || [], updatedAt: serverTimestamp(),
      },{ merge:true });
    }catch(e){ console.warn('save failed', e); }
  }, 250);
}

// ===== UI elements (per current index.html) =====
const el = {
  app: $('app'), authScreen: $('authScreen'),
  points: $('pointsDisplay'), streak: $('streakDisplay'), completed: $('completedDisplay'),
  levelFill: $('progressFill'), level: $('levelDisplay'), nextLevel: $('nextLevelPoints'),
  resumeBtn: $('resumeBtn'), resetBtn: $('resetBtn'),
  dailyStatus: $('dailyStatus'), weeklyStatus: $('weeklyStatus'),
  learningPath: $('learningPath'),
  // modal
  backdrop: $('practiceModal'), title: $('practiceTitle'), desc: $('practiceDescription'),
  frame: $('practiceFrame'), timer: $('modalTimer'),
  closeBtn: $('closePracticeBtn'), completeBtn: $('completeBtn'), openChatBtn: $('openChatBtn'),
  // auth
  authName: $('authName'), authEmail: $('authEmail'), authPass: $('authPassword'),
  loginBtn: $('loginBtn'), signupBtn: $('signupBtn'), logoutBtn: $('logoutBtn'),
  // misc
  toast: $('toast'), toastIcon: $('toastIcon'), toastMsg: $('toastMessage'),
};

function showLogin(){ el.authScreen.style.display='block'; el.app.style.display='none'; }
function showApp(){ el.authScreen.style.display='none'; el.app.style.display='block'; }

function showToast(msg, icon='check-circle'){
  el.toastMsg.textContent = msg; el.toastIcon.className = `toast-icon fas fa-${icon}`;
  el.toast.classList.add('show'); setTimeout(()=> el.toast.classList.remove('show'), 1600);
}

function currentLevel(points){ let L=1, base=100, acc=0; while(points >= acc+base){ acc+=base; base=Math.round(base*1.2); L++; } return L; }
function pointsForLevel(level){ if (level<=1) return 0; let total=0, base=100; for(let i=1;i<level;i++){ total+=base; base=Math.round(base*1.2);} return total; }

function renderStats(){
  el.points.textContent = state.points;
  el.streak.textContent = state.streak;
  el.completed.textContent = state.completedCount;
  const lvl = currentLevel(state.points);
  el.level.textContent = lvl;
  const next = pointsForLevel(lvl+1), prev = pointsForLevel(lvl);
  el.nextLevel.textContent = next;
  const width = Math.max(2, Math.min(100, Math.round(((state.points - prev)/(next - prev))*100)));
  el.levelFill.style.width = width + '%';
}

function renderLearningPath(){
  const root = el.learningPath; root.innerHTML = '';
  // Define two vertical paths
  const EVERYDAY = ['ordering','appointment','telephone','travel','smalltalks'];
  const WORKPLACE = ['interview','negotiating','networking','presentation','prospects'];

  const makeColumn = (title, ids)=>{
    const col = document.createElement('section');
    col.className = 'lp-column';
    col.innerHTML = `<h3 class="lp-heading">${title}</h3>`;
    const list = document.createElement('div');
    list.className = 'lp-vertical-list';
    ids.forEach((id, i)=>{
      const meta = LEARNING_PATH.find(x=>x.id===id);
      if (!meta) return;
      const unlocked = i===0 || state.completedList.includes(ids[i-1]);
      const completed = state.completedList.includes(id);
      // Wrapper node for circle + label (aligned, no stagger)
      const node = document.createElement('div');
      node.className = 'lp-node';

      const card = document.createElement('button');
      card.className = 'topic-card topic-circle' + (completed ? ' completed' : '') + (!unlocked ? ' locked' : '');
      if (i === ids.length - 1) card.classList.add('last');
      const img = (TOPIC_IMG && TOPIC_IMG[id]) ? TOPIC_IMG[id] : null;
      const icon = (TOPIC_ICON && TOPIC_ICON[id]) ? TOPIC_ICON[id] : '🎯';
      const hero = img ? `<img src="${img}" alt="${meta.title} icon" loading="lazy" />` : icon;
      card.innerHTML = `
        <div class="topic-hero">${hero}</div>
        ${completed ? '<div class="topic-badge done">Done ✓</div>' : (!unlocked ? '<div class="topic-badge locked">Locked</div>' : '')}
      `;
      card.addEventListener('click', ()=>{
        if (!unlocked){ showToast('Complete the previous topic to unlock', 'lock'); return; }
        openScenario(id);
      });
      const label = document.createElement('div');
      label.className = 'topic-label';
      label.textContent = meta.title;
      node.appendChild(card);
      node.appendChild(label);
      list.appendChild(node);
    });
    col.appendChild(list);
    return col;
  };

  // Build two columns side-by-side (stack on mobile via CSS)
  const grid = document.createElement('div');
  grid.className = 'lp-columns';
  grid.appendChild(makeColumn('Everyday English', EVERYDAY));
  grid.appendChild(makeColumn('Workplace English', WORKPLACE));
  root.appendChild(grid);
}

// --- UX Improvements: Enter to login, ESC to close modal ---
// Wire Enter key on login inputs
(()=>{
  const email = document.getElementById('email') || document.querySelector('input[type="email"][id]');
  const pwd = document.getElementById('password') || document.querySelector('input[type="password"][id]');
  const loginBtn = document.getElementById('loginBtn') || document.querySelector('[data-action="login"], button.login');
  const trySubmit = (e)=>{
    if (e.key === 'Enter' && loginBtn){
      e.preventDefault();
      loginBtn.click();
    }
  };
  if (email) email.addEventListener('keydown', trySubmit);
  if (pwd) pwd.addEventListener('keydown', trySubmit);
})();

// ESC to close practice modal
document.addEventListener('keydown', (e)=>{
  if (e.key !== 'Escape') return;
  const modal = document.getElementById('practiceModal');
  if (!modal) return;
  const isOpen = !modal.classList.contains('hidden') && getComputedStyle(modal).display !== 'none' && modal.classList.contains('open') || modal.classList.contains('show') || modal.classList.contains('active') || modal.style.display === 'block';
  if (isOpen){
    const btn = document.getElementById('closePracticeBtn');
    if (btn) btn.click();
  }
});

// Also support static tiles in original index.html
function renderStaticScenarios(){
  const cards = document.querySelectorAll('.card.scenario[data-scenario]');
  if (!cards.length) return;
  cards.forEach(card=>{
    const id = card.getAttribute('data-scenario');
    const locked = !isUnlocked(id);
    const done = (state.completedList||[]).includes(id);
    card.classList.toggle('locked', locked);
    card.classList.toggle('completed', done);
    // ensure single handler
    card.onclick = ()=>{
      if (locked){ showToast('Complete the previous lesson to unlock'); return; }
      openScenario(id);
    };
  });
}

// ===== Voiceflow loader (parent-level, official UI) =====
let VF_CURRENT_PROJECT = null; let VF_LOAD_PROMISE = null; let VF_SCRIPT_LOADING = false; let VF_OBSERVER = null;
function hideVFLauncher(){ try{ document.querySelectorAll('.vfrc-launcher').forEach(el=>{ el.dataset._prevDisplay = el.style.display; el.style.display='none'; }); }catch(_){} }
function showVFLauncher(){ try{ document.querySelectorAll('.vfrc-launcher').forEach(el=>{ el.style.display = el.dataset._prevDisplay || ''; delete el.dataset._prevDisplay; }); }catch(_){} }
function removeVFNodes(){
  try{
    document.querySelectorAll('#voiceflow-chat, [id^="voiceflow"], .vfrc-widget, .vfrc-launcher, .vfrc-container').forEach(n=>n.remove());
    document.querySelectorAll('iframe[src*="voiceflow"], script[src*="voiceflow"]').forEach(n=>n.remove());
  }catch(_){}
}
function purgeVFByText(){
  try{
    const needle = 'test your agent';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, null);
    const toRemove = new Set();
    while (walker.nextNode()){
      const el = walker.currentNode;
      if (!el || !el.textContent) continue;
      const txt = el.textContent.trim().toLowerCase();
      if (!txt) continue;
      if (txt.includes(needle)){
        // remove the nearest fixed-position container/button
        let cur = el;
        for (let i=0; i<5 && cur; i++){
          const style = window.getComputedStyle(cur);
          if (style && (style.position === 'fixed' || style.position === 'sticky' || cur.getAttribute('role') === 'button')){
            toRemove.add(cur);
            break;
          }
          cur = cur.parentElement;
        }
      }
    }
    toRemove.forEach(n=> n.remove());
  }catch(_){}
}
function ensureVFObserver(){
  if (VF_OBSERVER) return;
  try{
    VF_OBSERVER = new MutationObserver(()=>{
      if (!document.documentElement.classList.contains('vf-active')){
        removeVFNodes();
        purgeVFByText();
      }
    });
    VF_OBSERVER.observe(document.body, { childList:true, subtree:true });
  }catch(_){}
}
function ensureVoiceflow(projectID){
  // If already loaded for same project, just open
  if (window.voiceflow && window.voiceflow.chat && VF_CURRENT_PROJECT === projectID){
    try{ console.debug('[VF] already loaded for', projectID); window.voiceflow.chat.open && window.voiceflow.chat.open(); }catch(e){ console.warn('[VF] open failed', e); }
    return Promise.resolve();
  }
  // If a different project is active, close and unload before switching
  if (window.voiceflow && window.voiceflow.chat && VF_CURRENT_PROJECT && VF_CURRENT_PROJECT !== projectID){
    try{ window.voiceflow.chat.close && window.voiceflow.chat.close(); }catch(_){}
    try{ window.voiceflow.chat.unload && window.voiceflow.chat.unload(); }catch(_){}
    console.debug('[VF] unloaded previous project', VF_CURRENT_PROJECT);
    VF_CURRENT_PROJECT = null;
  }
  // If script not present, append it once
  if (!window.voiceflow || !window.voiceflow.chat){
    if (!VF_SCRIPT_LOADING){
      VF_SCRIPT_LOADING = true;
      const s = document.createElement('script');
      s.src = 'https://cdn.voiceflow.com/widget-next/bundle.mjs';
      s.type = 'text/javascript';
      s.async = true; s.onload = ()=>{ VF_SCRIPT_LOADING = false; console.debug('[VF] widget-next script loaded'); };
      s.onerror = ()=>{ VF_SCRIPT_LOADING = false; console.error('[VF] failed to load script'); };
      document.head.appendChild(s);
    }
  }
  // Load chat for this project when api ready
  VF_LOAD_PROMISE = new Promise((resolve)=>{
    let tries = 0; const iv = setInterval(()=>{
      tries++;
      if (window.voiceflow && window.voiceflow.chat){
        clearInterval(iv);
        try{
          const p = window.voiceflow.chat.load({
            verify:{ projectID }, url:'https://general-runtime.voiceflow.com', versionID:'production',
            voice:{ url:'https://runtime-api.voiceflow.com' }
          });
          Promise.resolve(p).then(()=>{ 
            VF_CURRENT_PROJECT = projectID; 
            console.debug('[VF] loaded project', projectID);
            try{ window.voiceflow.chat.open && window.voiceflow.chat.open(); hideVFLauncher(); }catch(e){ console.warn('[VF] open after load failed', e); }
            resolve(); 
          });
        }catch(e){ console.error('[VF] load failed', e); resolve(); }
      } else if (tries>200){ // ~20s max wait
        clearInterval(iv); 
        console.warn('[VF] script did not initialize in time');
        try{ showToast('Voiceflow chat blocked by network/extension','exclamation-triangle'); }catch(_){}
        resolve();
      }
    }, 100);
  });
  return VF_LOAD_PROMISE;
}

// ===== Timer + gating (simple) =====
const SESSION_SECONDS = 600; const GATE_SECONDS = 240;
function stopTimer(){ if (state.timerId){ clearInterval(state.timerId); state.timerId=null; } }
function secondsSince(start){ return start ? Math.floor((Date.now()-start)/1000) : 0; }
function startTimer(){ stopTimer(); state.sessionStart = Date.now(); el.completeBtn.disabled = true; tick(); state.timerId = setInterval(tick, 1000); }
function tick(){ const e=secondsSince(state.sessionStart), r=Math.max(0,SESSION_SECONDS-e); el.timer.textContent = `${pad(Math.floor(r/60))}:${pad(r%60)}`; el.completeBtn.disabled = !(e>=GATE_SECONDS); }

// ===== Scenario open/close =====
function openScenario(key){
  if (!state.uid){ showLogin(); showToast('Please sign in first','info-circle'); return; }
  if (!isUnlocked(key)){ showToast('Complete the previous lesson to unlock','lock'); return; }
  const proj = VF_PROJECT[key];
  const meta = LEARNING_PATH.find(x=>x.id===key);
  if (!proj || !meta) return;
  state.lastScenario = key; persistLocal(); persistCloud();
  el.title.textContent = meta.title; el.desc.textContent = meta.desc;
  el.backdrop.style.display = 'flex';
  // mark chat active for CSS control
  document.documentElement.classList.add('vf-active');
  // Load/open Voiceflow in parent (official UI)
  ensureVoiceflow(proj).then(()=>{
    // extra retries to ensure the widget is visible
    let k=0; const r = setInterval(()=>{
      k++; try{ window.voiceflow && window.voiceflow.chat && window.voiceflow.chat.open && window.voiceflow.chat.open(); hideVFLauncher(); }catch(_){}
      if (k>10) clearInterval(r);
    }, 300);
  });
  // Hint user where to find the widget
  showToast('Click the chat bubble at bottom-right','comments');
  startTimer();
}
function closeModal(){
  el.backdrop.style.display = 'none'; stopTimer();
  try{ window.voiceflow && window.voiceflow.chat && window.voiceflow.chat.close && window.voiceflow.chat.close(); }catch(e){}
  try{ window.voiceflow && window.voiceflow.chat && window.voiceflow.chat.unload && window.voiceflow.chat.unload(); }catch(e){}
  // mark chat inactive and remove nodes to ensure launcher disappears
  document.documentElement.classList.remove('vf-active');
  removeVFNodes();
  try{ delete window.voiceflow; }catch(_){}
  VF_SCRIPT_LOADING = false; VF_CURRENT_PROJECT = null;
  purgeVFByText();
}

// ===== Points awarding (simple) =====
const POINTS_PER_COMPLETION = 50, DAILY_BONUS = 20;
function markCompleted(){
  if (el.completeBtn.disabled) return;
  let gained = POINTS_PER_COMPLETION;
  const today = fmtDate(new Date());
  if (localStorage.getItem('ll_dailyDate') !== today){ gained += DAILY_BONUS; localStorage.setItem('ll_dailyDate', today); }
  // Add to completedList in order if not already
  if (!state.completedList.includes(state.lastScenario)){
    state.completedList.push(state.lastScenario);
  }
  state.completedCount = state.completedList.length;
  state.points += gained;
  persistLocal(); persistCloud(); renderStats(); renderLearningPath(); renderStaticScenarios();
  showToast(`Saved! +${gained} pts`); closeModal();
}

// ===== Auth helpers =====
function humanAuthError(code){
  switch(code){
    case 'auth/invalid-email': return 'Please enter a valid email address.';
    case 'auth/missing-password': return 'Please enter your password.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential': return 'Incorrect email or password.';
    case 'auth/too-many-requests': return 'Too many attempts. Try again later.';
    case 'auth/email-already-in-use': return 'This email is already registered.';
    case 'auth/weak-password': return 'Password is too weak (min 6 characters).';
    case 'auth/network-request-failed': return 'Network error. Check your connection.';
    default: return 'Something went wrong. Please try again.';
  }
}

// ===== Wire events =====
function setupEvents(){
  // Auth
  el.loginBtn.addEventListener('click', async()=>{
    try{ await signInWithEmailAndPassword(auth, (el.authEmail.value||'').trim(), el.authPass.value); }
    catch(e){ showToast(humanAuthError(e.code),'exclamation-circle'); }
  });
  el.signupBtn.addEventListener('click', async()=>{
    try{
      const name=(el.authName.value||'').trim();
      const cred = await createUserWithEmailAndPassword(auth, (el.authEmail.value||'').trim(), el.authPass.value);
      if (name) await updateProfile(cred.user,{displayName:name});
      await setDoc(doc(db,'users',cred.user.uid),{ name, points:0, completedCount:0, streak:0, createdAt: serverTimestamp() },{merge:true});
    }catch(e){ showToast(humanAuthError(e.code),'exclamation-circle'); }
  });
  el.logoutBtn.addEventListener('click', ()=> signOut(auth));

  // Modal
  el.closeBtn.addEventListener('click', closeModal);
  el.completeBtn.addEventListener('click', markCompleted);
  if (el.openChatBtn){
    el.openChatBtn.addEventListener('click', async ()=>{
      try{
        el.openChatBtn.disabled = true;
        await ensureVoiceflow(VF_PROJECT[state.lastScenario] || VF_PROJECT.ordering);
        window.voiceflow && window.voiceflow.chat && window.voiceflow.chat.open && window.voiceflow.chat.open();
      } finally {
        el.openChatBtn.disabled = false;
      }
    });
  }

  // Resume/reset
  el.resumeBtn.addEventListener('click', ()=> state.lastScenario && openScenario(state.lastScenario));
  el.resetBtn.addEventListener('click', ()=>{
    state.points=0; state.completedCount=0; state.streak=0; state.completedList = [];
    localStorage.removeItem('ll_completedList');
    persistLocal(); persistCloud(); renderStats(); renderLearningPath(); showToast('Progress reset');
  });
}

// ===== Auth state =====
onAuthStateChanged(auth, async (user)=>{
  if (!user){ showLogin(); return; }
  state.uid = user.uid;
  try{
    const snap = await getDoc(doc(db,'users',user.uid));
    if (snap.exists()){
      const d=snap.data();
      state.name = d.name || state.name;
      state.points = d.points ?? state.points;
      state.completedCount = d.completedCount ?? state.completedCount;
      if (Array.isArray(d.completedList)) state.completedList = d.completedList;
    } else {
      await setDoc(doc(db,'users',user.uid),{ name: user.displayName||'', points:state.points, completedCount:state.completedCount, completedList: state.completedList || [], createdAt: serverTimestamp() },{merge:true});
    }
  }catch(e){ console.warn('load user failed', e); }
  showApp(); renderStats(); renderLearningPath(); renderStaticScenarios();
});

// ===== Init =====
(function init(){
  setupEvents();
  renderStats();
  renderLearningPath(); renderStaticScenarios();
  ensureVFObserver();
  showLogin();
})();
