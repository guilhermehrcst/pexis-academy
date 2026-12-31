import { h } from '../study/app.ts';
/** Hands a file to the browser, to be kept wherever the person keeps files. */
export function save(name: string, data: Blob): void {
  const link = h('a', { href: URL.createObjectURL(data), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
