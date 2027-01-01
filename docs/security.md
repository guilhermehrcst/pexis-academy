# What a page may do, and what the hosting cannot promise

The policy of each page is written by `src/lib/policy.ts` and checked, from a list of its own, by `scripts/verify-dist.mjs`. `tests/e2e/look.mjs` (`opening`) tries to break it in Chromium, Firefox and WebKit: a script written into the page, a script, a picture, a frame and a connection of another address.

| Page | Scripts | Pictures | Connections | Frames |
| --- | --- | --- | --- | --- |
| Most pages | ours | ours | none | none |
| `/` | ours | ours, covers of YouTube | none | the player without cookies |
| `/cursos/` | ours | ours, covers of YouTube | none | none |
| `/cursos/assistir/` | ours, and YouTube's for its player | ours, covers of YouTube | none | the player of YouTube |
| `/biblioteca/` | ours | ours | ours (the works kept here) | none |
| `/code/` | ours, and what is written in place | ours | ours (the runtimes) | only frames written in place |

Everywhere: `default-src 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `worker-src 'self'`.

**Why `/code/` is different.** A frame written in place (`srcdoc`) is held by the policy of the page around it as well as by its own. Python, SQLite and TypeScript cannot run without `'unsafe-eval'` and a worker made of a text, and a student's web page has scripts of its own; so `/code/` must allow them or no program would run. What holds a program is the frame: no `allow-same-origin`, and a policy with no connection (`src/lib/code/frame.ts`, `docs/pcode.md`). What `/code/` loses is the protection against a script written into the page itself: there, nothing a student writes is put in the page as markup, and no address but ours can be asked for. No other page was made looser for it.

**Styles.** `style-src` keeps `'unsafe-inline'`: drawings and measures are written in `style` attributes. It lets no script run and no address be asked for.

## What a `<meta>` cannot do

GitHub Pages lets a site send no headers of its own. So:

- `frame-ancestors`, `sandbox` and `report-uri` are ignored in a `<meta>`: another site can put these pages in a frame. There is no account, no payment and nothing sent, which is what such a trick would be after; what a student could be led to do is to delete what is theirs, and that asks to be confirmed.
- There is no `X-Content-Type-Options: nosniff`, `Referrer-Policy` or `Permissions-Policy`. Links to other sites are `noreferrer`; covers are asked for with `no-referrer`.
- `Strict-Transport-Security` is GitHub's to send.
- The policy holds what comes after it. It is the first thing in the head that could ask for anything, and `verify-dist` refuses a page where it is not.

They would take another host, or something in front of this one. That is a decision with a cost, and it was not taken here.

## Dependências

The site is files: no package runs on a server of ours, and what reaches the student is what Vite put in the bundles and the runtimes of `src/lib/code/runtimes.json`, each held by its hash. Looked at on 2027-01-01 with `npm audit`:

| Package | Version | Comes from | Corrected in | Why it does not reach the student |
| --- | --- | --- | --- | --- |
| domutils (high), css-select (high), css-what, svgo | 3.2.2, 6.0.0, 7.0.0, 4.1.0 | astro, svgo | domutils > 4.0.2, css-what 8.1.0: outside what svgo 4 accepts | They read SVG and CSS while the site is built, and only files of this repository. What is known of them is time and stack spent on hostile documents |
| astro | 7.3.6 | direct | after 7.4.4 and 7.4.6 for its own two; the rest waits for svgo | Its own two are about tag names made from what a visitor sends, and the picture service of `@astrojs/node`. There is no such tag, no server and no adapter: `output: 'static'` |

`npm audit fix --force` answers with Astro 5, two versions back, and was not run. Astro 7.5.8 was tried: the same five packages are listed, and the lock file changes in 1,770 lines, the TypeScript that PCode runs among them. It waits for svgo, or for a reason. `tests/gate/criteria.mjs` has the list (`BUILD_ONLY`): a package that is not on it counts as one that reaches the student.
