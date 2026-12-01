import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { currentWeekStart } from './dates.ts';

const tabClass =
  'inline-flex min-h-9 items-center rounded-full px-4 text-sm font-semibold text-ink-soft no-underline hover:text-accent-strong aria-[current=page]:bg-card aria-[current=page]:text-ink aria-[current=page]:shadow-[0_1px_2px_var(--color-shadow)]';

/**
 * Switches between the week view and the week stream. Phones don't show the
 * week stream, so they don't show the switch either.
 */
export function WeekTabs({ current }: { current: 'plan' | 'stream' }) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('weekTabs.label')}
      className="flex flex-none gap-1 rounded-full bg-chip p-1 max-md:hidden"
    >
      <Link
        to="/week/$start"
        params={{ start: currentWeekStart() }}
        aria-current={current === 'plan' ? 'page' : undefined}
        className={tabClass}
      >
        {t('weekTabs.plan')}
      </Link>
      <Link
        to="/week/stream"
        aria-current={current === 'stream' ? 'page' : undefined}
        className={tabClass}
      >
        {t('weekTabs.stream')}
      </Link>
    </nav>
  );
}
