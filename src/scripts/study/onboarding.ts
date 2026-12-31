// The first choices. The form is in the page; this fills it from what is saved, and saves it with a plan.
import { QUESTIONS } from '../../content/study/index.ts';
import { generatePlan, MIN_BLOCK } from '../../lib/study/planner.ts';
import { LEVELS, OBJECTIVE_IDS, TOPIC_IDS, type Profile } from '../../lib/study/types.ts';
import { banner, store, url } from './app.ts';
import { msg } from '../../i18n/words/notes.ts';

const form = document.querySelector<HTMLFormElement>('[data-onboarding]')!;
const error = form.querySelector<HTMLElement>('[data-error]')!;
const boxes = [...form.querySelectorAll<HTMLInputElement>('input[name="topic"]')];
const minutes = [...form.querySelectorAll<HTMLInputElement>('input[name="minutes"]')];

const saved = store.read().profile;
if (saved) {
  const check = (name: string, value: string) => { const el = form.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`); if (el) el.checked = true; };
  check('objective', saved.objective);
  check('level', saved.level);
  boxes.forEach((b) => { b.checked = (saved.topics as string[]).includes(b.value); });
  minutes.forEach((input, i) => { input.value = String(saved.minutes[i]); });
}
banner();
form.hidden = false;

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(form);
  const objective = OBJECTIVE_IDS.find((o) => o === fields.get('objective'));
  const level = LEVELS.find((l) => l === fields.get('level'));
  const topics = TOPIC_IDS.filter((t) => boxes.some((b) => b.checked && b.value === t));
  const week = minutes.map((m) => Math.round(Number(m.value || 0)));
  const problem = !objective ? msg('onboarding.escolhaUmObjetivo')
    : !level ? msg('onboarding.escolhaUmNivel')
    : !topics.length ? msg('onboarding.escolhaAoMenosUmAssunto')
    : week.some((m) => !Number.isFinite(m) || m < 0 || m > 600) ? msg('onboarding.cadaDiaAceitaDe0')
    : !week.some((m) => m >= MIN_BLOCK) ? msg('onboarding.reserveAoMenosMinutosEm', { MIN_BLOCK })
    : '';
  error.textContent = problem;
  error.hidden = !problem;
  if (problem || !objective || !level) return;
  const now = Date.now();
  const stored = store.update((data) => {
    const profile: Profile = { objective, level, topics, minutes: week, createdAt: data.profile?.createdAt ?? now };
    data.profile = profile;
    data.plan = generatePlan(data, QUESTIONS, now);
  });
  if (stored) location.assign(url('/notes/planejamento/'));
  else banner();
});
