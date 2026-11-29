import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SignIn } from './auth/SignIn';
import { useSession } from './auth/useSession';
import { Shell } from './shell/Shell';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: true } } });

export function App() {
  const { session, loading } = useSession();
  if (loading) return null;
  return (
    <QueryClientProvider client={queryClient}>
      {session ? <Shell /> : <SignIn />}
    </QueryClientProvider>
  );
}
