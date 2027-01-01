# Architecture: five environments, one site

Paulex Edu is a static site (Astro, GitHub Pages). It has five environments that share the header, the palette and the themes, and are otherwise separate documents.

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
- **What an address asks for is what is seen.** `public/theme.js` holds the content (`data-wait`) until the script has drawn it: at most until every script of the page ran (PCode, which goes on to bring its editor, three seconds). `scripts/preload.mjs` names in the page the modules of the Library, the Museum, the page of a video and the student's pages, so that they come together.
- **The editor comes when it is opened.** A lesson, a video and PCode have the notes beside them (`src/scripts/notes/beside.ts`); the editor, 400 KB before compression, is asked for with the panel. The service worker keeps it for when there is no connection.
- **Far shelves are not drawn.** `content-visibility` on the shelves of the Library: on a slow phone, changing between covers and list answered in 0.5 s, and now in 0.1 s. Going back still lands where one was.
- **A volume of the Museum is pages in order.** `src/lib/museum/volumes.ts` holds what they say, with sources; `src/components/museum/volume/` has one component for each kind of page (cover, index, person, plate, line of time); the address is `/museu/?volume=mentes&pagina=3`. All its pages are in the HTML, so it reads without script. Above some twenty pages that weighs too much: then each page becomes a fragment asked for when it is turned to. Engravings are made from photographs in the public domain by `scripts/portrait-lines.py`.
- **Relations are written by hand and tested.** A room names its works, courses and languages (`src/lib/museum/exhibitions.ts`); a work names its language (`src/lib/library/ways.ts`); the way back is read from the same lists. No score, no guess.
- **Storage did not change version.** Flashcards are records `card:<id>` in the existing `prefs` store, and are in the backup. Kept works are items beside the kept courses and videos.
- **The video search is off.** `services/youtube-api` is not deployed and the site names no address for it. It waits for a decision about limits and abuse ([videos.md](videos.md)).

## One name, one thing

| Name | What it is | Where |
| --- | --- | --- |
| Cursos | Courses and videos of others, to find and to open | `/cursos/` |
| Aulas | The lessons written here, with their challenges. Its page also says which areas have none, and leads to Cursos for them | `/notes/cursos/`, `/notes/aulas/<lesson>/` (the addresses did not change) |
| Biblioteca | Works of reference, to read or to open at their source | `/biblioteca/` |
| Meus materiais | The list of what the student kept, from Cursos and from Biblioteca. It shows nothing that was not kept: it is no second catalogue | `/notes/biblioteca/` (the address did not change, and what was kept is the same) |
| Videoaulas | Videos of others, one by one. Notes+ leads to where they are found, and has no list of its own | `/cursos/?tipo=videoaula` |
| Salvos, Favoritos, Estudar mais tarde | Three marks of the student on one and the same thing: kept; kept and liked; kept for another day | On the cards; listed in Cursos, Biblioteca and Meus materiais |
| Favoritas | Pages of one's own notes, marked | `/notes/anotacoes/` |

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
