import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { ApiError, sharedRecipeQuery } from '../api.ts';
import { ThemeButton } from '../components/AppHeader.tsx';
import { LogoIcon } from '../components/icons.tsx';
import { CookingScreen } from './CookingPage.tsx';
import { RecipeContent } from './RecipePage.tsx';

const route = getRouteApi('/shared/$token');
const cookRoute = getRouteApi('/shared/$token/cook');

/**
 * A recipe that someone shared with a link. The viewer doesn't need to log in, and
 * the page has no links to the rest of the app.
 */
export function SharedRecipePage() {
  const { t } = useTranslation();
  const { token } = route.useParams();
  const recipe = useQuery(sharedRecipeQuery(token));

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-290 items-center gap-6 px-4 py-3 sm:px-6 sm:py-4">
          <span className="flex items-center gap-2.5 text-ink">
            <LogoIcon />
            <span className="font-display text-[22px] font-bold tracking-tight">
              {t('app.name')}
            </span>
          </span>
          <div className="ml-auto">
            <ThemeButton />
          </div>
        </div>
      </header>
      {/* The recipe lays itself out by the width of this container, like beside the week panel. */}
      <div className="@container">
        <main className="mx-auto flex max-w-290 flex-col gap-8 px-4 pt-4 pb-18 sm:px-6 sm:pt-6">
          {recipe.isPending ? (
            <p className="text-muted">{t('common.loading')}</p>
          ) : recipe.isError ? (
            <p className="font-display text-2xl font-bold">
              {recipe.error instanceof ApiError && recipe.error.status === 404
                ? t('recipe.notFound')
                : t('common.loadError')}
            </p>
          ) : (
            <RecipeContent recipe={recipe.data} shareToken={token} />
          )}
        </main>
      </div>
    </>
  );
}

/** The cooking view of a shared recipe. */
export function SharedCookingPage() {
  const { token } = cookRoute.useParams();
  const recipe = useQuery(sharedRecipeQuery(token));
  return (
    <CookingScreen recipe={recipe} closeFallback={{ to: '/shared/$token', params: { token } }} />
  );
}
