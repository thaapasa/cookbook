import { useTranslation } from 'react-i18next';

/**
 * A diagonal ribbon across the top-right corner of the closest positioned ancestor,
 * for a recipe that nobody has made yet. `className` rounds the clip box to match the
 * corner of the ancestor.
 */
export function UntestedRibbon({
  size,
  className = '',
}: {
  size: 'card' | 'page';
  className?: string;
}) {
  const { t } = useTranslation();
  const box = size === 'card' ? 'size-40' : 'size-46';
  const ribbon =
    size === 'card' ? 'top-9 left-0 h-6 w-50 text-xs' : 'top-10.25 left-0 h-7 w-57.5 text-sm';
  return (
    <span
      className={`pointer-events-none absolute top-0 right-0 overflow-hidden ${box} ${className}`}
    >
      <span
        className={`absolute grid rotate-45 place-items-center bg-untested font-bold tracking-[0.04em] text-on-untested uppercase shadow-[0_1px_4px_var(--color-shadow)] ${ribbon}`}
      >
        {t('recipe.untested')}
      </span>
    </span>
  );
}
