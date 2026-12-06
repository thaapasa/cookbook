import { useQuery } from '@tanstack/react-query';
import { useMatches, useRouter } from '@tanstack/react-router';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { meQuery } from '../api.ts';

/**
 * Shows the pages to logged-in users and sends others to the login page. The routes
 * marked with `staticData.public` are open to everyone. The guard also sends the user
 * to the login page after a logout or when the session ends.
 */
export function LoginGuard({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const isPublic = useMatches({ select: (matches) => matches.some((m) => m.staticData.public) });
  const me = useQuery(meQuery);
  const user = me.data?.user;
  const mustLogin = !isPublic && me.isSuccess && !user;

  // The guard stays mounted while the login page loads, and the location changes to the
  // login page before that. A redirect read from the location then would point at the
  // login page, so the guard navigates in an effect, and only from another page.
  useEffect(() => {
    const { pathname, href: redirect } = router.state.location;
    if (!mustLogin || pathname === '/login') return;
    void router.navigate({ to: '/login', search: { redirect }, replace: true });
  }, [mustLogin, router]);

  // A failed refetch keeps the old data. The page stays, so that an open form isn't lost.
  if (isPublic || user) return children;
  if (me.isError) return <PageMessage>{t('common.loadError')}</PageMessage>;
  return <PageMessage>{t('common.loading')}</PageMessage>;
}

export function PageMessage({ children }: { children: string }) {
  return <p className="mx-auto max-w-290 px-4 py-8 text-muted sm:px-6">{children}</p>;
}
