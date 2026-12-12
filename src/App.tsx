import { AppShell } from './components/AppShell';
import { CashierView } from './components/CashierView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IngredientsView } from './components/IngredientsView';
import { QuotesView } from './components/QuotesView';
import { RecipesView } from './components/RecipesView';
import { SettingsView } from './components/SettingsView';
import { SignInScreen } from './components/SignInScreen';
import { AppProvider, useApp } from './context/AppContext';

function AppContent() {
  const { user, authReady, dataLoading, activeTab } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FBF8F3] dark:bg-[#16100E] flex items-center justify-center p-6">
        <div className="space-y-3 text-center">
          <div className="font-display text-2xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            PrecificaDoce
          </div>
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            Verificando sua conta Google...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  return (
    <AppShell>
      {dataLoading ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-9 w-64 rounded-lg bg-[#EDE4D8] dark:bg-[#2A1F1B]" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-24 rounded-xl bg-[#EDE4D8] dark:bg-[#2A1F1B]"
              />
            ))}
          </div>
          <div className="h-64 rounded-xl bg-[#EDE4D8] dark:bg-[#2A1F1B]" />
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && <DashboardView />}
          {activeTab === 'cashier' && <CashierView />}
          {activeTab === 'recipes' && <RecipesView />}
          {activeTab === 'ingredients' && <IngredientsView />}
          {activeTab === 'quotes' && <QuotesView />}
          {activeTab === 'settings' && <SettingsView />}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
