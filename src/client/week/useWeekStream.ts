import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { addDays, type WeekPlanEntry, weekStart } from '../../shared/week-plan.ts';
import { fetchWeekPlan, weekPlanBoundsQuery, weekPlanPollMs, weekPlanQuery } from '../api.ts';
import { queryClient } from '../query-client.ts';
import { currentWeekStart } from './dates.ts';
import { batchRange, lastStreamWeek, nextBatch, weeksNewestFirst } from './stream.ts';

/** A week of the stream, with its entries from the request that read it. */
export type StreamWeek = { start: string; entries: WeekPlanEntry[] | undefined };

function entriesOfWeek(entries: WeekPlanEntry[], start: string): WeekPlanEntry[] {
  const end = addDays(start, 6);
  return entries.filter((e) => e.date >= start && e.date <= end);
}

/**
 * Reads the entries from `from` to `to`, and fills the cache of each week in
 * the range. `to` is the last day of a week.
 */
async function readWeeks(from: string, to: string) {
  const startedAt = Date.now();
  const entries = await fetchWeekPlan(from, to);
  for (const start of weeksNewestFirst(from, addDays(to, -6))) {
    const { queryKey } = weekPlanQuery(start);
    // A change in the week panel, or a newer read, may have updated the week while this request
    // ran, and this data would undo it.
    const updatedAt = queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
    if (updatedAt <= startedAt) queryClient.setQueryData(queryKey, entriesOfWeek(entries, start));
  }
  return entries;
}

/**
 * Reads the weeks of the week stream. The current and the future weeks are
 * read in one request, and polled. The past weeks are read in batches of ten,
 * older batches on demand, and not polled, because they rarely change.
 *
 * Each request also fills the cache of each week it read. The week columns
 * read those caches, as the week panel does, so a change in the panel shows in
 * the stream at once.
 */
export function useWeekStream() {
  const current = currentWeekStart();
  const bounds = useQuery(weekPlanBoundsQuery);
  const first = bounds.data?.first ?? null;
  const lastWeek = lastStreamWeek(current, bounds.data?.last ?? null);
  // A failed poll sets the error status but keeps the data, so the stream goes by the data.
  const hasBounds = bounds.data !== undefined;
  const hasPast = first !== null && weekStart(first) < current;

  const future = useQuery({
    queryKey: ['week-stream', 'future', current, lastWeek],
    queryFn: () => readWeeks(current, addDays(lastWeek, 6)),
    enabled: hasBounds,
    refetchInterval: weekPlanPollMs,
    // A week added further ahead changes the key. Until the new range arrives, the old one stays.
    placeholderData: keepPreviousData,
  });

  const past = useInfiniteQuery({
    queryKey: ['week-stream', 'past', current],
    queryFn: ({ pageParam }) => {
      const { from, to } = batchRange(pageParam);
      return readWeeks(from, to);
    },
    initialPageParam: addDays(current, -7),
    getNextPageParam: (_page, _pages, newest) => nextBatch(newest, first),
    enabled: hasBounds && hasPast,
    // Past weeks change only through the week panel, which updates the cache of the week.
    staleTime: Infinity,
  });

  const weeks = useMemo((): StreamWeek[] => {
    if (!hasBounds) return [];
    const futureWeeks = weeksNewestFirst(current, lastWeek).map((start) => ({
      start,
      entries: future.data && entriesOfWeek(future.data, start),
    }));
    if (!hasPast || !past.data) return futureWeeks;
    const firstWeek = weekStart(first);
    const pastWeeks = past.data.pages.flatMap((entries, i) => {
      const newest = past.data.pageParams[i] as string;
      const { from } = batchRange(newest);
      return weeksNewestFirst(from < firstWeek ? firstWeek : from, newest).map((start) => ({
        start,
        entries: entriesOfWeek(entries, start),
      }));
    });
    return [...futureWeeks, ...pastWeeks];
  }, [hasBounds, current, lastWeek, future.data, hasPast, past.data, first]);

  const { hasNextPage, isFetching, fetchNextPage } = past;
  const loadOlder = useCallback(() => {
    // Two checks can ask in the same render, and the second must not cancel the first.
    if (hasNextPage && !isFetching) void fetchNextPage({ cancelRefetch: false });
  }, [hasNextPage, isFetching, fetchNextPage]);

  return {
    /** Newest first. Empty until the dates of the oldest and the newest entry are known. */
    weeks,
    current,
    isPending: bounds.isPending,
    // A failed poll keeps the earlier data, so the error shows only when there is no data at all.
    isError: (bounds.isError && !bounds.data) || (future.isError && !future.data),
    /** Whether reading the older weeks failed. Asking again retries. */
    olderFailed: past.isError,
    /** Whether older weeks exist that aren't read yet. */
    hasOlder: !hasBounds || (hasPast && (!past.data || past.hasNextPage)),
    loadOlder,
  };
}
