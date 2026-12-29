# Paulex Edu Study: design (V2.0 pilot)

> Never published. Its pages were replaced by Notes+ (`2026-12-29-notes-plus-design.md`); the rules, data and invariants below are still the ones in use.

## Intent
Add a place to study inside Paulex Edu: plan, learn, practise, be examined and review, with no account, server or paid service. The audience may include minors, so nothing leaves the device.

## Decisions
| Decision | Why | Cost accepted |
| --- | --- | --- |
| Same static Astro site, no new runtime dependency | Zero infrastructure cost, one identity | Behaviour is hand-written DOM code |
| One versioned record in `localStorage` | Small data, synchronous, simple to validate and erase | ~5 MB ceiling; history is capped; shared origin with other `guilhermehrcst.github.io` pages |
| Content as typed data, evaluation apart (`grading.ts`) | A new question touches no component | Ids are permanent |
| Fixed, published rules for plan and review, no AI | Testable and explainable | Not adaptive |
| Catalogue pages keep their layout; they gain the area navigation and themes | Smallest change that satisfies the need; their editorial checks stay | Two visual densities |

## Layers
`content/study` (data) → `lib/study` (pure rules, validation, storage) → `scripts/study` (DOM) → `pages/study`, `pages/provas`.

## Invariants
- Stored data is untrusted: closed shapes; anything dropped is first copied to `paulex.study.backup`.
- A record from a newer version is never written over.
- Unavailable storage is announced; the session continues in memory.
- Indicators come only from recorded events. External sites report nothing.
- Time comes from timestamps; silence longer than 3 minutes is not counted unless the student says so.
- Only answered questions enter the review history; submitting an exam twice records once.
- No network API in any shipped script (`verify-dist.mjs`), plus `connect-src 'none'`.
- A mock exam never claims to be official and gives no TRI score.

## Not in this version
AI tutor (no placeholder, no simulated answers), accounts and sync, export/import, disciplines other than Mathematics, offline mode.

## Extending
- Question: append to the topic file and to the answer key.
- Discipline: new topic ids in `types.ts` and content files; the planner and review work on ids, the labels in the UI that say "Matemática" need generalising first.
- Tutor: it would consume `lesson`, `question` and `attempt` records; define that interface when a real service exists, with its own privacy decision.
