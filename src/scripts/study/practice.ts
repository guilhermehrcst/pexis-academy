// The question bank: filtered by topic, difficulty and what was last missed.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { incorrectQuestions } from '../../lib/study/review.ts';
import { banner, store } from './app.ts';
import { quiz } from './quiz.ts';

const form = document.querySelector<HTMLFormElement>('[data-practice]')!;
const root = document.querySelector<HTMLElement>('[data-quiz]')!;

function run(): void {
  const fields = new FormData(form);
  const topic = String(fields.get('topic'));
  const difficulty = Number(fields.get('difficulty'));
  const missed = fields.has('missed') ? new Set(incorrectQuestions(store.read().attempts).map((s) => s.q)) : null;
  const list = QUESTIONS.filter((q) => (!topic || q.topic === topic) && (!difficulty || q.difficulty === difficulty) && (!missed || missed.has(q.id)));
  quiz(root, list, missed ? 'review' : 'practice', (q) => TOPIC_LABEL[q.topic]);
}

form.hidden = false;
form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
form.addEventListener('change', run);
banner();
run();
