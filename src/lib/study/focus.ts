// The study timer. Time is computed from timestamps, never accumulated by ticking, so a throttled tab
// cannot drift. It never counts past the chosen length, and time with the page closed or suspended is not
// counted unless the student says it was study.
import type { FocusState, Session, TopicId } from './types.ts';

/** Longer than a throttled background tab's one tick a minute. */
export const GAP_MS = 3 * 60_000;
/** Shorter sessions are not recorded. */
export const MIN_SESSION_MS = 60_000;

export const startFocus = (targetMinutes: number, topic: TopicId | null, now: number): FocusState =>
  ({ startedAt: now, countedMs: 0, runningSince: now, lastSeenAt: now, targetMs: targetMinutes * 60_000, topic });

export const elapsedMs = (s: FocusState, now: number): number =>
  Math.min(s.targetMs, s.countedMs + (s.runningSince === null ? 0 : Math.max(0, now - s.runningSince)));

export const pauseFocus = (s: FocusState, now: number): FocusState =>
  s.runningSince === null ? s : { ...s, countedMs: elapsedMs(s, now), runningSince: null, lastSeenAt: now };

export const resumeFocus = (s: FocusState, now: number): FocusState =>
  s.runningSince !== null ? s : { ...s, runningSince: now, lastSeenAt: now };

/** A heartbeat. After a long silence the timer pauses where it was last seen and reports the gap. */
export function touchFocus(s: FocusState, now: number): { state: FocusState; gapMs: number } {
  if (s.runningSince === null || now - s.lastSeenAt <= GAP_MS) return { state: { ...s, lastSeenAt: now }, gapMs: 0 };
  return { state: { ...pauseFocus(s, s.lastSeenAt), lastSeenAt: now }, gapMs: now - s.lastSeenAt };
}

export const includeGap = (s: FocusState, gapMs: number): FocusState =>
  ({ ...s, countedMs: Math.min(s.targetMs, s.countedMs + Math.max(0, gapMs)) });

export function endFocus(s: FocusState, now: number): Session | null {
  const ms = elapsedMs(s, now);
  return ms < MIN_SESSION_MS ? null : { id: `f${s.startedAt}`, startedAt: s.startedAt, endedAt: now, ms, topic: s.topic };
}
