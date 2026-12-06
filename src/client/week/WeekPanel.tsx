import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { useTranslation } from 'react-i18next';

import {
  addDays,
  type AddEntryInput,
  weekDates,
  type WeekPlanEntry,
} from '../../shared/week-plan.ts';
import { weekPlanQuery } from '../api.ts';
import { useBackState } from '../back.tsx';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  GripIcon,
  PlusIcon,
  TextLinesIcon,
} from '../components/icons.tsx';
import { RecipeThumb } from '../components/RecipePhoto.tsx';
import { useActiveDragType, useDragSource, useDropTarget } from '../editor/sortable.tsx';
import { useMediaQuery } from '../media.ts';
import { AddEntryField } from './AddEntryField.tsx';
import { useWeekPlanChanges } from './changes.ts';
import { useFormatDay, useWeekTitle } from './dates.ts';
import { findWeekEntry, panelEntryDragType, weekEntryKey } from './entry-drag.ts';
import type { usePanelState } from './panel-state.ts';

/** The items of a page that the user can drop on a day of the panel to add an entry. */
export type PanelDropSource = {
  /** The drag type of the items. */
  type: string;
  /** The new entry for the item with the key, or undefined if the item is gone. */
  toEntry: (key: string) => Pick<AddEntryInput, 'text' | 'recipeId'> | undefined;
  /** Tells how to add the items. */
  hint: string;
  /** Tells how to start a drag on a touchscreen, if a touch needs more than a drag. */
  touchHint?: string;
};

/** How far a press on the handle moves sideways before it opens or closes the panel, in pixels. */
const swipeDistance = 24;

const panelId = 'week-panel';

/**
 * A panel beside a page that shows one week of the plan. Items of the page
 * dropped on a day add an entry, and entries can be dragged to other days.
 */
export function WeekPanel(props: {
  panel: ReturnType<typeof usePanelState>;
  /** The items of the page, if the page has items to drop on the panel. */
  source: PanelDropSource | undefined;
  beforeToggle: () => void;
}) {
  const { panel, source, beforeToggle } = props;
  return (
    <div
      className={`sticky top-0 flex max-h-dvh w-(--week-panel-space) flex-none items-start gap-3 py-6 ${panel.open ? 'pr-6' : ''}`}
    >
      <PanelHandle
        open={panel.open}
        onToggle={() => {
          beforeToggle();
          panel.update({ open: !panel.open, start: panel.start });
        }}
      />
      {panel.open && (
        <WeekPlanPanel
          // A new mount for each week, so that a change still saving for the earlier week updates
          // that week's data, and its error doesn't show on the new week.
          key={panel.start}
          start={panel.start}
          onStartChange={(start) => panel.update({ open: true, start })}
          onEdit={panel.touch}
          source={source}
        />
      )}
    </div>
  );
}

/** Opens and closes the panel on a click, and on a drag sideways. */
function PanelHandle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const startX = useRef<number | null>(null);
  // Set when a drag toggled the panel, so the click that follows doesn't toggle it back.
  const swiped = useRef(false);

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    startX.current = e.clientX;
    swiped.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    if (open ? dx > swipeDistance : dx < -swipeDistance) {
      startX.current = null;
      swiped.current = true;
      onToggle();
    }
  };

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      aria-label={open ? t('weekPanel.close') : t('weekPanel.open')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (startX.current = null)}
      onPointerCancel={() => (startX.current = null)}
      onClick={() => {
        if (swiped.current) swiped.current = false;
        else onToggle();
      }}
      className={`flex flex-none cursor-ew-resize touch-none flex-col items-center justify-center select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        open
          ? 'mt-34 h-18 w-6 rounded-full bg-chip text-muted'
          : 'mt-28 min-h-37.5 w-11 gap-2.5 rounded-l-2xl border border-r-0 border-line bg-card py-3 text-ink shadow-[-4px_0_16px_var(--color-shadow)]'
      }`}
    >
      <GripIcon size={18} />
      {!open && (
        <span className="rotate-180 text-sm font-semibold tracking-[0.04em] [writing-mode:vertical-rl]">
          {t('weekPanel.title')}
        </span>
      )}
    </button>
  );
}

function WeekPlanPanel(props: {
  start: string;
  onStartChange: (start: string) => void;
  onEdit: () => void;
  source: PanelDropSource | undefined;
}) {
  const { start, onStartChange, onEdit, source } = props;
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const format = useFormatDay();
  const plan = useQuery(weekPlanQuery(start));
  const changes = useWeekPlanChanges(start);
  const backState = useBackState();
  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const title = useWeekTitle(start);
  const entries = plan.data ?? [];
  const dropTypes = source ? [source.type, panelEntryDragType] : [panelEntryDragType];
  // The day whose field for a new entry is open. One day at a time.
  const [addingDate, setAddingDate] = useState<string | null>(null);

  const dropOn = (date: string, key: string, type: string) => {
    onEdit();
    if (type === panelEntryDragType) {
      const entry = findWeekEntry(queryClient, key);
      if (entry && entry.date !== date) changes.update({ id: entry.id, date });
    } else {
      const entry = source?.toEntry(key);
      if (entry) changes.add({ date, ...entry });
    }
  };
  const remove = (id: string) => {
    onEdit();
    changes.remove(id);
  };
  // The new entry shows only when the server answers, so the field stays open
  // until then. Otherwise the empty day would flash its placeholder.
  const add = (entry: AddEntryInput) => {
    onEdit();
    changes.add(entry, { onSettled: () => setAddingDate(null) });
  };

  return (
    <aside
      id={panelId}
      aria-labelledby="week-panel-title"
      className="flex max-h-[calc(100dvh-3rem)] w-(--week-panel-width) flex-col gap-3 overflow-y-auto rounded-[22px] border border-line-soft bg-card p-4.5 shadow-[0_12px_32px_var(--color-shadow)]"
    >
      <div className="flex items-center gap-1.5">
        <Button
          onPress={() => onStartChange(addDays(start, -7))}
          aria-label={t('week.previous')}
          className={navButton}
        >
          <ChevronLeftIcon size={16} />
        </Button>
        <div className="flex flex-1 flex-col items-center leading-tight">
          <strong id="week-panel-title" className="font-display text-[19px] font-bold">
            {title}
          </strong>
          <span className="text-[13px] text-muted tabular-nums">
            {format.range(start, addDays(start, 6))}
          </span>
        </div>
        <Button
          onPress={() => onStartChange(addDays(start, 7))}
          aria-label={t('week.next')}
          className={navButton}
        >
          <ChevronRightIcon size={16} />
        </Button>
      </div>

      {changes.failed && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-accent-strong"
        >
          {t('weekEdit.saveError')}
        </p>
      )}
      {plan.isPending ? (
        <p className="text-muted">{t('common.loading')}</p>
      ) : plan.isError ? (
        <p className="text-accent-strong">{t('common.loadError')}</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {weekDates(start).map((date) => (
            <DayRow
              key={date}
              start={start}
              date={date}
              entries={entries.filter((e) => e.date === date)}
              dropTypes={dropTypes}
              onDrop={(key, type) => dropOn(date, key, type)}
              onRemove={remove}
              adding={addingDate === date}
              onStartAdding={() => setAddingDate(date)}
              onAdd={(entry) => add({ date, ...entry })}
              onCloseAdding={() => setAddingDate((d) => (d === date ? null : d))}
            />
          ))}
        </ol>
      )}

      <Link
        to="/week/$start/edit"
        params={{ start }}
        state={backState}
        className="inline-flex min-h-11 items-center justify-center rounded-full border border-field text-[15px] font-semibold text-ink no-underline hover:text-accent-strong"
      >
        {t('weekPanel.edit')}
      </Link>
      <p className="text-[13px] text-muted">
        {source ? source.hint : t('weekPanel.addHint')}
        {coarsePointer && source?.touchHint && ` ${source.touchHint}`}
      </p>
    </aside>
  );
}

const navButton =
  'grid size-10 flex-none cursor-pointer place-items-center rounded-full border border-line bg-card text-ink hover:text-accent-strong';

function DayRow(props: {
  start: string;
  date: string;
  entries: WeekPlanEntry[];
  dropTypes: string[];
  onDrop: (key: string, type: string) => void;
  onRemove: (id: string) => void;
  adding: boolean;
  onStartAdding: () => void;
  onAdd: (entry: Pick<AddEntryInput, 'text' | 'recipeId'>) => void;
  onCloseAdding: () => void;
}) {
  const {
    start,
    date,
    entries,
    dropTypes,
    onDrop,
    onRemove,
    adding,
    onStartAdding,
    onAdd,
    onCloseAdding,
  } = props;
  const { t } = useTranslation();
  const format = useFormatDay();
  const { ref, position } = useDropTarget<HTMLLIElement>(
    dropTypes,
    (key, _at, type) => onDrop(key, type),
    'after',
  );
  const activeType = useActiveDragType();
  const over = position !== null;
  const dragging = activeType !== null && dropTypes.includes(activeType);
  const day = format.shortWeekday(date);
  const empty = entries.length === 0;
  const addLabel = t('weekPanel.addTo', { day: `${day} ${format.dayMonth(date)}` });

  // A drag over the day closes its field, so that the drop target shows.
  useEffect(() => {
    if (over && adding) onCloseAdding();
  }, [over, adding, onCloseAdding]);

  return (
    <li
      ref={ref}
      aria-label={`${format.weekday(date)} ${format.dayMonth(date)}`}
      className={`flex min-h-13 gap-2.5 rounded-[14px] py-1.5 pr-1.5 pl-2.5 transition ${
        over
          ? 'bg-danger-soft shadow-[inset_0_0_0_2px_var(--color-accent)]'
          : dragging
            ? 'bg-field-soft shadow-[inset_0_0_0_1.5px_var(--color-field)]'
            : 'shadow-[inset_0_0_0_1px_var(--color-line-soft)]'
      }`}
    >
      <span className="flex w-9 flex-none flex-col pt-1.5 leading-tight">
        <strong className="text-[15px]">{day}</strong>
        <span className="text-[11px] text-muted tabular-nums">{format.dayMonth(date)}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {entries.map((entry) => (
          <EntryChip
            key={entry.id}
            start={start}
            entry={entry}
            removeLabel={t('weekPanel.remove', { name: entry.text, day })}
            onRemove={() => onRemove(entry.id)}
          />
        ))}
        {over ? (
          <span className="flex min-h-10.5 items-center rounded-[10px] px-2.5 text-sm font-semibold text-today-ink">
            {t('weekPanel.dropHere')}
          </span>
        ) : adding && empty ? (
          <AddEntryField
            label={addLabel}
            placeholder={t('weekPanel.addPlaceholder')}
            onAddRecipe={(recipe) => onAdd({ text: recipe.title, recipeId: recipe.id })}
            onAddText={(text) => onAdd({ text })}
            onClose={onCloseAdding}
            compact
            autoFocus
          />
        ) : (
          empty && (
            <Button
              onPress={onStartAdding}
              aria-label={addLabel}
              className="group flex min-h-10.5 cursor-pointer items-center gap-2 rounded-[10px] border-[1.5px] border-dashed border-line px-2.5 text-left text-sm text-faint hover:border-field hover:bg-field-soft hover:text-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <PlusIcon size={14} className="hidden group-hover:block" />
              {t('weekPanel.empty')}
            </Button>
          )
        )}
      </span>
    </li>
  );
}

function EntryChip(props: {
  start: string;
  entry: WeekPlanEntry;
  removeLabel: string;
  onRemove: () => void;
}) {
  const { start, entry, removeLabel, onRemove } = props;
  const [dragging, setDragging] = useState(false);
  const drag = useDragSource({
    type: panelEntryDragType,
    itemKey: weekEntryKey(start, entry.id),
    onDraggingChange: setDragging,
  });
  const { recipe } = entry;

  return (
    <span
      {...drag}
      className={`flex cursor-grab touch-none items-center gap-2 rounded-[10px] bg-paper p-1 select-none [-webkit-touch-callout:none] ${
        dragging ? 'opacity-40' : ''
      }`}
    >
      {recipe ? (
        <RecipeThumb recipeId={recipe.id} photo={recipe.photo} className="size-8.5 rounded-lg" />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-8.5 flex-none place-items-center rounded-lg border-[1.5px] border-dashed border-dashed-line text-faint"
        >
          <TextLinesIcon size={14} />
        </span>
      )}
      <span className="min-w-0 flex-1 text-sm leading-tight font-semibold">{entry.text}</span>
      <Button
        onPress={onRemove}
        aria-label={removeLabel}
        className="grid size-8 flex-none cursor-pointer place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-accent-strong"
      >
        <CloseIcon size={12} />
      </Button>
    </span>
  );
}
