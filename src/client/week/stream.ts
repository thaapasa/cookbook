import { addDays, weekStart } from '../../shared/week-plan.ts';

/** How many past weeks one request of the week stream reads. */
export const streamBatchWeeks = 10;

/** How many weeks ahead the week stream shows at most, so that a typo in a date can't fill it. */
export const streamMaxWeeksAhead = 52;

/** Returns the starts of the weeks from `from` to `to`, both included, newest first. */
export function weeksNewestFirst(from: string, to: string): string[] {
  const weeks = [];
  for (let start = to; start >= from; start = addDays(start, -7)) weeks.push(start);
  return weeks;
}

/** The dates of a batch of past weeks, where `newest` is the start of its newest week. */
export function batchRange(newest: string): { from: string; to: string } {
  return { from: addDays(newest, -7 * (streamBatchWeeks - 1)), to: addDays(newest, 6) };
}

/**
 * Returns the start of the newest week of the batch after the one that starts
 * at `newest`, or undefined if that batch has the oldest entry, `first`.
 */
export function nextBatch(newest: string, first: string | null): string | undefined {
  const { from } = batchRange(newest);
  return first !== null && weekStart(first) < from ? addDays(from, -7) : undefined;
}

/**
 * The start of the last week that the stream shows: the week of the newest
 * entry, but at least next week and at most `streamMaxWeeksAhead` ahead.
 */
export function lastStreamWeek(current: string, last: string | null): string {
  const next = addDays(current, 7);
  const max = addDays(current, 7 * streamMaxWeeksAhead);
  const lastWeek = last === null ? next : weekStart(last);
  return lastWeek < next ? next : lastWeek > max ? max : lastWeek;
}
