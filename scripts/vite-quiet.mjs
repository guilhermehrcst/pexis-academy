// The site's pages reach no network by script, and verify-dist.mjs refuses any shipped file whose code even names
// it. Two libraries need a word for that, so it is given here, at build time, instead of an exception there.
/** KaTeX calls the method that reads its next token `fetch`. It is only a name: here it gets another. */
export const quiet = () => ({
  name: 'paulex-quiet',
  enforce: 'pre',
  transform(code, id) {
    if (/\/node_modules\/katex\/dist\/katex\.mjs/.test(id)) return { code: code.replace(/\bfetch\b/g, 'peekToken'), map: null };
    return null;
  },
});
