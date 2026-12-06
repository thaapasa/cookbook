import { type QueryClient, useQueryClient } from '@tanstack/react-query';

import type { AddEntryInput, WeekPlanEntry } from '../../shared/week-plan.ts';
import { weekPlanQuery } from '../api.ts';
import type { PanelDropSource } from './WeekPanel.tsx';

/** The entries of the week pages: the week view, the week stream and the week edit view. */
export const weekEntryDragType = 'application/x-cookbook-week-entry';

/** The entries of the week panel. */
export const panelEntryDragType = 'application/x-cookbook-week-panel-entry';

/** The drag key of a week entry: the start of its week and its id. */
export function weekEntryKey(start: string, id: string): string {
  return `${start} ${id}`;
}

/** Returns the id of the entry in a drag key from `weekEntryKey`. */
export function weekEntryId(key: string): string {
  return key.split(' ')[1] ?? '';
}

/** Finds the entry of a drag key from `weekEntryKey` in the cached week plan. */
export function findWeekEntry(queryClient: QueryClient, key: string): WeekPlanEntry | undefined {
  const [start, id] = key.split(' ');
  return queryClient.getQueryData(weekPlanQuery(start).queryKey)?.find((e) => e.id === id);
}

/** The new entry that copies an entry: the same text and recipe, without the note. */
export function copyEntry(entry: WeekPlanEntry): Pick<AddEntryInput, 'text' | 'recipeId'> {
  return { text: entry.text, recipeId: entry.recipe?.id ?? null };
}

/** The week entries of a page, as the items that the week panel takes. */
export function useWeekEntrySource(hint: string, touchHint?: string): PanelDropSource {
  const queryClient = useQueryClient();
  return {
    type: weekEntryDragType,
    toEntry: (key) => {
      const entry = findWeekEntry(queryClient, key);
      return entry && copyEntry(entry);
    },
    hint,
    touchHint,
  };
}
