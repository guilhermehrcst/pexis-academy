// How a value is written in the console, in the worker and in the page of a web project.
/** Each place says how its errors are written. */
let errorText = (e) => `${e.name}: ${e.message}`;
const seen = [];
const showValue = (v, deep = 0, inside = false) => {
  if (typeof v === 'string') return inside ? JSON.stringify(v) : v;
  if (typeof v === 'bigint') return `${v}n`;
  if (typeof v === 'symbol' || v === null || typeof v !== 'object' && typeof v !== 'function') return Object.is(v, -0) ? '-0' : String(v);
  if (typeof v === 'function') return /^class\b/.test(Function.prototype.toString.call(v)) ? `[class ${v.name || ''}]` : `[function ${v.name || ''}]`.replace(' ]', ']');
  if (v instanceof Error) return errorText(v);
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString();
  if (v instanceof RegExp) return String(v);
  if (v instanceof Promise) return 'Promise {}';
  if (seen.includes(v)) return '[Circular]';
  const list = Array.isArray(v) || ArrayBuffer.isView(v) && !(v instanceof DataView);
  const name = Object.getPrototypeOf(v) === null ? '[Object: null prototype] ' : v.constructor && v.constructor !== Object && v.constructor !== Array ? `${v.constructor.name}${list || v instanceof Map || v instanceof Set ? `(${v.length ?? v.size})` : ''} ` : '';
  if (deep > 3) return list ? '[Array]' : `[${v.constructor?.name ?? 'Object'}]`;
  seen.push(v);
  const MOST = 100;
  let parts;
  if (list) { parts = Array.from({ length: Math.min(MOST, v.length) }, (_, i) => (i in v ? showValue(v[i], deep + 1, true) : 'empty')); if (v.length > MOST) parts.push(`… +${v.length - MOST}`); }
  else if (v instanceof Map) parts = [...v].slice(0, MOST).map(([k, x]) => `${showValue(k, deep + 1, true)} => ${showValue(x, deep + 1, true)}`);
  else if (v instanceof Set) parts = [...v].slice(0, MOST).map((x) => showValue(x, deep + 1, true));
  else parts = Reflect.ownKeys(v).filter((k) => Object.getOwnPropertyDescriptor(v, k)?.enumerable).slice(0, MOST).map((k) => {
    const d = Object.getOwnPropertyDescriptor(v, k);
    return `${typeof k === 'symbol' ? `[${String(k)}]` : /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k) ? k : JSON.stringify(k)}: ${d.get ? '[Getter]' : showValue(d.value, deep + 1, true)}`;
  });
  seen.pop();
  const [a, b] = list ? ['[', ']'] : ['{', '}'];
  if (!parts.length) return `${name}${a}${b}`;
  const one = `${name}${a}${list ? '' : ' '}${parts.join(', ')}${list ? '' : ' '}${b}`;
  if (one.length <= 76 && !one.includes('\n')) return one;
  const pad = '  '.repeat(deep + 1);
  return `${name}${a}\n${pad}${parts.join(`,\n${pad}`)}\n${'  '.repeat(deep)}${b}`;
};
const formatLine = (args) => {
  if (typeof args[0] === 'string' && /%[sdifoOjc%]/.test(args[0]) && args.length > 1) {
    const rest = args.slice(1);
    const text = args[0].replace(/%([sdifoOjc%])/g, (all, k) => { if (k === '%') return '%'; if (!rest.length) return all; const v = rest.shift(); return k === 'c' ? '' : k === 'd' || k === 'i' ? String(k === 'i' ? parseInt(v, 10) : Number(v)) : k === 'f' ? String(parseFloat(v)) : k === 's' ? String(v) : showValue(v, 0, true); });
    return [text, ...rest.map((v) => showValue(v))].join(' ');
  }
  return args.map((v) => showValue(v)).join(' ');
};
