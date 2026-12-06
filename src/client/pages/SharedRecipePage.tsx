import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';

import { sharedRecipeQuery } from '../api.ts';
import { Logo, ThemeButton } from '../components/AppHeader.tsx';
import { RecipeQueryView } from '../components/RecipeQueryView.tsx';
import { CookingScreen } from './CookingPage.tsx';
import { RecipeContent, RecipeMain } from './RecipePage.tsx';

const route = getRouteApi('/shared/$token');
const cookRoute = getRouteApi('/shared/$token/cook');

/**
 * A recipe that someone shared with a link. The viewer doesn't need to log in, and
 * the page has no links to the rest of the app.
 */
export function SharedRecipePage() {
  const { token } = route.useParams();
  const recipe = useQuery(sharedRecipeQuery(token));

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-290 items-center gap-6 px-4 py-3 sm:px-6 sm:py-4">
          <span className="flex items-center gap-2.5 text-ink">
            <Logo />
          </span>
          <div className="ml-auto">
            <ThemeButton />
          </div>
        </div>
      </header>
      {/* The recipe lays itself out by the width of this container, like beside the week panel. */}
      <div className="@container">
        <RecipeMain>
          <RecipeQueryView query={recipe}>
            {(data) => <RecipeContent recipe={data} shareToken={token} />}
          </RecipeQueryView>
        </RecipeMain>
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
