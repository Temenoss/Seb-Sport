import {
  TABATA_PRESETS,
  MORNING_BACK_ROUTINE,
  CALISTHENICS_GOLDEN_RULE,
  CALISTHENICS_WARMUP,
  CALISTHENICS_SESSIONS
} from './data.js';
import {
  loadState,
  saveState,
  addHistoryEntry,
  deleteHistoryEntry,
  exportBackupJson,
  parseImportedBackup,
  getWeekStats,
  getLocalDateKey
} from './storage.js';
import { feedback } from './feedback.js';
import {
  WorkoutRunner,
  buildTabataSteps,
  buildRoutineSteps,
  formatTime,
  formatHumanDuration
} from './timer.js';

const RING_CIRCUMFERENCE = 2 * Math.PI * 114;

const state = loadState();
let selectedCalisthenicsIdx = 0;
let deferredInstallPrompt = null;
let calendarMonthOffset = 0;
let editorExercises = [];

feedback.setPrefs(state.prefs);

const runner = new WorkoutRunner({
  onUpdate: (snap) => renderRunner(snap),
  onComplete: (result) => {
    addHistoryEntry(state, result);
    renderAllMotivationViews();
    showToast(`Séance enregistrée (${formatHumanDuration(result.durationSec)}) !`);
  }
});

// ==========================================================================
// UTILITY HELPERS
// ==========================================================================

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, isError = false) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function estimateRoutineDuration(routine) {
  let total = routine.exercises[0]?.type === 'timer' ? (routine.prepTime ?? 5) : 0;
  routine.exercises.forEach((ex, i) => {
    const sets = Math.max(1, Number(ex.sets) || 1);
    const rest = Math.max(0, Number(ex.rest) || 0);
    const workSec = ex.type === 'timer' ? Number(ex.duration) || 30 : 40;
    total += sets * workSec;
    const restCount = i === routine.exercises.length - 1 ? sets - 1 : sets;
    total += Math.max(0, restCount) * rest;
  });
  return total;
}

function getEffectiveMorningRoutine() {
  const clone = JSON.parse(JSON.stringify(MORNING_BACK_ROUTINE));
  clone.exercises[0].duration = state.prefs.decompressionDuration || 300;
  return clone;
}

function getEffectiveCalisthenicsSession(idx) {
  const clone = JSON.parse(JSON.stringify(CALISTHENICS_SESSIONS[idx]));
  if (idx === 0 && clone.exercises[0]) {
    clone.exercises[0].sets = state.prefs.tractionsSets || 4;
  }
  if (state.prefs.includeWarmup) {
    clone.exercises.unshift(JSON.parse(JSON.stringify(CALISTHENICS_WARMUP)));
  }
  return clone;
}

// ==========================================================================
// TAB NAVIGATION & HEADER PREFS
// ==========================================================================

function setupNavigation() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const panels = document.querySelectorAll('.tab-panel');

  navBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      navBtns.forEach((b) => b.classList.toggle('active', b === btn));
      panels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  });
}

function renderPrefButtons() {
  document.getElementById('btn-toggle-sound').classList.toggle('active', !!state.prefs.sound);
  document.getElementById('btn-toggle-voice').classList.toggle('active', !!state.prefs.voice);
  document.getElementById('btn-toggle-vibrate').classList.toggle('active', !!state.prefs.vibrate);
  document.getElementById('runner-sound-toggle').textContent = state.prefs.sound ? '🔊' : '🔇';
}

function setupHeaderControls() {
  document.getElementById('btn-toggle-sound').addEventListener('click', () => {
    state.prefs.sound = !state.prefs.sound;
    feedback.setPrefs(state.prefs);
    saveState(state);
    renderPrefButtons();
    if (state.prefs.sound) feedback.beepCountdown();
    showToast(state.prefs.sound ? 'Bips sonores activés' : 'Bips sonores coupés');
  });

  document.getElementById('btn-toggle-voice').addEventListener('click', () => {
    state.prefs.voice = !state.prefs.voice;
    feedback.setPrefs(state.prefs);
    saveState(state);
    renderPrefButtons();
    if (state.prefs.voice) feedback.speak('Coach vocal activé');
    else feedback.stopSpeech();
    showToast(state.prefs.voice ? 'Voix française activée' : 'Voix française désactivée');
  });

  document.getElementById('btn-toggle-vibrate').addEventListener('click', () => {
    state.prefs.vibrate = !state.prefs.vibrate;
    feedback.setPrefs(state.prefs);
    saveState(state);
    renderPrefButtons();
    if (state.prefs.vibrate) feedback.vibrate(70);
    showToast(state.prefs.vibrate ? 'Vibrations activées' : 'Vibrations désactivées');
  });

  document.getElementById('btn-history-open').addEventListener('click', openHistoryModal);

  feedback.onWakeLockChange = (locked) => {
    document.getElementById('runner-wakelock').classList.toggle('hidden', !locked);
  };

  // Offline / online badge
  const updateOnline = () => {
    const badge = document.getElementById('offline-badge');
    badge.textContent = navigator.onLine ? 'Hors-ligne prêt' : 'Mode hors-ligne actif';
  };
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  updateOnline();
}

// ==========================================================================
// TAB 1: TABATA / TIMER LIBRE
// ==========================================================================

const TABATA_LIMITS = {
  prep: { min: 0, max: 60 },
  work: { min: 5, max: 600 },
  rest: { min: 0, max: 300 },
  cycles: { min: 1, max: 50 },
  sets: { min: 1, max: 20 },
  longRest: { min: 0, max: 300 }
};

function renderTabata() {
  const t = state.tabata;
  document.getElementById('val-prep').textContent = `${t.prep}s`;
  document.getElementById('val-work').textContent = t.work >= 60 ? formatTime(t.work) : `${t.work}s`;
  document.getElementById('val-rest').textContent = t.rest >= 60 ? formatTime(t.rest) : `${t.rest}s`;
  document.getElementById('val-cycles').textContent = String(t.cycles);
  document.getElementById('val-sets').textContent = String(t.sets);
  document.getElementById('val-longRest').textContent = t.longRest >= 60 ? formatTime(t.longRest) : `${t.longRest}s`;

  const steps = buildTabataSteps(t);
  const totalSec = steps.reduce((acc, s) => acc + (s.duration || 0), 0);
  document.getElementById('tabata-total-time').textContent = formatTime(totalSec);
  const totalEfforts = t.cycles * t.sets;
  document.getElementById('tabata-total-intervals').textContent = `${totalEfforts} effort${totalEfforts > 1 ? 's' : ''}`;

  const presetsEl = document.getElementById('tabata-presets');
  presetsEl.innerHTML = TABATA_PRESETS.map((p) => {
    const isMatch =
      p.prep === t.prep &&
      p.work === t.work &&
      p.rest === t.rest &&
      p.cycles === t.cycles &&
      p.sets === t.sets &&
      p.longRest === t.longRest;
    return `<button type="button" class="preset-chip${isMatch ? ' active' : ''}" data-preset="${p.id}">${escapeHtml(p.name)}</button>`;
  }).join('');

  presetsEl.querySelectorAll('.preset-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = TABATA_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (!found) return;
      state.tabata = {
        prep: found.prep,
        work: found.work,
        rest: found.rest,
        cycles: found.cycles,
        sets: found.sets,
        longRest: found.longRest
      };
      saveState(state);
      renderTabata();
    });
  });
}

function setupTabataControls() {
  document.querySelectorAll('#tab-timer .step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const field = btn.dataset.field;
      const delta = Number(btn.dataset.delta);
      const lim = TABATA_LIMITS[field];
      if (!lim) return;
      state.tabata[field] = Math.max(lim.min, Math.min(lim.max, (state.tabata[field] || 0) + delta));
      saveState(state);
      renderTabata();
    });
  });

  document.getElementById('btn-start-tabata').addEventListener('click', () => {
    const t = state.tabata;
    const steps = buildTabataSteps(t);
    openRunner({
      name: `Timer ${t.work}s/${t.rest}s (${t.cycles}×${t.sets})`,
      category: 'timer',
      steps
    });
  });
}

// ==========================================================================
// EXERCISE CARD RENDERER (SHARED)
// ==========================================================================

function renderExerciseCardHtml(ex, idx, options = {}) {
  const isTimer = ex.type === 'timer';
  const formatSummary = isTimer
    ? `${formatHumanDuration(ex.duration)}${ex.sets > 1 ? ` × ${ex.sets} passages` : ''}`
    : ex.repsLabel || `${ex.sets} série${ex.sets > 1 ? 's' : ''}`;

  const restLabel = ex.rest > 0 ? `Repos : ${ex.rest}s` : 'Sans repos après';

  let adjustHtml = '';
  if (options.onDurationAdjust && ex.adjustableDuration) {
    adjustHtml = `
      <div class="inline-adjust">
        <span>Durée réglable (1 à 10 min) :</span>
        <div class="inline-adjust-controls">
          <button type="button" class="mini-step-btn" data-action="dur-minus">−30s</button>
          <strong>${formatHumanDuration(ex.duration)}</strong>
          <button type="button" class="mini-step-btn" data-action="dur-plus">+30s</button>
        </div>
      </div>`;
  }
  if (options.onSetsAdjust && ex.adjustableSets) {
    adjustHtml = `
      <div class="inline-adjust">
        <span>Nombre de séries :</span>
        <div class="inline-adjust-controls">
          <button type="button" class="mini-step-btn" data-action="sets-3" ${ex.sets === 3 ? 'style="border-color:var(--green);color:var(--green-bright)"' : ''}>3 séries</button>
          <button type="button" class="mini-step-btn" data-action="sets-4" ${ex.sets === 4 ? 'style="border-color:var(--green);color:var(--green-bright)"' : ''}>4 séries</button>
        </div>
      </div>`;
  }

  return `
    <article class="exercise-card">
      <div class="exercise-card-header">
        <div class="exercise-title-wrap">
          <span class="exercise-index">${idx + 1}</span>
          <h3 class="exercise-name">${escapeHtml(ex.name)}</h3>
        </div>
        <span class="type-badge ${isTimer ? 'timer' : 'reps'}">${isTimer ? 'Chrono' : 'Répétitions'}</span>
      </div>

      <div class="exercise-format-row">
        <span class="format-pill">${escapeHtml(formatSummary)}</span>
        <span class="format-pill">${escapeHtml(restLabel)}</span>
      </div>

      ${adjustHtml}

      ${ex.instructions ? `<p class="exercise-desc">${escapeHtml(ex.instructions)}</p>` : ''}

      ${
        ex.keyPoint
          ? `<div class="safety-tip">
               <strong>🛡️ Point clé sécurité</strong>
               ${escapeHtml(ex.keyPoint)}
             </div>`
          : ''
      }
    </article>
  `;
}

// ==========================================================================
// TAB 2: ROUTINE DOS (MATIN)
// ==========================================================================

function renderDosTab() {
  const routine = getEffectiveMorningRoutine();
  const est = estimateRoutineDuration(routine);
  const container = document.getElementById('dos-container');

  container.innerHTML = `
    <div class="hero-card">
      <span class="hero-tag">Routine Matin • Bas du dos</span>
      <h2>${escapeHtml(routine.name)}</h2>
      <p>${escapeHtml(routine.objective)}</p>
      <div class="hero-meta-row">
        <span class="meta-chip">${routine.exercises.length} exercices</span>
        <span class="meta-chip">≈ ${formatHumanDuration(est)}</span>
        <span class="meta-chip">Zéro douleur</span>
      </div>
      <button type="button" id="btn-launch-dos" class="btn-primary btn-xl">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>
        <span>LANCER LA ROUTINE DOS</span>
      </button>
    </div>

    <div class="exercise-list">
      ${routine.exercises.map((ex, i) => renderExerciseCardHtml(ex, i, { onDurationAdjust: true })).join('')}
    </div>
  `;

  container.querySelector('#btn-launch-dos').addEventListener('click', () => {
    const r = getEffectiveMorningRoutine();
    openRunner({
      name: r.shortName || r.name,
      category: 'dos',
      steps: buildRoutineSteps(r)
    });
  });

  container.querySelector('[data-action="dur-minus"]')?.addEventListener('click', () => {
    state.prefs.decompressionDuration = Math.max(60, (state.prefs.decompressionDuration || 300) - 30);
    saveState(state);
    renderDosTab();
  });

  container.querySelector('[data-action="dur-plus"]')?.addEventListener('click', () => {
    state.prefs.decompressionDuration = Math.min(600, (state.prefs.decompressionDuration || 300) + 30);
    saveState(state);
    renderDosTab();
  });
}

// ==========================================================================
// TAB 3: CALISTHÉNIE (PROTECTION DOS)
// ==========================================================================

function renderCalisthenieTab() {
  const container = document.getElementById('calisthenie-container');
  const session = getEffectiveCalisthenicsSession(selectedCalisthenicsIdx);
  const est = estimateRoutineDuration(session);

  container.innerHTML = `
    <div class="golden-rule-card">
      <div class="golden-rule-title">🛡️ RÈGLE D'OR — PROTECTION DOS</div>
      <p>${escapeHtml(CALISTHENICS_GOLDEN_RULE)}</p>
    </div>

    <div class="warmup-card">
      <div class="warmup-top">
        <div>
          <div class="warmup-title">Échauffement optionnel (2 min 30)</div>
          <div class="warmup-sub">Corde à sauter légère ou montées de genoux lentes</div>
        </div>
        <span class="type-badge timer">150s</span>
      </div>
      <div class="warmup-actions">
        <label class="toggle-label">
          <input type="checkbox" id="chk-include-warmup" ${state.prefs.includeWarmup ? 'checked' : ''}>
          <span>Inclure au début de la séance</span>
        </label>
        <button type="button" id="btn-launch-warmup" class="btn-secondary btn-sm">Lancer seul</button>
      </div>
    </div>

    <div class="session-tabs">
      ${CALISTHENICS_SESSIONS.map(
        (s, idx) => `
        <button type="button" class="session-tab-btn${idx === selectedCalisthenicsIdx ? ' active' : ''}" data-cal-idx="${idx}">
          ${escapeHtml(s.tabLabel).replace('\n', '<br>')}
        </button>`
      ).join('')}
    </div>

    <div class="hero-card">
      <span class="hero-tag">Calisthénie • Spécial Protection Dos</span>
      <h2>${escapeHtml(session.name)}</h2>
      <p>${escapeHtml(session.objective)}</p>
      <div class="hero-meta-row">
        <span class="meta-chip">${session.exercises.length} exercices</span>
        <span class="meta-chip">≈ ${formatHumanDuration(est)}</span>
        ${state.prefs.includeWarmup ? '<span class="meta-chip">+ Échauffement inclus</span>' : ''}
      </div>
      <button type="button" id="btn-launch-cali" class="btn-primary btn-xl">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>
        <span>LANCER CETTE SÉANCE</span>
      </button>
    </div>

    <div class="exercise-list">
      ${session.exercises.map((ex, i) => renderExerciseCardHtml(ex, i, { onSetsAdjust: true })).join('')}
    </div>
  `;

  container.querySelector('#chk-include-warmup').addEventListener('change', (e) => {
    state.prefs.includeWarmup = e.target.checked;
    saveState(state);
    renderCalisthenieTab();
  });

  container.querySelector('#btn-launch-warmup').addEventListener('click', () => {
    openRunner({
      name: 'Échauffement Calisthénie',
      category: 'calisthenie',
      steps: buildRoutineSteps({
        name: 'Échauffement',
        prepTime: 5,
        exercises: [{ ...CALISTHENICS_WARMUP, rest: 0 }]
      })
    });
  });

  container.querySelectorAll('.session-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCalisthenicsIdx = Number(btn.dataset.calIdx);
      renderCalisthenieTab();
    });
  });

  container.querySelector('#btn-launch-cali').addEventListener('click', () => {
    const eff = getEffectiveCalisthenicsSession(selectedCalisthenicsIdx);
    openRunner({
      name: eff.name,
      category: 'calisthenie',
      steps: buildRoutineSteps(eff)
    });
  });

  container.querySelector('[data-action="sets-3"]')?.addEventListener('click', () => {
    state.prefs.tractionsSets = 3;
    saveState(state);
    renderCalisthenieTab();
  });

  container.querySelector('[data-action="sets-4"]')?.addEventListener('click', () => {
    state.prefs.tractionsSets = 4;
    saveState(state);
    renderCalisthenieTab();
  });
}

// ==========================================================================
// TAB 4: MES SÉANCES, HISTORIQUE & BACKUP JSON
// ==========================================================================

function buildWeekStripHtml(stats) {
  return `
    <div class="week-strip">
      ${stats.weekDays
        .map(
          (d) => `
          <div class="day-dot-cell">
            <span class="day-dot${d.done ? ' done' : ''}${d.isToday ? ' today' : ''}">${d.done ? '✓' : ''}</span>
            <span>${d.label}</span>
          </div>`
        )
        .join('')}
    </div>
  `;
}

function renderAllMotivationViews() {
  const stats = getWeekStats(state.history);
  document.getElementById('header-week-count').textContent = `${stats.sessionsThisWeek}/sem`;

  // Compact motivation strip under Tabata tab
  const timerStrip = document.getElementById('timer-week-strip');
  timerStrip.innerHTML = `
    <div class="row-between" style="margin-bottom:10px;align-items:center">
      <div>
        <strong style="font-size:0.95rem">Activité de la semaine</strong>
        <div class="muted" style="font-size:0.8rem">${stats.sessionsThisWeek} séance${stats.sessionsThisWeek > 1 ? 's' : ''} • Série active : ${stats.streak} j</div>
      </div>
      <button type="button" class="btn-secondary btn-sm" id="btn-open-hist-inline">Calendrier</button>
    </div>
    ${buildWeekStripHtml(stats)}
  `;
  timerStrip.querySelector('#btn-open-hist-inline').addEventListener('click', openHistoryModal);

  // Full summary in Mes Séances tab
  const summaryEl = document.getElementById('custom-history-summary');
  summaryEl.innerHTML = `
    <div class="row-between" style="margin-bottom:12px;align-items:center">
      <h3 style="margin:0;font-size:1.05rem">Suivi &amp; Motivation</h3>
      <button type="button" class="btn-secondary btn-sm" id="btn-open-hist-custom">Voir le calendrier</button>
    </div>
    <div class="stats-row">
      <div class="stat-box">
        <div class="stat-num">${stats.sessionsThisWeek}</div>
        <div class="stat-lbl">Cette sem.</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${stats.streak}j</div>
        <div class="stat-lbl">Série active</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${stats.totalSessions}</div>
        <div class="stat-lbl">Total</div>
      </div>
    </div>
    ${buildWeekStripHtml(stats)}
  `;
  summaryEl.querySelector('#btn-open-hist-custom').addEventListener('click', openHistoryModal);
}

function renderCustomTab() {
  const listEl = document.getElementById('custom-routines-list');

  if (state.customRoutines.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <p style="margin:0 0 10px;font-weight:700;color:var(--text)">Aucune séance personnalisée pour l'instant.</p>
        <p style="margin:0;font-size:0.86rem">Cliquez sur <strong>+ Nouvelle</strong> ou dupliquez une routine intégrée ci-dessous.</p>
      </div>
    `;
  } else {
    listEl.innerHTML = state.customRoutines
      .map((r) => {
        const est = estimateRoutineDuration(r);
        return `
          <article class="custom-routine-card">
            <h4>${escapeHtml(r.name)}</h4>
            ${r.objective ? `<p class="muted" style="margin:0 0 8px">${escapeHtml(r.objective)}</p>` : ''}
            <div class="hero-meta-row" style="margin-bottom:0">
              <span class="meta-chip">${r.exercises.length} exercice${r.exercises.length > 1 ? 's' : ''}</span>
              <span class="meta-chip">≈ ${formatHumanDuration(est)}</span>
            </div>
            <div class="custom-routine-actions">
              <button type="button" class="btn-primary btn-sm" data-run-custom="${r.id}">▶ Lancer</button>
              <button type="button" class="btn-secondary btn-sm" data-edit-custom="${r.id}">Modifier</button>
              <button type="button" class="btn-secondary btn-sm" data-dup-custom="${r.id}">Dupliquer</button>
              <button type="button" class="btn-danger" data-del-custom="${r.id}">Supprimer</button>
            </div>
          </article>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-run-custom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = state.customRoutines.find((x) => x.id === btn.dataset.runCustom);
        if (!r || !r.exercises.length) {
          showToast('Ajoutez au moins un exercice avant de lancer.', true);
          return;
        }
        openRunner({ name: r.name, category: 'custom', steps: buildRoutineSteps(r) });
      });
    });

    listEl.querySelectorAll('[data-edit-custom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = state.customRoutines.find((x) => x.id === btn.dataset.editCustom);
        if (r) openEditorModal(r);
      });
    });

    listEl.querySelectorAll('[data-dup-custom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = state.customRoutines.find((x) => x.id === btn.dataset.dupCustom);
        if (!r) return;
        const copy = JSON.parse(JSON.stringify(r));
        copy.id = `custom-${Date.now()}`;
        copy.name = `${copy.name} (copie)`;
        state.customRoutines.unshift(copy);
        saveState(state);
        renderCustomTab();
        showToast('Séance dupliquée !');
      });
    });

    listEl.querySelectorAll('[data-del-custom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = state.customRoutines.find((x) => x.id === btn.dataset.delCustom);
        if (!r) return;
        if (!confirm(`Supprimer la séance « ${r.name} » ?`)) return;
        state.customRoutines = state.customRoutines.filter((x) => x.id !== r.id);
        saveState(state);
        renderCustomTab();
        showToast('Séance supprimée.');
      });
    });
  }

  // Clone built-in routines buttons
  const cloneBox = document.getElementById('clone-builtin-buttons');
  const builtins = [
    { id: 'dos', label: '+ Routine Dos (Matin)', source: () => getEffectiveMorningRoutine() },
    ...CALISTHENICS_SESSIONS.map((s, idx) => ({
      id: `cal-${idx}`,
      label: `+ Calisthénie S${idx + 1}`,
      source: () => getEffectiveCalisthenicsSession(idx)
    }))
  ];

  cloneBox.innerHTML = builtins
    .map((b) => `<button type="button" class="btn-secondary btn-sm" data-clone-builtin="${b.id}">${escapeHtml(b.label)}</button>`)
    .join('');

  cloneBox.querySelectorAll('[data-clone-builtin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = builtins.find((b) => b.id === btn.dataset.cloneBuiltin);
      if (!target) return;
      const copy = JSON.parse(JSON.stringify(target.source()));
      copy.id = `custom-${Date.now()}`;
      copy.name = `${copy.name} (perso)`;
      state.customRoutines.unshift(copy);
      saveState(state);
      renderCustomTab();
      showToast('Copiée dans Mes Séances !');
    });
  });
}

function setupBackupControls() {
  document.getElementById('btn-new-routine').addEventListener('click', () => openEditorModal(null));

  document.getElementById('btn-export-json').addEventListener('click', () => {
    exportBackupJson(state);
    showToast('Sauvegarde JSON téléchargée !');
  });

  document.getElementById('input-import-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedBackup(text);
      state.prefs = imported.prefs;
      state.tabata = imported.tabata;
      state.customRoutines = imported.customRoutines;
      state.history = imported.history;
      feedback.setPrefs(state.prefs);
      saveState(state);
      renderPrefButtons();
      renderTabata();
      renderDosTab();
      renderCalisthenieTab();
      renderCustomTab();
      renderAllMotivationViews();
      showToast('Sauvegarde JSON importée avec succès !');
    } catch {
      showToast('Fichier JSON invalide ou corrompu.', true);
    } finally {
      e.target.value = '';
    }
  });
}

// ==========================================================================
// CUSTOM ROUTINE EDITOR MODAL
// ==========================================================================

function openEditorModal(routine) {
  const modal = document.getElementById('editor-modal');
  document.getElementById('editor-modal-title').textContent = routine ? 'Modifier la séance' : 'Nouvelle séance';
  document.getElementById('edit-routine-id').value = routine?.id || '';
  document.getElementById('edit-routine-name').value = routine?.name || '';
  document.getElementById('edit-routine-objective').value = routine?.objective || '';
  document.getElementById('edit-routine-rule').value = routine?.goldenRule || '';

  editorExercises = routine
    ? JSON.parse(JSON.stringify(routine.exercises))
    : [
        {
          id: `ex-${Date.now()}`,
          name: '',
          type: 'reps',
          sets: 3,
          duration: 45,
          repsLabel: '3 séries de 12 rép',
          rest: 60,
          instructions: '',
          keyPoint: ''
        }
      ];

  renderEditorExercises();
  modal.classList.remove('hidden');
}

function closeEditorModal() {
  document.getElementById('editor-modal').classList.add('hidden');
}

function syncEditorExercisesFromDom() {
  const items = document.querySelectorAll('#editor-exercises-list .editor-ex-item');
  editorExercises = Array.from(items).map((el, i) => ({
    id: el.dataset.exId || `ex-${Date.now()}-${i}`,
    name: el.querySelector('.ex-name').value.trim(),
    type: el.querySelector('.ex-type').value,
    sets: Math.max(1, Number(el.querySelector('.ex-sets').value) || 1),
    duration: Math.max(5, Number(el.querySelector('.ex-duration').value) || 45),
    repsLabel: el.querySelector('.ex-reps').value.trim(),
    rest: Math.max(0, Number(el.querySelector('.ex-rest').value) || 0),
    instructions: el.querySelector('.ex-instructions').value.trim(),
    keyPoint: el.querySelector('.ex-keypoint').value.trim()
  }));
}

function renderEditorExercises() {
  const list = document.getElementById('editor-exercises-list');
  list.innerHTML = editorExercises
    .map(
      (ex, idx) => `
      <div class="editor-ex-item" data-ex-id="${escapeHtml(ex.id)}">
        <div class="editor-ex-top">
          <span class="editor-ex-num">EXERCICE ${idx + 1}</span>
          <div class="editor-ex-tools">
            <button type="button" class="mini-step-btn" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="mini-step-btn" data-move-down="${idx}" ${idx === editorExercises.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="btn-danger" data-remove-ex="${idx}" style="padding:5px 9px">✕</button>
          </div>
        </div>

        <div class="form-group">
          <label>Nom de l'exercice *</label>
          <input type="text" class="ex-name" required value="${escapeHtml(ex.name)}" placeholder="Ex: Gainage planche">
        </div>

        <div class="form-row-3">
          <div class="form-group">
            <label>Type</label>
            <select class="ex-type">
              <option value="reps" ${ex.type === 'reps' ? 'selected' : ''}>Répétitions</option>
              <option value="timer" ${ex.type === 'timer' ? 'selected' : ''}>Chrono</option>
            </select>
          </div>
          <div class="form-group">
            <label>Séries / Passages</label>
            <input type="number" class="ex-sets" min="1" max="20" value="${Number(ex.sets) || 1}">
          </div>
          <div class="form-group">
            <label>Repos (sec)</label>
            <input type="number" class="ex-rest" min="0" max="300" step="5" value="${Number(ex.rest) ?? 45}">
          </div>
        </div>

        <div class="form-row-2">
          <div class="form-group ex-dur-wrap${ex.type === 'timer' ? '' : ' hidden'}">
            <label>Durée (secondes)</label>
            <input type="number" class="ex-duration" min="5" max="900" step="5" value="${Number(ex.duration) || 45}">
          </div>
          <div class="form-group ex-reps-wrap${ex.type === 'reps' ? '' : ' hidden'}">
            <label>Format répétitions</label>
            <input type="text" class="ex-reps" value="${escapeHtml(ex.repsLabel || '')}" placeholder="Ex: 3 séries de 12 rép">
          </div>
        </div>

        <div class="form-group">
          <label>Consigne technique</label>
          <textarea class="ex-instructions" placeholder="Position, tempo, respiration...">${escapeHtml(ex.instructions || '')}</textarea>
        </div>

        <div class="form-group">
          <label>🛡️ Point clé sécurité</label>
          <input type="text" class="ex-keypoint" value="${escapeHtml(ex.keyPoint || '')}" placeholder="Ex: Garder le dos neutre, abdos engagés">
        </div>
      </div>
    `
    )
    .join('');

  list.querySelectorAll('.ex-type').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const card = e.target.closest('.editor-ex-item');
      const isTimer = e.target.value === 'timer';
      card.querySelector('.ex-dur-wrap').classList.toggle('hidden', !isTimer);
      card.querySelector('.ex-reps-wrap').classList.toggle('hidden', isTimer);
    });
  });

  list.querySelectorAll('[data-move-up]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncEditorExercisesFromDom();
      const idx = Number(btn.dataset.moveUp);
      if (idx > 0) {
        [editorExercises[idx - 1], editorExercises[idx]] = [editorExercises[idx], editorExercises[idx - 1]];
        renderEditorExercises();
      }
    });
  });

  list.querySelectorAll('[data-move-down]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncEditorExercisesFromDom();
      const idx = Number(btn.dataset.moveDown);
      if (idx < editorExercises.length - 1) {
        [editorExercises[idx + 1], editorExercises[idx]] = [editorExercises[idx], editorExercises[idx + 1]];
        renderEditorExercises();
      }
    });
  });

  list.querySelectorAll('[data-remove-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncEditorExercisesFromDom();
      const idx = Number(btn.dataset.removeEx);
      editorExercises.splice(idx, 1);
      renderEditorExercises();
    });
  });
}

function setupEditorModal() {
  document.getElementById('editor-close').addEventListener('click', closeEditorModal);
  document.getElementById('editor-cancel').addEventListener('click', closeEditorModal);

  document.getElementById('btn-add-exercise').addEventListener('click', () => {
    syncEditorExercisesFromDom();
    editorExercises.push({
      id: `ex-${Date.now()}`,
      name: '',
      type: 'reps',
      sets: 3,
      duration: 45,
      repsLabel: '3 séries de 12 rép',
      rest: 45,
      instructions: '',
      keyPoint: ''
    });
    renderEditorExercises();
  });

  document.getElementById('routine-editor-form').addEventListener('submit', (e) => {
    e.preventDefault();
    syncEditorExercisesFromDom();
    const name = document.getElementById('edit-routine-name').value.trim();
    if (!name) return;

    const validExercises = editorExercises.filter((ex) => ex.name.length > 0);
    if (validExercises.length === 0) {
      showToast('Ajoutez au moins un exercice avec un nom.', true);
      return;
    }

    const existingId = document.getElementById('edit-routine-id').value;
    const routineObj = {
      id: existingId || `custom-${Date.now()}`,
      category: 'custom',
      name,
      objective: document.getElementById('edit-routine-objective').value.trim(),
      goldenRule: document.getElementById('edit-routine-rule').value.trim(),
      prepTime: 5,
      exercises: validExercises
    };

    if (existingId) {
      const idx = state.customRoutines.findIndex((r) => r.id === existingId);
      if (idx >= 0) state.customRoutines[idx] = routineObj;
      else state.customRoutines.unshift(routineObj);
    } else {
      state.customRoutines.unshift(routineObj);
    }

    saveState(state);
    renderCustomTab();
    closeEditorModal();
    showToast('Séance enregistrée !');
  });
}

// ==========================================================================
// HISTORY & CALENDAR MODAL
// ==========================================================================

function openHistoryModal() {
  calendarMonthOffset = 0;
  renderHistoryModal();
  document.getElementById('history-modal').classList.remove('hidden');
}

function renderHistoryModal() {
  const stats = getWeekStats(state.history);
  const now = new Date();
  const viewDate = new Date(now.getFullYear(), now.getMonth() + calendarMonthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const firstDow = (viewDate.getDay() + 6) % 7; // Mon = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = getLocalDateKey(now);

  let calCells = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
    .map((d) => `<div class="cal-dow">${d}</div>`)
    .join('');

  for (let i = 0; i < firstDow; i++) {
    calCells += '<div class="cal-day empty"></div>';
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isActive = stats.activeDayKeys.has(key);
    const isToday = key === todayKey;
    calCells += `<div class="cal-day${isActive ? ' active' : ''}${isToday ? ' today' : ''}">${day}</div>`;
  }

  const recent = state.history.slice(0, 25);
  const logHtml =
    recent.length === 0
      ? '<div class="empty-state">Aucune séance enregistrée pour le moment. Lancez votre première routine !</div>'
      : `<div class="history-log-list">
          ${recent
            .map((h) => {
              const d = new Date(h.date);
              const dateTxt = d.toLocaleDateString('fr-FR', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
              });
              return `
                <div class="history-log-item">
                  <div>
                    <div class="history-log-name">${escapeHtml(h.name)}</div>
                    <div class="history-log-meta">${escapeHtml(dateTxt)} • ${formatHumanDuration(h.durationSec)}</div>
                  </div>
                  <button type="button" class="btn-danger" data-del-hist="${h.id}" style="padding:6px 9px">✕</button>
                </div>`;
            })
            .join('')}
        </div>`;

  const body = document.getElementById('history-modal-content');
  body.innerHTML = `
    <div class="stats-row">
      <div class="stat-box">
        <div class="stat-num">${stats.sessionsThisWeek}</div>
        <div class="stat-lbl">Cette semaine</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${stats.streak}j</div>
        <div class="stat-lbl">Série active</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${stats.totalSessions}</div>
        <div class="stat-lbl">Total séances</div>
      </div>
    </div>

    <div class="calendar-header">
      <button type="button" class="mini-step-btn" id="cal-prev">◀</button>
      <strong style="text-transform:capitalize">${escapeHtml(monthLabel)}</strong>
      <button type="button" class="mini-step-btn" id="cal-next">▶</button>
    </div>

    <div class="calendar-grid">${calCells}</div>

    <h4 style="margin:14px 0 4px">Séances récentes</h4>
    ${logHtml}
  `;

  body.querySelector('#cal-prev').addEventListener('click', () => {
    calendarMonthOffset--;
    renderHistoryModal();
  });

  body.querySelector('#cal-next').addEventListener('click', () => {
    calendarMonthOffset++;
    renderHistoryModal();
  });

  body.querySelectorAll('[data-del-hist]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deleteHistoryEntry(state, btn.dataset.delHist);
      renderAllMotivationViews();
      renderHistoryModal();
    });
  });
}

function setupHistoryModal() {
  document.getElementById('history-close').addEventListener('click', () => {
    document.getElementById('history-modal').classList.add('hidden');
  });
}

// ==========================================================================
// FULL-SCREEN WORKOUT RUNNER UI
// ==========================================================================

function openRunner(config) {
  document.getElementById('runner-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  runner.start(config);
}

function closeRunner() {
  runner.stop(true);
  document.getElementById('runner-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

function renderRunner(snap) {
  const overlay = document.getElementById('runner-overlay');
  const step = snap.step;

  document.getElementById('runner-title').textContent = snap.sessionName;
  document.getElementById('runner-progress-fill').style.width = `${Math.round(snap.progress * 100)}%`;
  document.getElementById('runner-elapsed').textContent = `Temps ${formatTime(snap.elapsedSec)}`;

  const timerView = document.getElementById('runner-timer-view');
  const repsView = document.getElementById('runner-reps-view');
  const doneView = document.getElementById('runner-done-view');
  const guidanceEl = document.getElementById('runner-guidance');
  const controlsEl = document.getElementById('runner-controls');

  if (snap.done) {
    overlay.dataset.phase = 'done';
    document.getElementById('runner-step-counter').textContent = 'Terminé';
    document.getElementById('runner-phase-badge').textContent = 'TERMINÉ';
    document.getElementById('runner-exercise-name').textContent = snap.sessionName;
    document.getElementById('runner-subtitle').textContent = 'Excellent travail !';
    timerView.classList.add('hidden');
    repsView.classList.add('hidden');
    guidanceEl.classList.add('hidden');
    controlsEl.classList.add('hidden');
    doneView.classList.remove('hidden');
    document.getElementById('runner-done-summary').textContent = `Durée totale : ${formatHumanDuration(snap.elapsedSec)} — enregistrée dans votre historique.`;
    return;
  }

  doneView.classList.add('hidden');
  controlsEl.classList.remove('hidden');

  if (!step) return;

  overlay.dataset.phase = step.kind;
  document.getElementById('runner-step-counter').textContent = `Étape ${snap.stepIndex + 1} / ${snap.totalSteps}`;
  document.getElementById('runner-phase-badge').textContent = step.badge || step.kind.toUpperCase();
  document.getElementById('runner-exercise-name').textContent = step.title;
  document.getElementById('runner-subtitle').textContent = step.subtitle || '';

  const pauseBtn = document.getElementById('btn-pause-resume');
  const boostSub = document.getElementById('boost-sublabel');

  if (step.kind === 'reps') {
    timerView.classList.add('hidden');
    repsView.classList.remove('hidden');

    document.getElementById('runner-reps-format').textContent = step.repsLabel;
    const remainingSets = Math.max(0, step.totalSets - step.setIndex);
    document.getElementById('runner-reps-remaining').textContent =
      remainingSets === 0
        ? 'Dernière série de cet exercice !'
        : `${remainingSets} série${remainingSets > 1 ? 's' : ''} restante${remainingSets > 1 ? 's' : ''} après celle-ci`;

    const dots = [];
    for (let i = 1; i <= step.totalSets; i++) {
      const cls = i < step.setIndex ? 'done' : i === step.setIndex ? 'current' : '';
      dots.push(`<span class="set-dot ${cls}"></span>`);
    }
    document.getElementById('runner-sets-dots').innerHTML = dots.join('');

    const restVal = Number(step.restAfter) || 0;
    document.getElementById('runner-rest-value').textContent = restVal > 0 ? `${restVal}s` : 'Aucun';
    document.getElementById('btn-set-complete-label').textContent =
      restVal > 0 ? `SÉRIE TERMINÉE → REPOS ${restVal}s` : 'SÉRIE TERMINÉE';

    pauseBtn.disabled = true;
    pauseBtn.style.opacity = '0.45';
    document.getElementById('pause-icon').textContent = '⏸';
    document.getElementById('pause-label').textContent = 'Libre';
    boostSub.textContent = 'Repos';
  } else {
    repsView.classList.add('hidden');
    timerView.classList.remove('hidden');

    const secLeft = Math.ceil(snap.remainingMs / 1000);
    const clockEl = document.getElementById('runner-clock');
    clockEl.textContent = secLeft >= 60 ? formatTime(secLeft) : String(secLeft);
    clockEl.classList.toggle('countdown-pulse', secLeft <= 3 && secLeft > 0);
    document.getElementById('runner-clock-sub').textContent = snap.paused ? 'EN PAUSE' : `sur ${formatHumanDuration(snap.stepDurationMs / 1000)}`;

    const ratio = snap.stepDurationMs > 0 ? Math.max(0, Math.min(1, snap.remainingMs / snap.stepDurationMs)) : 0;
    const ring = document.getElementById('runner-ring-fg');
    ring.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    ring.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - ratio)}`;

    pauseBtn.disabled = false;
    pauseBtn.style.opacity = '1';
    document.getElementById('pause-icon').textContent = snap.paused ? '▶' : '⏸';
    document.getElementById('pause-label').textContent = snap.paused ? 'Reprendre' : 'Pause';
    boostSub.textContent = step.kind === 'rest' || step.kind === 'longrest' ? 'Repos' : 'Chrono';
  }

  // Guidance / Safety / Next Banner
  const nextBanner = document.getElementById('runner-next-banner');
  const instBox = document.getElementById('runner-instructions-box');
  const safeBox = document.getElementById('runner-safety-box');

  const hasNext = !!step.nextExerciseName;
  const hasInst = !!step.instructions;
  const hasSafe = !!step.keyPoint;

  nextBanner.classList.toggle('hidden', !hasNext);
  if (hasNext) nextBanner.textContent = `À suivre : ${step.nextExerciseName}`;

  instBox.classList.toggle('hidden', !hasInst);
  if (hasInst) document.getElementById('runner-instructions-text').textContent = step.instructions;

  safeBox.classList.toggle('hidden', !hasSafe);
  if (hasSafe) document.getElementById('runner-safety-text').textContent = step.keyPoint;

  guidanceEl.classList.toggle('hidden', !hasNext && !hasInst && !hasSafe);
}

function setupRunnerControls() {
  document.getElementById('runner-close').addEventListener('click', () => {
    if (!runner.done && runner.active) {
      if (!confirm('Quitter la séance en cours ?')) return;
    }
    closeRunner();
  });

  document.getElementById('btn-done-finish').addEventListener('click', closeRunner);

  document.getElementById('runner-sound-toggle').addEventListener('click', () => {
    state.prefs.sound = !state.prefs.sound;
    feedback.setPrefs(state.prefs);
    saveState(state);
    renderPrefButtons();
  });

  document.getElementById('btn-pause-resume').addEventListener('click', () => runner.togglePause());
  document.getElementById('btn-prev-step').addEventListener('click', () => runner.prevStep());
  document.getElementById('btn-next-step').addEventListener('click', () => runner.nextStep(false));
  document.getElementById('btn-add-15').addEventListener('click', () => {
    runner.addTime(15);
    showToast('+15 secondes ajoutées');
  });

  document.getElementById('btn-set-complete').addEventListener('click', () => runner.completeRepsSet());
  document.getElementById('runner-rest-minus').addEventListener('click', () => runner.adjustCurrentRepsRest(-15));
  document.getElementById('runner-rest-plus').addEventListener('click', () => runner.adjustCurrentRepsRest(15));
}

// ==========================================================================
// PWA SERVICE WORKER & INSTALL PROMPT
// ==========================================================================

function setupPwa() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker non enregistré:', err);
      });
    });
  }

  const installBtn = document.getElementById('btn-install');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const res = await deferredInstallPrompt.userChoice;
    if (res.outcome === 'accepted') {
      showToast('Installation en cours !');
    }
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => {
    installBtn.classList.add('hidden');
    showToast('Seb Sport installé sur votre appareil !');
  });
}

// ==========================================================================
// INIT
// ==========================================================================

function init() {
  setupNavigation();
  setupHeaderControls();
  setupTabataControls();
  setupBackupControls();
  setupEditorModal();
  setupHistoryModal();
  setupRunnerControls();
  setupPwa();

  renderPrefButtons();
  renderTabata();
  renderDosTab();
  renderCalisthenieTab();
  renderCustomTab();
  renderAllMotivationViews();
}

init();
