import { feedback } from './feedback.js';

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatHumanDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r === 0 ? `${m} min` : `${m} min ${r}s`;
}

export function buildTabataSteps(cfg) {
  const steps = [];
  const totalSets = Math.max(1, cfg.sets || 1);
  const totalCycles = Math.max(1, cfg.cycles || 1);

  if (cfg.prep > 0) {
    steps.push({
      kind: 'prep',
      badge: 'PRÉPARATION',
      title: 'Préparez-vous',
      subtitle: `${totalCycles} cycle${totalCycles > 1 ? 's' : ''}${totalSets > 1 ? ` × ${totalSets} séries` : ''}`,
      duration: cfg.prep,
      speechText: `Préparation, ${cfg.prep} secondes.`
    });
  }

  for (let set = 1; set <= totalSets; set++) {
    for (let cycle = 1; cycle <= totalCycles; cycle++) {
      const setTxt = totalSets > 1 ? ` • Série ${set}/${totalSets}` : '';
      steps.push({
        kind: 'work',
        badge: 'EFFORT',
        title: `Cycle ${cycle} / ${totalCycles}`,
        subtitle: totalSets > 1 ? `Série ${set} sur ${totalSets}` : 'Donnez le maximum proprement',
        duration: Math.max(1, cfg.work),
        speechText: `Effort, cycle ${cycle}${totalSets > 1 ? `, série ${set}` : ''}.`
      });

      const isLastCycleOfSet = cycle === totalCycles;
      const isLastSet = set === totalSets;

      if (!isLastCycleOfSet && cfg.rest > 0) {
        steps.push({
          kind: 'rest',
          badge: 'REPOS',
          title: 'Récupération',
          subtitle: `Cycle ${cycle}/${totalCycles} terminé${setTxt}`,
          nextExerciseName: `Cycle ${cycle + 1} / ${totalCycles}`,
          duration: cfg.rest,
          speechText: `Repos, ${cfg.rest} secondes.`
        });
      } else if (isLastCycleOfSet && !isLastSet && cfg.longRest > 0) {
        steps.push({
          kind: 'longrest',
          badge: 'REPOS LONG',
          title: 'Repos entre séries',
          subtitle: `Série ${set}/${totalSets} terminée`,
          nextExerciseName: `Série ${set + 1} / ${totalSets}`,
          duration: cfg.longRest,
          speechText: `Repos long entre séries, ${formatHumanDuration(cfg.longRest)}.`
        });
      }
    }
  }

  return steps;
}

export function buildRoutineSteps(routine) {
  const steps = [];
  const exercises = routine.exercises || [];
  if (exercises.length === 0) return steps;

  const firstEx = exercises[0];
  const prepTime = routine.prepTime ?? 5;
  if (firstEx.type === 'timer' && prepTime > 0) {
    steps.push({
      kind: 'prep',
      badge: 'PRÉPARATION',
      title: 'Mise en place',
      subtitle: firstEx.name,
      duration: prepTime,
      nextExerciseName: firstEx.name,
      instructions: firstEx.instructions,
      keyPoint: firstEx.keyPoint,
      speechText: `Préparation. Premier exercice : ${firstEx.name}.`
    });
  }

  exercises.forEach((ex, exIdx) => {
    const sets = Math.max(1, Number(ex.sets) || 1);
    const isLastExercise = exIdx === exercises.length - 1;
    const nextExercise = !isLastExercise ? exercises[exIdx + 1] : null;
    const restSec = Math.max(0, Number(ex.rest) || 0);

    for (let s = 1; s <= sets; s++) {
      const isLastSetOfEx = s === sets;
      const isVeryLastStep = isLastExercise && isLastSetOfEx;
      const sideLabel = Array.isArray(ex.sideLabels) && ex.sideLabels[s - 1] ? ex.sideLabels[s - 1] : '';

      if (ex.type === 'timer') {
        const dur = Math.max(5, Number(ex.duration) || 30);
        steps.push({
          kind: 'work',
          badge: 'CHRONO',
          title: ex.name,
          subtitle: sideLabel || (sets > 1 ? `Passage ${s} / ${sets}` : `Durée : ${formatHumanDuration(dur)}`),
          duration: dur,
          instructions: ex.instructions,
          keyPoint: ex.keyPoint,
          speechText: `${ex.name}. ${sideLabel ? sideLabel + '. ' : ''}${formatHumanDuration(dur)}.`
        });

        if (!isVeryLastStep && restSec > 0) {
          const upcoming = !isLastSetOfEx ? ex : nextExercise;
          const upcomingLabel = !isLastSetOfEx
            ? (ex.sideLabels?.[s] ? `${ex.name} — ${ex.sideLabels[s]}` : `${ex.name} (Passage ${s + 1}/${sets})`)
            : upcoming.name;

          steps.push({
            kind: 'rest',
            badge: 'REPOS',
            title: 'Repos',
            subtitle: !isLastSetOfEx ? `Passage ${s}/${sets} terminé` : 'Transition vers exercice suivant',
            duration: restSec,
            nextExerciseName: upcomingLabel,
            instructions: upcoming.instructions,
            keyPoint: upcoming.keyPoint,
            speechText: `Repos, ${formatHumanDuration(restSec)}. À suivre : ${upcomingLabel}.`
          });
        }
      } else {
        // Rep-based exercise
        steps.push({
          kind: 'reps',
          badge: 'RÉPÉTITIONS',
          title: ex.name,
          subtitle: sets > 1 ? `Série ${s} / ${sets}` : 'À votre rythme',
          repsLabel: ex.repsLabel || `${sets} série${sets > 1 ? 's' : ''}`,
          setIndex: s,
          totalSets: sets,
          restAfter: isVeryLastStep ? 0 : restSec,
          instructions: ex.instructions,
          keyPoint: ex.keyPoint,
          speechText:
            s === 1
              ? `${ex.name}. ${ex.repsLabel || ''}`
              : `${ex.name}, série ${s} sur ${sets}.`
        });

        if (!isVeryLastStep) {
          const upcoming = !isLastSetOfEx ? ex : nextExercise;
          const upcomingLabel = !isLastSetOfEx
            ? `${ex.name} — Série ${s + 1}/${sets}`
            : upcoming.name;

          steps.push({
            kind: 'rest',
            badge: 'REPOS',
            title: 'Repos entre séries',
            subtitle: !isLastSetOfEx ? `Série ${s}/${sets} validée` : `${ex.name} terminé`,
            duration: restSec,
            linkedFromReps: true,
            nextExerciseName: upcomingLabel,
            instructions: upcoming.instructions,
            keyPoint: upcoming.keyPoint,
            speechText: `Repos, ${formatHumanDuration(restSec)}. À suivre : ${upcomingLabel}.`
          });
        }
      }
    }
  });

  return steps;
}

export class WorkoutRunner {
  constructor({ onUpdate, onComplete }) {
    this.onUpdate = onUpdate;
    this.onComplete = onComplete;
    this.active = false;
    this.paused = false;
    this.done = false;
    this.sessionName = '';
    this.sessionCategory = 'custom';
    this.steps = [];
    this.stepIndex = 0;
    this.remainingMs = 0;
    this.stepDurationMs = 0;
    this.lastTickTs = 0;
    this.lastCountdownSec = null;
    this.elapsedMs = 0;
    this.intervalId = null;
  }

  start({ name, category, steps }) {
    if (!steps || steps.length === 0) return;
    this.stop(false);
    this.active = true;
    this.paused = false;
    this.done = false;
    this.sessionName = name;
    this.sessionCategory = category || 'custom';
    this.steps = steps;
    this.stepIndex = 0;
    this.elapsedMs = 0;

    feedback.unlockAudio();
    feedback.requestWakeLock();
    this._enterStep(0, true);
    this._startLoop();
  }

  _startLoop() {
    if (this.intervalId) clearInterval(this.intervalId);
    this.lastTickTs = performance.now();
    this.intervalId = setInterval(() => this._tick(), 100);
  }

  _tick() {
    if (!this.active || this.done) return;
    const now = performance.now();
    const dt = now - this.lastTickTs;
    this.lastTickTs = now;

    if (this.paused) return;

    this.elapsedMs += dt;
    const step = this.steps[this.stepIndex];
    if (!step) return;

    if (step.kind === 'reps') {
      this._emit();
      return;
    }

    this.remainingMs -= dt;
    const secLeft = Math.ceil(this.remainingMs / 1000);

    if (secLeft <= 3 && secLeft >= 1 && secLeft !== this.lastCountdownSec) {
      this.lastCountdownSec = secLeft;
      feedback.beepCountdown();
    }

    if (this.remainingMs <= 0) {
      this.remainingMs = 0;
      this.nextStep(true);
      return;
    }

    this._emit();
  }

  _enterStep(index, playAudio = true) {
    if (index >= this.steps.length) {
      this._finish();
      return;
    }
    this.stepIndex = Math.max(0, index);
    const step = this.steps[this.stepIndex];
    this.lastCountdownSec = null;

    if (step.kind === 'reps') {
      this.stepDurationMs = 0;
      this.remainingMs = 0;
    } else {
      this.stepDurationMs = Math.max(1, step.duration) * 1000;
      this.remainingMs = this.stepDurationMs;
    }

    if (playAudio) {
      if (step.kind === 'work' || step.kind === 'reps') {
        feedback.beepWorkStart();
      } else if (step.kind === 'rest' || step.kind === 'longrest') {
        feedback.beepRestStart();
      }
      if (step.speechText) {
        feedback.speak(step.speechText);
      }
    }

    this._emit();
  }

  completeRepsSet() {
    const step = this.steps[this.stepIndex];
    if (!step || step.kind !== 'reps') return;

    const next = this.steps[this.stepIndex + 1];
    if (next && next.linkedFromReps) {
      const targetRest = Math.max(0, Number(step.restAfter) || 0);
      if (targetRest === 0) {
        this._enterStep(this.stepIndex + 2, true);
        return;
      }
      next.duration = targetRest;
      next.speechText = `Repos, ${formatHumanDuration(targetRest)}. À suivre : ${next.nextExerciseName}.`;
    }

    this._enterStep(this.stepIndex + 1, true);
  }

  adjustCurrentRepsRest(deltaSec) {
    const step = this.steps[this.stepIndex];
    if (!step || step.kind !== 'reps') return;
    step.restAfter = Math.max(0, Math.min(300, (step.restAfter || 0) + deltaSec));
    this._emit();
  }

  addTime(deltaSec) {
    const step = this.steps[this.stepIndex];
    if (!step || this.done) return;
    if (step.kind === 'reps') {
      this.adjustCurrentRepsRest(deltaSec);
      return;
    }
    const deltaMs = deltaSec * 1000;
    this.remainingMs = Math.max(1000, this.remainingMs + deltaMs);
    this.stepDurationMs = Math.max(this.stepDurationMs, this.remainingMs);
    this.lastCountdownSec = null;
    this._emit();
  }

  togglePause() {
    if (!this.active || this.done) return;
    this.paused = !this.paused;
    this.lastTickTs = performance.now();
    if (this.paused) {
      feedback.stopSpeech();
    }
    this._emit();
  }

  nextStep(auto = false) {
    if (!this.active || this.done) return;
    const step = this.steps[this.stepIndex];
    // If skipping from a reps step manually, respect linked rest if user wants next exercise or rest
    if (!auto && step && step.kind === 'reps') {
      const next = this.steps[this.stepIndex + 1];
      if (next && next.linkedFromReps && (step.restAfter || 0) === 0) {
        this._enterStep(this.stepIndex + 2, true);
        return;
      }
    }
    this._enterStep(this.stepIndex + 1, true);
  }

  prevStep() {
    if (!this.active || this.done) return;
    if (this.stepIndex === 0) {
      this._enterStep(0, false);
      return;
    }
    let prevIdx = this.stepIndex - 1;
    // Skip zero-duration linked rest when going backwards
    if (this.steps[prevIdx]?.linkedFromReps && this.steps[prevIdx].duration <= 0 && prevIdx > 0) {
      prevIdx--;
    }
    this._enterStep(prevIdx, false);
  }

  _finish() {
    this.done = true;
    this.paused = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    feedback.beepFinish();
    feedback.speak('Séance terminée ! Bravo !');
    feedback.releaseWakeLock();

    const durationSec = Math.max(1, Math.round(this.elapsedMs / 1000));
    this.onComplete?.({
      name: this.sessionName,
      category: this.sessionCategory,
      durationSec
    });
    this._emit();
  }

  stop(release = true) {
    this.active = false;
    this.paused = false;
    this.done = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    feedback.stopSpeech();
    if (release) {
      feedback.releaseWakeLock();
    }
  }

  getSnapshot() {
    const step = this.steps[this.stepIndex] || null;
    const total = this.steps.length || 1;
    const progress = this.done
      ? 1
      : (this.stepIndex + (step && step.kind !== 'reps' && this.stepDurationMs > 0 ? 1 - this.remainingMs / this.stepDurationMs : 0)) / total;

    return {
      active: this.active,
      paused: this.paused,
      done: this.done,
      sessionName: this.sessionName,
      step,
      stepIndex: this.stepIndex,
      totalSteps: this.steps.length,
      remainingMs: this.remainingMs,
      stepDurationMs: this.stepDurationMs,
      elapsedSec: Math.floor(this.elapsedMs / 1000),
      progress: Math.max(0, Math.min(1, progress))
    };
  }

  _emit() {
    this.onUpdate?.(this.getSnapshot());
  }
}
