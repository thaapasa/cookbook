import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useElementScrollRestoration } from '@tanstack/react-router';
import { type Ref, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { addDays, weekDates, type WeekPlanEntry } from '../../shared/week-plan.ts';
import { weekPlanQuery } from '../api.ts';
import { useBackState } from '../back.tsx';
import { TextLinesIcon } from '../components/icons.tsx';
import { RecipeThumb } from '../components/RecipePhoto.tsx';
import { RequireUser } from '../components/RequireUser.tsx';
import { useDragSource } from '../editor/sortable.tsx';
import { headerSearchMedia, useMediaQuery } from '../media.ts';
import { today, useFormatDay, useWeekTitle } from '../week/dates.ts';
import { usePanelState } from '../week/panel-state.ts';
import { useWeekStream } from '../week/useWeekStream.ts';
import { type PanelDropSource, WeekPanel } from '../week/WeekPanel.tsx';
import { WeekTabs } from '../week/WeekTabs.tsx';

const streamEntryDragType = 'application/x-cookbook-week-stream-entry';
const scrollRestorationId = 'week-stream';

export function WeekStreamPage() {
  const wide = useMediaQuery(headerSearchMedia);
  // Phones have no room for the week panel, and the stream is for planning with it.
  if (!wide) return <Navigate to="/week" replace />;
  return (
    <RequireUser>
      <WeekStream />
    </RequireUser>
  );
}

function WeekStream() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const stream = useWeekStream();
  const panel = usePanelState();
  const [showDays, setShowDays] = useState(true);
  const { weeks, current, hasOlder, loadOlder } = stream;

  const dropSource: PanelDropSource = {
    type: streamEntryDragType,
    toEntry: (key) => {
      const [start, id] = key.split(' ');
      const entry = queryClient
        .getQueryData(weekPlanQuery(start).queryKey)
        ?.find((e) => e.id === id);
      return entry && { text: entry.text, recipeId: entry.recipe?.id ?? null };
    },
    hint: t('weekStream.hint'),
    touchHint: t('weekStream.touchHint'),
  };

  const stripRef = useRef<HTMLDivElement>(null);
  const currentWeekRef = useRef<HTMLElement>(null);
  const restoredX = useElementScrollRestoration({ id: scrollRestorationId })?.scrollX;
  // The strip stays hidden until it is placed, so that the user doesn't see it jump.
  const [placed, setPlaced] = useState(false);
  // How far the current week was from the right edge of the strip, to keep it there when weeks are
  // added on the right. The weeks move with that edge when the week panel opens or closes.
  const currentWeekOffset = useRef<number | null>(null);
  const futureWeeks = weeks.filter((w) => w.start >= current).length;

  const rememberCurrentWeek = () => {
    currentWeekOffset.current = offsetFromRight(stripRef.current, currentWeekRef.current);
  };

  // Opens on the current week at the right edge, or where the user was before opening a recipe.
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const week = currentWeekRef.current;
    if (placed || !strip || !week) return;
    const target =
      restoredX ??
      strip.scrollLeft +
        week.getBoundingClientRect().right +
        parseFloat(getComputedStyle(strip).paddingRight) -
        strip.getBoundingClientRect().right;
    // The weeks are in reverse order, so the scroll position is 0 at the right edge and negative
    // to the left of it. Until enough past weeks arrive, the strip may not scroll that far.
    if (target < strip.clientWidth - strip.scrollWidth && hasOlder && !stream.olderFailed) {
      loadOlder();
      return;
    }
    strip.scrollLeft = target;
    currentWeekOffset.current = offsetFromRight(strip, week);
    setPlaced(true);
  }, [placed, weeks, restoredX, hasOlder, loadOlder, stream.olderFailed]);

  // A week added on the right, such as one planned further ahead, would push the weeks in view
  // to the left, because the scroll position counts from the right edge.
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const offset = offsetFromRight(strip, currentWeekRef.current);
    if (!placed || !strip || offset === null || currentWeekOffset.current === null) return;
    strip.scrollLeft += currentWeekOffset.current - offset;
    rememberCurrentWeek();
    // Only a change in the number of future weeks moves the weeks in view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [futureWeeks]);

  // Reads the next older batch once the user has scrolled past the middle of the loaded weeks,
  // so that it's there before the user reaches the end.
  const checkOlder = useCallback(() => {
    const strip = stripRef.current;
    if (!strip || !hasOlder) return;
    // The weeks are in reverse order, so the scroll position counts from the right edge.
    const toLeftEnd = strip.scrollWidth - strip.clientWidth - Math.abs(strip.scrollLeft);
    if (toLeftEnd < Math.max(strip.scrollWidth / 2, 2 * strip.clientWidth)) loadOlder();
  }, [hasOlder, loadOlder]);
  useEffect(checkOlder, [checkOlder, weeks.length]);

  // Extends the strip to the bottom of the window, so that its scroll bar is at the bottom when the
  // weeks are short. The header above it can wrap, so its height is measured.
  const showStrip = !stream.isPending && !stream.isError;
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!showStrip || !strip) return;
    const fit = () => {
      const top = strip.getBoundingClientRect().top + window.scrollY;
      strip.style.minHeight = `calc(100dvh - ${top}px)`;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [showStrip]);

  return (
    <div className="flex items-start">
      <main className="flex min-w-0 flex-1 flex-col gap-5 pt-6">
        <h1 className="sr-only">{t('weekTabs.stream')}</h1>
        <div className="flex items-center gap-5 px-6">
          <WeekTabs current="stream" />
          <DaysSwitch on={showDays} onChange={setShowDays} />
        </div>
        {stream.isPending ? (
          <p className="px-6 text-muted">{t('common.loading')}</p>
        ) : stream.isError ? (
          <p className="px-6 text-accent-strong">{t('common.loadError')}</p>
        ) : (
          // Reversed, so that the browser counts the scroll position from the right edge, and
          // older weeks added on the left don't move the weeks in view.
          <div
            ref={stripRef}
            onScroll={() => {
              checkOlder();
              rememberCurrentWeek();
            }}
            data-scroll-restoration-id={scrollRestorationId}
            className={`flex flex-row-reverse items-start gap-3.5 overflow-x-auto px-6 pt-1 pb-4.5 [scrollbar-width:thin] ${
              placed ? '' : 'invisible'
            }`}
          >
            <EndCard title={t('weekStream.noLater')} text={t('weekStream.noLaterHint')} />
            {weeks.map((week) => (
              <WeekColumn
                key={week.start}
                ref={week.start === current ? currentWeekRef : undefined}
                start={week.start}
                initial={week.entries}
                current={current}
                showDays={showDays}
                draggable={panel.open}
              />
            ))}
            {hasOlder ? (
              <EndCard title={stream.olderFailed ? t('common.loadError') : t('common.loading')} />
            ) : (
              <EndCard title={t('weekStream.noEarlier')} />
            )}
          </div>
        )}
      </main>
      <WeekPanel panel={panel} source={dropSource} />
    </div>
  );
}

/** How far the right edge of the week is from the right edge of the strip, in pixels. */
function offsetFromRight(strip: HTMLElement | null, week: HTMLElement | null): number | null {
  return strip && week
    ? strip.getBoundingClientRect().right - week.getBoundingClientRect().right
    : null;
}

function DaysSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-field bg-card pr-4 pl-2.5 text-[15px] font-semibold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span
        aria-hidden="true"
        className={`flex h-5.5 w-9 items-center rounded-full p-0.5 ${
          on ? 'justify-end bg-ink' : 'justify-start bg-field'
        }`}
      >
        <span className="size-4.5 rounded-full bg-card" />
      </span>
      {t('weekStream.showDays')}
    </button>
  );
}

function EndCard({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex min-h-60 w-50 flex-none flex-col items-center justify-center gap-1.5 self-stretch rounded-[20px] border border-dashed border-field p-4 text-center text-sm text-muted">
      <strong className="text-ink">{title}</strong>
      {text && <span>{text}</span>}
    </div>
  );
}

function WeekColumn(props: {
  ref?: Ref<HTMLElement>;
  start: string;
  /** The entries from the request that read the week, for when the week's own cache is gone. */
  initial: WeekPlanEntry[] | undefined;
  current: string;
  showDays: boolean;
  /** Whether the entries can be dragged. Only an open week panel takes them. */
  draggable: boolean;
}) {
  const { ref, start, initial, current, showDays, draggable } = props;
  const { t } = useTranslation();
  const format = useFormatDay();
  // The stream's requests fill this cache, and the week panel changes it. The column never reads
  // the week by itself, so that a hundred weeks don't make a hundred requests.
  // The initial data counts as old, so that the next read of the stream replaces it.
  const plan = useQuery({
    ...weekPlanQuery(start),
    initialData: initial,
    initialDataUpdatedAt: 0,
    enabled: false,
  });
  const title = useWeekTitle(start);
  const end = addDays(start, 6);
  const thisYear = today().slice(0, 4);
  const range = `${format.dayMonth(start)} – ${format.dayMonth(end)}${
    end.slice(0, 4) === thisYear ? '' : end.slice(0, 4)
  }`;
  const past = start < current;
  const isCurrent = start === current;
  const entries = plan.data;

  return (
    <section
      ref={ref}
      aria-label={`${format.range(start, end)}, ${title}`}
      className={`flex w-62 flex-none flex-col gap-0.5 rounded-[20px] px-2.5 py-3 ${
        isCurrent
          ? 'border-2 border-ink bg-card'
          : past
            ? 'border border-line-soft bg-card'
            : 'border-[1.5px] border-dashed border-future-line bg-field-soft'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 px-1 pb-1">
        <Link
          to="/week/$start"
          params={{ start }}
          className="font-display text-[17px] font-bold text-ink tabular-nums no-underline hover:text-accent-strong hover:underline"
        >
          {range}
        </Link>
        <span
          className={`text-xs whitespace-nowrap ${
            isCurrent
              ? 'rounded-full bg-ink px-2 py-px font-semibold text-on-ink'
              : past
                ? 'text-muted'
                : 'font-semibold text-future-ink'
          }`}
        >
          {title}
        </span>
      </div>
      {!entries ? (
        <p className="px-1 py-2 text-sm text-muted">{t('common.loading')}</p>
      ) : past && entries.length === 0 ? (
        <p className="px-1 py-2 text-sm text-faint italic">{t('weekStream.emptyWeek')}</p>
      ) : showDays ? (
        weekDates(start).map((date) => {
          const day = entries.filter((e) => e.date === date);
          if (past && day.length === 0) return null;
          return (
            <div key={date} className="flex flex-col">
              <span className="px-1 pt-1.5 pb-0.5 text-xs font-semibold tracking-[0.06em] text-muted uppercase">
                {format.shortWeekday(date)} {format.dayMonth(date)}
              </span>
              {day.map((entry) => (
                <StreamEntry key={entry.id} start={start} entry={entry} draggable={draggable} />
              ))}
              {day.length === 0 && (
                <span className="mx-1 my-0.5 rounded-[9px] border-[1.5px] border-dashed border-line px-2.5 py-2 text-[13px] text-faint">
                  {t('weekStream.notPlanned')}
                </span>
              )}
            </div>
          );
        })
      ) : entries.length ? (
        entries.map((entry) => (
          <StreamEntry key={entry.id} start={start} entry={entry} draggable={draggable} />
        ))
      ) : (
        <span className="mx-1 my-0.5 rounded-[9px] border-[1.5px] border-dashed border-line px-2.5 py-2 text-[13px] text-faint">
          {t('weekStream.notPlanned')}
        </span>
      )}
    </section>
  );
}

const entryClass =
  'flex items-center gap-2.5 rounded-[10px] p-1 text-ink no-underline hover:bg-field-soft';

/** An entry that the user can drag to the week panel. An entry with a recipe links to it. */
function StreamEntry(props: { start: string; entry: WeekPlanEntry; draggable: boolean }) {
  const { start, entry, draggable } = props;
  const backState = useBackState('weekTabs.stream');
  const [dragging, setDragging] = useState(false);
  const drag = useDragSource({
    type: streamEntryDragType,
    itemKey: `${start} ${entry.id}`,
    // A swipe over the weeks must still scroll them.
    longPress: true,
    disabled: !draggable,
    onDraggingChange: setDragging,
  });
  const { recipe } = entry;
  const className = `${entryClass} ${
    draggable ? 'cursor-grab select-none [-webkit-touch-callout:none]' : ''
  } ${dragging ? 'opacity-40' : ''}`;
  const text = <span className="text-sm leading-tight font-medium">{entry.text}</span>;

  if (!recipe) {
    return (
      <div {...drag} title={entry.text} className={className}>
        <span
          aria-hidden="true"
          className="grid size-10 flex-none place-items-center rounded-[9px] border-[1.5px] border-dashed border-dashed-line text-faint"
        >
          <TextLinesIcon size={16} />
        </span>
        {text}
      </div>
    );
  }
  return (
    <Link
      to="/recipes/$recipeId"
      params={{ recipeId: recipe.id }}
      state={backState}
      {...drag}
      title={entry.text}
      className={className}
    >
      <RecipeThumb
        recipeId={recipe.id}
        photo={recipe.photo}
        loading="lazy"
        className="size-10 rounded-[9px]"
      />
      {text}
    </Link>
  );
}
