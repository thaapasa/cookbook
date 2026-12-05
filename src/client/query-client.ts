import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ApiError, meQuery, onLoginChange } from './api.ts';

/**
 * A request that fails with 401 while the user is logged in means that the session
 * has ended. The user is then marked as logged out, and the page sends them to the
 * login page.
 */
function onError(error: Error) {
  if (!(error instanceof ApiError) || error.status !== 401) return;
  if (queryClient.getQueryData(meQuery.queryKey)?.user) onLoginChange(queryClient, null);
}

export const queryClient: QueryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000 } },
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
});
