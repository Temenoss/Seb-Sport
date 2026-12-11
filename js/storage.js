import { DEFAULT_TABATA } from './data.js';

const STORAGE_KEY = 'seb_sport_state_v1';

const DEFAULT_STATE = {
  prefs: {
    sound: true,
    voice: true,
    vibrate: true,
    includeWarmup: false,
    decompressionDuration: 300,
    tractionsSets: 4
  },
  tabata: { ...DEFAULT_TABATA },
  customRoutines: [],
  history: []
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return deepClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      prefs: { ...DEFAULT_STATE.prefs, ...(parsed.prefs || {}) },
      tabata: { ...DEFAULT_STATE.tabata, ...(parsed.tabata || {}) },
      customRoutines: Array.isArray(parsed.customRoutines) ? parsed.customRoutines : [],
      history: Array.isArray(parsed.history) ? parsed.history : []
    };
  } catch {
    return deepClone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Impossible de sauvegarder dans LocalStorage:', err);
  }
}

export function addHistoryEntry(state, entry) {
  const record = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toISOString(),
    name: entry.name,
    category: entry.category || 'custom',
    durationSec: Math.max(1, Math.round(entry.durationSec || 0))
  };
  state.history.unshift(record);
  if (state.history.length > 500) {
    state.history = state.history.slice(0, 500);
  }
  saveState(state);
  return record;
}

export function deleteHistoryEntry(state, id) {
  state.history = state.history.filter((item) => item.id !== id);
  saveState(state);
}

export function exportBackupJson(state) {
  const payload = {
    app: 'Seb Sport',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `seb-sport-sauvegarde-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseImportedBackup(text) {
  const parsed = JSON.parse(text);
  const data = parsed && parsed.data ? parsed.data : parsed;
  if (!data || typeof data !== 'object') {
    throw new Error('Format JSON invalide');
  }
  return {
    prefs: { ...DEFAULT_STATE.prefs, ...(data.prefs || {}) },
    tabata: { ...DEFAULT_STATE.tabata, ...(data.tabata || {}) },
    customRoutines: Array.isArray(data.customRoutines) ? data.customRoutines : [],
    history: Array.isArray(data.history) ? data.history : []
  };
}

export function getLocalDateKey(dateLike) {
  const d = new Date(dateLike);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getWeekStats(history) {
  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7; // Monday = 0, Sunday = 6
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
  monday.setHours(0, 0, 0, 0);

  const activeDayKeys = new Set(history.map((h) => getLocalDateKey(h.date)));
  const todayKey = getLocalDateKey(now);

  const weekDays = [];
  const labels = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  let sessionsThisWeek = 0;

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = getLocalDateKey(d);
    weekDays.push({
      label: labels[i],
      key,
      isToday: key === todayKey,
      done: activeDayKeys.has(key)
    });
  }

  for (const h of history) {
    if (new Date(h.date) >= monday) {
      sessionsThisWeek++;
    }
  }

  // Compute current streak (consecutive active days ending today or yesterday)
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDayKeys.has(getLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDayKeys.has(getLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    sessionsThisWeek,
    totalSessions: history.length,
    streak,
    weekDays,
    activeDayKeys
  };
}
