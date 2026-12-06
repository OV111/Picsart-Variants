import type * as React from 'react';
import { AppShell } from '@/components/layout';
import { ComposerProvider } from '@/hooks/useComposer';
import { CreditsProvider } from '@/hooks/useCredits';
import useRoute, { type Route } from '@/hooks/useRoute';
import { CreatePage } from '@/pages/create';
import { ExplorePage } from '@/pages/explore';
import { GenerationsPage } from '@/pages/generations';
import { LibraryPage } from '@/pages/library';

const pages: Record<Route, () => React.JSX.Element> = {
  create: CreatePage,
  explore: ExplorePage,
  library: LibraryPage,
  generations: GenerationsPage,
};

const App = () => {
  const route = useRoute();
  const Page = pages[route];

  return (
    <CreditsProvider>
      <ComposerProvider>
        <AppShell>
          <Page />
        </AppShell>
      </ComposerProvider>
    </CreditsProvider>
  );
};

export default App;
