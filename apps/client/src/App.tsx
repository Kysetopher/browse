import React, { useEffect } from 'react';
import { Switch, Route } from 'wouter';
import { queryClient } from './lib/queryClient';
import { QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import ExplorerUnified from '@/pages/browse';
import NotFound from '@/pages/not-found';
import { useControlsSnapshot } from '@/hooks/use-controls-snapshot';

// Lazy-loaded pages -- Settings is only needed when navigating to /settings
const Settings = React.lazy(() => import('@/pages/settings'));

const Router = () => {
  return (
    <React.Suspense
      fallback={
        <div className="bg-surface text-foreground flex h-screen items-center justify-center text-sm">
          Loading...
        </div>
      }
    >
      <Switch>
        <Route path="/" component={ExplorerUnified} />
        <Route path="/explorer" component={ExplorerUnified} />
        <Route path="/settings">
          <Settings />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </React.Suspense>
  );
};

const App = () => {
  useControlsSnapshot();
  useEffect(() => {
    // Signal to the Rust backend that the frontend is ready to receive events.
    // The backend defers CLI-triggered events (folder-opened)
    // until this signal arrives, avoiding race conditions with sleep-based timing.
    import('@tauri-apps/api/event')
      .then(({ emit }) => emit('frontend-ready'))
      .catch(() => {
        // Not running in Tauri (e.g. web mode) -- ignore silently
      });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <Router />
      </ErrorBoundary>
    </QueryClientProvider>
  );
};

export default App;
