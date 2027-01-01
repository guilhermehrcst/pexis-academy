// The Quality Gate: six words, each from things that were measured. It runs nothing: it reads what the checks wrote, in a folder, and what is
// not there is "not known", never approved.
//   node tests/gate/quality.mjs --provas=DIR [--saida=FILE.md]
// DIR has: unit.txt (npm test), build.txt (npm run build), check.txt (astro check), audit.json (npm audit --json), performance.json
// (tests/gate/performance.mjs), axe.txt ("axe: violações N em M estados", once for each round), e2e-<engine>-<any>.txt (tests/e2e/notes.mjs).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flaws, grade, LIMITS, PROFILES, WORDS } from './criteria.mjs';

export const ENGINES = ['chromium', 'firefox', 'webkit'];
/** What a run of the scenarios says: how many passed, how many did not, and which. null when it did not reach its end. */
export function scenarios(text) {
  const ends = [...text.matchAll(/^(\d+) scenarios passed, (\d+) failed, (\d+) browser problems$/gm)];
  if (!ends.length) return null;
  const sum = (i) => ends.reduce((n, m) => n + Number(m[i]), 0);
  return { passed: sum(1), failed: sum(2), problems: sum(3), names: [...text.matchAll(/^ok\s+(.+)$/gm)].map((m) => m[1].trim()) };
}
/** The pages of the two frames ask for the same face. Read in the source: no run is needed to know it. */
const oneFace = () => !['Home', 'Notes'].some((f) => /fontsource-variable\/geist/.test(readFileSync(new URL(`../../src/layouts/${f}.astro`, import.meta.url), 'utf8')));
/** One thing asked, in one place, with what was found. `ok`: true, false, or null for not known. */
const one = (id, critical, ok, found) => ({ id, critical, ok, found });

export function gates(dir) {
  const files = existsSync(dir) ? readdirSync(dir) : [];
  const text = (name) => (files.includes(name) ? readFileSync(join(dir, name), 'utf8') : null);
  const data = (name) => { const t = text(name); return t === null ? null : JSON.parse(t); };
  const none = 'sem registro';

  const unit = text('unit.txt'); const units = unit && /^# pass (\d+)/m.test(unit) ? { pass: Number(/^# pass (\d+)/m.exec(unit)[1]), fail: Number(/^# fail (\d+)/m.exec(unit)?.[1] ?? NaN) } : null;
  const unitsOk = units ? units.pass > 0 && units.fail === 0 : null;
  const unitsSaid = units ? `${units.pass} passam, ${units.fail} falham` : none;
  const build = text('build.txt'); const held = build === null ? null : /all invariants hold/.test(build);
  const types = text('check.txt'); const errors = types === null ? null : /^- (\d+) errors?/m.exec(types)?.[1] ?? null;
  const runs = Object.fromEntries(ENGINES.map((e) => { const all = files.filter((f) => f.startsWith(`e2e-${e}-`)).map((f) => scenarios(text(f))); return [e, !all.length || all.includes(null) ? null : { passed: all.reduce((n, r) => n + r.passed, 0), failed: all.reduce((n, r) => n + r.failed + r.problems, 0), names: all.flatMap((r) => r.names) }]; }));
  const ran = (e) => (runs[e] ? runs[e].failed === 0 && runs[e].passed > 0 : null);
  const ranSaid = (e) => (runs[e] ? `${runs[e].passed} cenários passam, ${runs[e].failed} falham` : none);
  /** A scenario whose name has these words, in every engine. */
  const everywhere = (words) => { const all = ENGINES.map((e) => (runs[e] ? runs[e].names.some((n) => words.test(n)) : null)); return all.includes(null) ? null : all.every(Boolean); };
  const perf = data('performance.json');
  const rows = perf?.results ?? [];
  const met = (key) => { const all = rows.map((r) => r.ok[key]); return !all.length || all.includes(null) ? null : all.every(Boolean); };
  const metSaid = (key, unit_) => { if (!rows.length) return none; const out = rows.filter((r) => r.ok[key] !== true); return out.length ? out.map((r) => `${r.place} em ${r.profile}: ${r[key] === null ? 'não medido' : `${Number(r[key]).toFixed(key === 'cls' ? 3 : 0)}${unit_}`}`).join('; ') : `${rows.length} medições no limite`; };
  const axe = [...(text('axe.txt') ?? '').matchAll(/axe: violações (\d+) em (\d+) estados/g)];
  const flawed = flaws(data('audit.json'));

  return [
    { name: 'Engineering', criteria: [
      one('Testes de unidade', true, unitsOk, unitsSaid), one('Compilação e suas invariantes', true, held, held === null ? none : held ? 'todas valem' : 'não valem'),
      one('Tipos', true, errors === null ? null : errors === '0', errors === null ? none : `${errors} erros`),
      ...ENGINES.map((e) => one(`Cenários no ${e}`, true, ran(e), ranSaid(e))),
      one('Usado em iPad, iPhone e Android físicos', false, null, 'não havia aparelho'),
    ] },
    { name: 'Design', criteria: [
      one('Cores, cantos e ícones seguem os tokens', true, unitsOk, unitsSaid),
      one('Nada mais largo que a tela', true, rows.length ? rows.some((r) => typeof r.over !== 'number') ? null : rows.every((r) => r.over <= 0) : null, rows.length ? 'perfis medidos e cenários de tamanho' : none),
      one('Uma só família de interface em todos os produtos', false, oneFace(), 'a Home e o Notes+ usam Geist; os outros, Google Sans Flex (docs/excellence-2)'),
      one('Visto em aparelhos físicos', false, null, 'só telas simuladas'),
    ] },
    { name: 'Performance', criteria: [
      one(`LCP até ${LIMITS.lcp} ms em ${Object.keys(PROFILES).length} perfis`, true, met('lcp'), metSaid('lcp', ' ms')), one(`CLS até ${LIMITS.cls}`, true, met('cls'), metSaid('cls', '')), one(`INP até ${LIMITS.inp} ms`, true, met('inp'), metSaid('inp', ' ms')),
      one('60 FPS', false, null, perf?.unknown?.fps60 ?? none), one('120 Hz', false, null, perf?.unknown?.hz120 ?? none), one('4K em monitor físico', false, null, perf?.unknown?.physical4k ?? none),
    ] },
    { name: 'Accessibility', criteria: [
      one('Regras automáticas (axe), nos dois temas', true, axe.length ? axe.every((m) => m[1] === '0') : null, axe.length ? `${axe.reduce((n, m) => n + Number(m[1]), 0)} violações em ${axe.reduce((n, m) => n + Number(m[2]), 0)} estados` : none),
      one('Contraste de cada par de cores', true, unitsOk, unitsSaid),
      one('Por teclado, nos três motores', true, everywhere(/keyboard/i), 'cenários "keyboard"'),
      one('Com menos movimento, nos três motores', true, everywhere(/reduced motion/i), 'cenários "reduced motion"'),
      one('Com um leitor de tela de verdade', false, null, 'não foi usado'), one('Por pessoas com deficiência', false, null, 'não houve'),
    ] },
    { name: 'Security', criteria: [
      one('Um programa não sai da sua moldura, nos três motores', true, everywhere(/gets out|reaches|opens a connection/i) && ENGINES.every((e) => ran(e)), 'cenários "cage"'),
      one('Política de conteúdo de cada página', true, held, held ? 'conferida em cada compilação' : none),
      one('Nada do que chega ao estudante tem falha conhecida alta ou crítica', true, flawed ? !flawed.grave.length : null, flawed ? flawed.grave.join(', ') || 'nenhum pacote' : none),
      one('As ferramentas de compilação não têm falha conhecida', false, flawed ? !flawed.build.length && !flawed.reach.length : null, flawed ? [...flawed.build, ...flawed.reach].join(', ') || 'nenhuma' : none),
      one('Cabeçalhos HTTP de segurança', false, false, 'o GitHub Pages não deixa escolhê-los: frame-ancestors e relatórios não cabem na página'),
      one('Falta de memória em aparelhos pequenos', false, null, 'não medido'),
    ] },
    { name: 'Education', criteria: [
      one('Cada afirmação datada tem fonte, e cada fonte tem endereço', true, unitsOk, unitsSaid), one('Cada aula, desafio, simulado e resultado diz se foi revisado', true, unitsOk, 'tests/editorial-status.test.ts'),
      one('Pedagogia e exatidão validadas por docentes', true, null, 'não houve revisão de docente'),
      one('Todas as fontes abertas e relidas', false, false, 'a página da FAB e o texto completo da revista Exacta não abriram neste ambiente'),
    ] },
  ].map((g) => ({ ...g, word: grade(g.criteria) }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const said = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const all = gates(said('provas') ?? '');
  const word = (ok) => (ok === true ? 'sim' : ok === false ? '**não**' : 'não se sabe');
  const out = `# Quality Gate\n\nUm critério crítico que falha reprova; um que não se conhece deixa a área inconclusiva; os outros são ressalvas. As regras estão em \`tests/gate/criteria.mjs\`.\n\n| Gate | Resultado |\n|---|---|\n${all.map((g) => `| ${g.name} | ${g.word} |`).join('\n')}\n${all.map((g) => `\n## ${g.name}: ${g.word}\n\n| Critério | Crítico | Atende | O que se encontrou |\n|---|---|---|---|\n${g.criteria.map((c) => `| ${c.id} | ${c.critical ? 'sim' : 'não'} | ${word(c.ok)} | ${c.found} |`).join('\n')}\n`).join('')}`;
  const file = said('saida');
  if (file) writeFileSync(file, out); else console.log(out);
  for (const g of all) console.log(`${g.name}: ${g.word}`);
  process.exitCode = all.some((g) => g.word === WORDS.refused || g.word === WORDS.unknown) ? 1 : 0;
}
