import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { Recipe } from '../../shared/recipe.ts';
import { ApiError } from '../api.ts';

/**
 * Shows the recipe of a query with `children`, or a loading or error text while the
 * query has no recipe.
 */
export function RecipeQueryView({
  query,
  loadingClassName = 'text-muted',
  errorClassName = 'font-display text-2xl font-bold',
  children,
}: {
  query: UseQueryResult<Recipe>;
  loadingClassName?: string;
  errorClassName?: string;
  children: (recipe: Recipe) => ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isPending) return <p className={loadingClassName}>{t('common.loading')}</p>;
  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return <p className={errorClassName}>{t(notFound ? 'recipe.notFound' : 'common.loadError')}</p>;
  }
  return children(query.data);
}
