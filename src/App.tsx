import { useSyncExternalStore } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SignIn } from './auth/SignIn';
import { useSession } from './auth/useSession';
import { Record } from './record/Record';
import { Shell } from './shell/Shell';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: true } } });

const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const PUBLIC_RECORD = '#/record';
// The shareable link is /tminus/record/; an offline app shell can answer that path instead of the static page.
const RECORD_PATH = /\/record\/?$/;

/** The track record is public; everything else needs the owner's session. */
export function App() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  if (hash.startsWith(PUBLIC_RECORD) || RECORD_PATH.test(window.location.pathname)) {
    return (
      <QueryClientProvider client={queryClient}>
        <Record />
      </QueryClientProvider>
    );
  }
  return <Private />;
}

function Private() {
  const { session, loading } = useSession();
  if (loading) return null;
  return (
    <QueryClientProvider client={queryClient}>
      {session ? <Shell /> : <SignIn />}
    </QueryClientProvider>
  );
}
