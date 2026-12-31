# Architecture: five environments, one site

Paulex Edu is a static site (Astro, GitHub Pages). It has five environments that share the header, the palette, the 15 languages and the themes, and are otherwise separate documents.

| Environment | Address | What an address opens | What it may reach |
| --- | --- | --- | --- |
| Cursos | `/cursos/`, `/cursos/assistir/` | `?nivel ?disciplina ?ver ?q …` (`src/lib/learn/state.ts`); the player reads `#v= &list= &t=` (`src/lib/video/address.ts`) | Only the player page frames YouTube, and only after "assistir" |
| Biblioteca | `/biblioteca/` | `?obra= ?tipo= ?disciplina= ?q= …` (`src/lib/library/state.ts`) | Its own three PDF files (`connect-src 'self'`) |
| Museu | `/museu/` | `?exposicao= &objeto=` (`src/lib/museum/state.ts`) | Nothing (`connect-src 'none'`) |
| Notes+ | `/notes/…` | One document for each place; `/notes/?view=flashcards` leads to it (`src/lib/notes/views.ts`) | Nothing |
| PCode | `/code/` | `#linguagem= #exemplo= #trilha= #projeto=` ([pcode.md](pcode.md)) | Its own runtimes; programs run behind two walls |

Every value read from an address is one of a closed list or is dropped. Unknown rooms and works say so and offer the way back.

## Decisions

- **No single-page application.** Notes+ keeps one document for each place. Its sidebar stays still between them by a cross-document view transition (`view-transition-name: lateral`); the scripts and faces come from the cache; what is being written is kept by the journal of the editor before the page goes. A shell that swapped the content would have to rebuild all of that to gain nothing the student sees.
- **What an address asks for is what is seen.** `public/theme.js` holds the content (`data-wait`) until the script has drawn it, for three seconds at most. `scripts/preload.mjs` names the modules of the Library and the Museum in the page, so that they come together.
- **Relations are written by hand and tested.** A room names its works, courses and languages (`src/lib/museum/exhibitions.ts`); a work names its language (`src/lib/library/ways.ts`); the way back is read from the same lists. No score, no guess.
- **Storage did not change version.** Flashcards are records `card:<id>` in the existing `prefs` store, and are in the backup. Kept works are items beside the kept courses and videos.
- **The video search is off.** `services/youtube-api` is not deployed and the site names no address for it. It waits for a decision about limits and abuse ([videos.md](videos.md)).

## From the old addresses to the new

No page that was published answers 404 because of this architecture.

| Before | Now |
| --- | --- |
| `/materiais/` (with its filters) | Leads to `/biblioteca/`, with what the filter asked for |
| `/notes/code/` | Leads to `/code/`, with the project or the language after the `#` |
| `/cursos/?caminho= &tema= …` | Same page; the address is read and rewritten in the new words |
| `/enem/`, `/uerj/`, `/vestibulares/`, `/ensino-medio/`, `/tecnologia/`, `/materias/…`, `/buscar/` | Same address and content; reached by the search, the subjects of the Home and the links between pages, no longer by the main menu |
| `/pt/`, `/courses/…`, `/pt/cursos/…` | As before: lead to the page that took their place |
| `/resume/`, `/pt/curriculo/` | As before: gone, 404 |

Added: `/biblioteca/`, `/museu/`, `/code/`, `/notes/flashcards/`, `/notes/progresso/`.
