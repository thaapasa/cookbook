import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { addDays, type WeekPlanEntry, weekStart } from '../../shared/week-plan.ts';
import { fetchWeekPlan, weekPlanBoundsQuery, weekPlanPollMs, weekPlanQuery } from '../api.ts';
import { currentWeekStart } from './dates.ts';
import { batchRange, lastStreamWeek, nextBatch, weeksNewestFirst } from './stream.ts';

/** A week of the stream, with its entries from the request that read it. */
export type StreamWeek = { start: string; entries: WeekPlanEntry[] | undefined };

function entriesOfWeek(entries: WeekPlanEntry[], start: string): WeekPlanEntry[] {
  const end = addDays(start, 6);
  return entries.filter((e) => e.date >= start && e.date <= end);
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
  const queryClient = useQueryClient();
  const current = currentWeekStart();
  const bounds = useQuery(weekPlanBoundsQuery);
  const first = bounds.data?.first ?? null;
  const lastWeek = lastStreamWeek(current, bounds.data?.last ?? null);
  const hasPast = first !== null && weekStart(first) < current;

  const readWeeks = async (from: string, to: string) => {
    const entries = await fetchWeekPlan(from, to);
    // While a change is saving, the cache of its week already shows it, and this data may not.
    const saving = queryClient.isMutating({ mutationKey: ['week-plan'] }) > 0;
    for (const start of weeksNewestFirst(from, addDays(to, -6))) {
      const { queryKey } = weekPlanQuery(start);
      if (!saving || !queryClient.getQueryData(queryKey)) {
        queryClient.setQueryData(queryKey, entriesOfWeek(entries, start));
      }
    }
    return entries;
  };

  const future = useQuery({
    queryKey: ['week-stream', 'future', current, lastWeek],
    queryFn: () => readWeeks(current, addDays(lastWeek, 6)),
    enabled: bounds.isSuccess,
    refetchInterval: weekPlanPollMs,
  });

  const past = useInfiniteQuery({
    queryKey: ['week-stream', 'past', current],
    queryFn: ({ pageParam }) => {
      const { from, to } = batchRange(pageParam);
      return readWeeks(from, to);
    },
    initialPageParam: addDays(current, -7),
    getNextPageParam: (_page, _pages, newest) => nextBatch(newest, first),
    enabled: bounds.isSuccess && hasPast,
    // Past weeks change only through the week panel, which updates the cache of the week.
    staleTime: Infinity,
  });

  const weeks = useMemo((): StreamWeek[] => {
    if (!bounds.isSuccess) return [];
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
  }, [bounds.isSuccess, current, lastWeek, future.data, hasPast, past.data, first]);

  return {
    /** Newest first. Empty until the dates of the oldest and the newest entry are known. */
    weeks,
    current,
    isPending: bounds.isPending,
    isError: bounds.isError || future.isError,
    /** Whether reading the older weeks failed. Asking again retries. */
    olderFailed: past.isError,
    /** Whether older weeks exist that aren't read yet. */
    hasOlder: !bounds.isSuccess || (hasPast && (!past.data || past.hasNextPage)),
    loadingOlder: past.isFetching,
    loadOlder: () => {
      if (past.hasNextPage && !past.isFetching) void past.fetchNextPage();
    },
  };
}
