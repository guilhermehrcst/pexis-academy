// The focus session: a length, a topic if wanted, and then only the clock. No streaks, no prizes.
import { TOPIC_LABEL } from '../../content/study/index.ts';
import { elapsedMs, endFocus, includeGap, MIN_SESSION_MS, pauseFocus, resumeFocus, startFocus, touchFocus } from '../../lib/study/focus.ts';
import { TOPIC_IDS, type FocusState, type TopicId } from '../../lib/study/types.ts';
import { banner, dateTime, h, saveWarning, store } from './app.ts';

const root = document.querySelector<HTMLElement>('[data-focus]')!;
let clock = 0;
let gap = 0;
let message = '';

const current = (): FocusState | null => store.read().focus;
const save = (state: FocusState | null) => saveWarning(store.update((data) => { data.focus = state; }));
const format = (ms: number): string => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function finish(): void {
  const state = current();
  if (!state) return;
  const session = endFocus(state, Date.now());
  saveWarning(store.update((data) => {
    data.focus = null;
    if (session && !data.sessions.some((s) => s.id === session.id)) data.sessions.push(session);
  }));
  message = session ? `Sessão registrada: ${Math.round(session.ms / 60_000)} min.` : `Sessões com menos de ${MIN_SESSION_MS / 60_000} minuto não são registradas.`;
  gap = 0;
  render();
}

/** Looks at the clock: pauses after a silence, ends at the chosen length, and keeps the display. */
function beat(): void {
  const state = current();
  if (!state) { render(); return; }
  if (state.runningSince === null) return;
  const now = Date.now();
  const touched = touchFocus(state, now);
  if (touched.gapMs) { gap = touched.gapMs; save(touched.state); render(); return; }
  // The heartbeat is written every few seconds, not on every tick.
  if (now - state.lastSeenAt > 10_000) save(touched.state);
  if (elapsedMs(state, now) >= state.targetMs) { finish(); return; }
  const display = root.querySelector<HTMLElement>('[data-time]');
  if (display) display.textContent = format(state.targetMs - elapsedMs(state, now));
}

function setup(): void {
  const length = h('input', { type: 'number', min: '1', max: '180', value: '25', required: true });
  const topic = h('select', {}, h('option', { value: '' }, 'Sem assunto definido'), TOPIC_IDS.map((t) => h('option', { value: t }, TOPIC_LABEL[t])));
  const sessions = [...store.read().sessions].reverse().slice(0, 8);
  root.replaceChildren(
    message ? h('p', { class: 'st-notice', role: 'status' }, message) : h('span'),
    h('form', { class: 'st-panel', onsubmit: (e: Event) => {
      e.preventDefault();
      const minutes = Math.round(Number(length.value));
      if (!(minutes >= 1 && minutes <= 180)) return;
      message = '';
      save(startFocus(minutes, (topic.value || null) as TopicId | null, Date.now()));
      render();
      root.querySelector<HTMLElement>('[data-main]')?.focus();
    } },
      h('div', { class: 'st-row' },
        h('label', { class: 'st-field' }, h('span', {}, 'Duração (minutos)'), length),
        h('label', { class: 'st-field' }, h('span', {}, 'Assunto'), topic)),
      h('div', { class: 'st-row' }, h('button', { class: 'st-btn st-primary', type: 'submit' }, 'Começar sessão'))),
    sessions.length ? h('section', { class: 'st-section' }, h('h2', {}, 'Sessões recentes'), h('ul', { class: 'st-list' }, sessions.map((s) => h('li', {},
      h('span', {}, `${Math.round(s.ms / 60_000)} min${s.topic ? ` de ${TOPIC_LABEL[s.topic]}` : ''}`), h('span', { class: 'st-muted st-small' }, dateTime(s.endedAt)))))) : h('span'),
  );
}

function running(state: FocusState): void {
  const paused = state.runningSince === null;
  root.replaceChildren(h('div', { class: 'st st-focus st-focus-on' },
    h('p', { class: 'st-muted' }, state.topic ? TOPIC_LABEL[state.topic] : 'Sessão de foco'),
    h('p', { class: 'st-timer', role: 'timer', 'aria-label': 'Tempo restante', 'data-time': true }, format(state.targetMs - elapsedMs(state, Date.now()))),
    h('p', { class: 'st-muted', role: 'status' }, paused ? 'Pausada' : 'Em andamento'),
    gap ? h('div', { class: 'st-notice' },
      h('p', {}, `A página ficou fechada ou suspensa por ${Math.max(1, Math.round(gap / 60_000))} min. Esse tempo não foi contado.`),
      h('button', { class: 'st-btn', type: 'button', onclick: () => { const s = current(); if (s) save(includeGap(s, gap)); gap = 0; render(); } }, 'Eu estava estudando: contar')) : null,
    h('div', { class: 'st-row' },
      h('button', { class: 'st-btn st-primary', type: 'button', 'data-main': true, onclick: () => {
        const s = current();
        if (!s) return;
        save(paused ? resumeFocus(s, Date.now()) : pauseFocus(s, Date.now()));
        render();
        root.querySelector<HTMLElement>('[data-main]')?.focus();
      } }, paused ? 'Retomar' : 'Pausar'),
      h('button', { class: 'st-btn', type: 'button', onclick: finish }, 'Encerrar e registrar'))));
}

function render(): void {
  const state = current();
  if (state) running(state);
  else setup();
  banner();
}

beat();
render();
clock = window.setInterval(beat, 500);
window.addEventListener('pagehide', () => window.clearInterval(clock));
window.addEventListener('pageshow', (e) => { if (e.persisted) { beat(); render(); clock = window.setInterval(beat, 500); } });
window.addEventListener('storage', render);
