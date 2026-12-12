import { type ReactNode } from 'react';
import {
  BookOpen,
  FileText,
  Home,
  LogOut,
  Package,
  Settings,
  Wallet,
} from 'lucide-react';
import { useApp, type AppTab } from '../context/AppContext';

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Início', shortLabel: 'Início', icon: Home },
  { id: 'cashier', label: 'Caixa', shortLabel: 'Caixa', icon: Wallet },
  { id: 'recipes', label: 'Produtos e Receitas', shortLabel: 'Receitas', icon: BookOpen },
  { id: 'ingredients', label: 'Insumos', shortLabel: 'Insumos', icon: Package },
  { id: 'quotes', label: 'Orçamentos', shortLabel: 'Orçamentos', icon: FileText },
  { id: 'settings', label: 'Configurações', shortLabel: 'Ajustes', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const {
    user,
    settings,
    activeTab,
    setActiveTab,
    setSelectedRecipeId,
    setSelectedQuoteId,
    signOutUser,
    toastMessage,
  } = useApp();

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    if (tab !== 'recipes') setSelectedRecipeId(null);
    if (tab !== 'quotes') setSelectedQuoteId(null);
  };

  return (
    <div className="min-h-screen bg-[#FBF8F3] dark:bg-[#16100E] text-[#2C1B14] dark:text-[#F7F1EB] flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#F5EFE6] dark:bg-[#1E1613] border-r border-[#E7DDD0] dark:border-[#3A2C26]">
        <div className="px-6 py-6 border-b border-[#E7DDD0] dark:border-[#3A2C26]">
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B91C4A] rounded"
          >
            <span className="block font-display text-xl font-bold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
              PrecificaDoce
            </span>
            <span className="block text-xs text-[#6E5A50] dark:text-[#B9A69C] truncate max-w-[200px] mt-0.5">
              {settings.businessName}
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B91C4A] ${
                  isActive
                    ? 'bg-[#B91C4A] text-white'
                    : 'text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#EDE4D8] dark:hover:bg-[#2A1F1B] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E7DDD0] dark:border-[#3A2C26] space-y-3">
          {user && (
            <div className="flex items-center gap-3 px-1">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Usuário'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#E7DDD0] dark:border-[#3A2C26] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#B91C4A]/15 text-[#B91C4A] dark:text-[#E14B75] flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                  {user.displayName || 'Confeiteiro(a)'}
                </p>
                <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C] truncate">
                  {user.email}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#EDE4D8] dark:hover:bg-[#2A1F1B] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sair da conta Google</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header (compacto) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3 bg-[#FBF8F3]/95 dark:bg-[#16100E]/95 backdrop-blur border-b border-[#E7DDD0] dark:border-[#3A2C26]">
        <button
          type="button"
          onClick={() => handleSelectTab('dashboard')}
          className="font-display text-lg font-bold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB] whitespace-nowrap shrink-0"
        >
          PrecificaDoce
        </button>
        <span className="text-xs text-[#6E5A50] dark:text-[#B9A69C] truncate">
          {settings.businessName}
        </span>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FBF8F3]/95 dark:bg-[#1E1613]/95 backdrop-blur border-t border-[#E7DDD0] dark:border-[#3A2C26] grid grid-cols-6"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 min-h-[56px] text-[11px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#B91C4A] dark:text-[#E14B75]'
                  : 'text-[#6E5A50] dark:text-[#B9A69C]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-[68px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-2.5 rounded-lg bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14] text-sm font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
