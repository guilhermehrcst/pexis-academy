// What a program of the Code Lab finds beside the language.
interface Console { log(...values: unknown[]): void; info(...values: unknown[]): void; debug(...values: unknown[]): void; warn(...values: unknown[]): void; error(...values: unknown[]): void; dir(value: unknown): void; table(data: unknown): void; assert(ok?: boolean, ...values: unknown[]): void; group(...values: unknown[]): void; groupCollapsed(...values: unknown[]): void; groupEnd(): void; count(label?: string): void; countReset(label?: string): void; time(label?: string): void; timeEnd(label?: string): void; trace(...values: unknown[]): void; }
declare var console: Console;
declare function setTimeout(run: (...args: any[]) => void, ms?: number, ...args: any[]): number;
declare function setInterval(run: (...args: any[]) => void, ms?: number, ...args: any[]): number;
declare function clearTimeout(id?: number): void;
declare function clearInterval(id?: number): void;
declare function queueMicrotask(run: () => void): void;
declare function structuredClone<T>(value: T): T;
/** Uma linha do que foi escrito em Entrada; null quando acabou. */
declare function prompt(question?: string): string | null;
declare function alert(text?: unknown): void;
/** Gráficos simples, desenhados pelo Code Lab. */
declare const grafico: { linha(x: Iterable<number | string>, y: Iterable<number>, titulo?: string): void; barras(x: Iterable<number | string>, y: Iterable<number>, titulo?: string): void; pontos(x: Iterable<number | string>, y: Iterable<number>, titulo?: string): void };
