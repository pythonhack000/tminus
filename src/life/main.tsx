import '@fontsource-variable/golos-text';
import '@fontsource/pt-mono';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DESK, LifeApp } from './LifeApp';
import { currentTheme, startTelegram } from './telegram';
import './life.css';

const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 2 } } });

startTelegram(DESK[currentTheme()]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      <LifeApp />
    </QueryClientProvider>
  </StrictMode>,
);
