import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
  useMatches,
} from '@tanstack/react-router';
import { z } from 'zod';

import { meQuery, recipeListQuery } from './api.ts';
import { type BackTarget, ExternalSearch } from './back.tsx';
import { AppHeader } from './components/AppHeader.tsx';
import { LoginGuard } from './components/LoginGuard.tsx';
import { CookingPage } from './pages/CookingPage.tsx';
import { EditorPage } from './pages/EditorPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { RecipeListPage } from './pages/RecipeListPage.tsx';
import { RecipePage } from './pages/RecipePage.tsx';
import { SharedCookingPage, SharedRecipePage } from './pages/SharedRecipePage.tsx';
import { WeekEditPage } from './pages/WeekEditPage.tsx';
import { WeekPage } from './pages/WeekPage.tsx';
import { WeekStreamPage } from './pages/WeekStreamPage.tsx';
import { queryClient } from './query-client.ts';
import { currentWeekStart, normalizeWeekStart } from './week/dates.ts';
import { WeekPanelArea } from './week/WeekPanelArea.tsx';

const rootRoute = createRootRoute({
  component: () => (
    <div className="min-h-screen">
      <LoginGuard>
        <Outlet />
      </LoginGuard>
    </div>
  ),
});

/** The text of the recipe search in the app header, on every page that has the header. */
const MainSearch = z.object({
  q: z.string().optional().catch(undefined),
});

/** Pages with the app header. The editor has its own header. */
const mainRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_main',
  validateSearch: MainSearch,
  component: MainLayout,
});

/**
 * The header, and below it the page with the week panel on its right. The panel stays
 * mounted while the user moves between the pages that show it.
 */
function MainLayout() {
  const weekPanel = useMatches({
    select: (matches) => matches.some((m) => m.staticData.weekPanel),
  });
  return (
    <WeekPanelArea show={weekPanel} header={<AppHeader />}>
      <Outlet />
    </WeekPanelArea>
  );
}

const RecipeListSearch = z.object({
  tags: z.array(z.string()).optional().catch(undefined),
});

const recipeListRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '/',
  staticData: { weekPanel: true },
  validateSearch: RecipeListSearch,
  loaderDeps: ({ search }) => ({ q: search.q, tags: search.tags }),
  // Opening the page waits for the list, so that the router can restore the scroll
  // position, also after a reload. Typing in the search field does not wait; the
  // page shows the previous results until the new ones arrive.
  // Without a login, the login guard sends the user to the login page, and the page
  // needs no list. If the list fails, such as when the session has ended, the page
  // handles the error.
  loader: async ({ deps, cause }) => {
    if (cause !== 'enter') return;
    const { user } = await queryClient.ensureQueryData(meQuery);
    if (user) await queryClient.ensureQueryData(recipeListQuery(deps)).catch(() => undefined);
  },
  component: RecipeListPage,
});

const recipeRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '/recipes/$recipeId',
  staticData: { weekPanel: true },
  validateSearch: ExternalSearch,
  component: RecipePage,
});

const LoginSearch = z.object({
  // Only paths within the app, so that the login page cannot redirect elsewhere.
  redirect: z
    .string()
    .regex(/^\/(?![/\\])/)
    .optional()
    .catch(undefined),
});

const loginRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '/login',
  staticData: { public: true },
  validateSearch: LoginSearch,
  component: LoginPage,
});

const profileRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '/profile',
  component: ProfilePage,
});

const newRecipeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/recipes/new',
  component: EditorPage,
});

const editRecipeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/recipes/$recipeId/edit',
  component: EditorPage,
});

const cookingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/recipes/$recipeId/cook',
  validateSearch: ExternalSearch,
  component: CookingPage,
});

/** A recipe that someone shared with a link. These pages don't need a login. */
const sharedRecipeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/shared/$token',
  staticData: { public: true },
  component: SharedRecipePage,
});

const sharedCookingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/shared/$token/cook',
  staticData: { public: true },
  component: SharedCookingPage,
});

const weekRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '/week',
  beforeLoad: () => {
    redirect({
      to: '/week/$start',
      params: { start: currentWeekStart() },
      replace: true,
      throw: true,
    });
  },
});

/** Sends a date in the middle of a week, or an invalid date, to the start of a week. */
function checkWeekStart(to: '/week/$start' | '/week/$start/edit') {
  return ({ params }: { params: { start: string } }) => {
    const start = normalizeWeekStart(params.start);
    if (start !== params.start) redirect({ to, params: { start }, replace: true, throw: true });
  };
}

const weekViewRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '/week/$start',
  staticData: { weekPanel: true },
  beforeLoad: checkWeekStart('/week/$start'),
  component: WeekPage,
});

const weekStreamRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '/week/stream',
  staticData: { weekPanel: true },
  component: WeekStreamPage,
});

const weekEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/week/$start/edit',
  beforeLoad: checkWeekStart('/week/$start/edit'),
  component: WeekEditPage,
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    mainRoute.addChildren([
      recipeListRoute,
      recipeRoute,
      loginRoute,
      profileRoute,
      weekRoute,
      weekViewRoute,
      weekStreamRoute,
    ]),
    newRecipeRoute,
    editRecipeRoute,
    cookingRoute,
    weekEditRoute,
    sharedRecipeRoute,
    sharedCookingRoute,
  ]),
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
  interface StaticDataRouteOption {
    /** The page shows the week panel beside it. */
    weekPanel?: boolean;
    /** The page doesn't need a login. All other pages do. */
    public?: boolean;
  }
}

declare module '@tanstack/history' {
  interface HistoryState {
    back?: BackTarget;
  }
}
