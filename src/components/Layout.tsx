import React from 'react';
import {
  BarChart3,
  Boxes,
  Calculator,
  ClipboardList,
  Download,
  FileText,
  Globe,
  Info,
  LayoutDashboard,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Package,
  Receipt,
  RotateCcw,
  Settings,
  ShoppingCart,
  Sun,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { PermissionKey } from '../types/omnipos';
import { formatDZD } from '../utils/format';

export type NavPage =
  | 'dashboard'
  | 'pos'
  | 'invoices'
  | 'products'
  | 'inventory'
  | 'returns'
  | 'suppliers'
  | 'purchases'
  | 'expenses'
  | 'cashRegister'
  | 'reports'
  | 'users'
  | 'settings'
  | 'about';

interface LayoutProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ currentPage, onNavigate, children }) => {
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    isFullscreen,
    toggleFullscreen,
    t,
    user,
    hasPerm,
    logout,
    activeCashSession,
    settings,
  } = useApp();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const navItems: Array<{
    key: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    perm?: PermissionKey;
  }> = [
    { key: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard, perm: 'dashboard.view' },
    { key: 'pos', label: t.nav.pos, icon: ShoppingCart, perm: 'pos.sell' },
    { key: 'invoices', label: t.nav.invoices, icon: Receipt, perm: 'invoices.view' },
    { key: 'products', label: t.nav.products, icon: Package, perm: 'products.view' },
    { key: 'inventory', label: t.nav.inventory, icon: Boxes, perm: 'inventory.view' },
    { key: 'returns', label: t.nav.returns, icon: RotateCcw, perm: 'returns.view' },
    { key: 'suppliers', label: t.nav.suppliers, icon: Truck, perm: 'suppliers.view' },
    { key: 'purchases', label: t.nav.purchases, icon: ClipboardList, perm: 'purchases.view' },
    { key: 'expenses', label: t.nav.expenses, icon: Wallet, perm: 'expenses.view' },
    { key: 'cashRegister', label: t.nav.cashRegister, icon: Calculator, perm: 'cash.manage' },
    { key: 'reports', label: t.nav.reports, icon: BarChart3, perm: 'reports.view' },
    { key: 'users', label: t.nav.users, icon: Users, perm: 'users.manage' },
    { key: 'settings', label: t.nav.settings, icon: Settings, perm: 'settings.manage' },
    { key: 'about', label: t.nav.about, icon: Info },
  ];

  const visibleNav = navItems.filter((item) => !item.perm || hasPerm(item.perm));
  const currentTitle = navItems.find((i) => i.key === currentPage)?.label || t.appName;
  const currency = settings?.currency || 'DZD';

  return (
    <div className="h-screen overflow-hidden flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (240px) - scrollable side menu */}
      <aside className="no-print w-60 shrink-0 h-full bg-slate-900 text-slate-100 flex flex-col border-e border-slate-800">
        <div className="px-5 py-4 border-b border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
              {settings?.store_name || t.appName}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400 truncate">{t.tagline}</p>
        </div>

        <nav className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.key)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Cash Drawer Quick Status */}
        <div className="p-3 border-t border-slate-800 space-y-2.5">
          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={install}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-medium text-emerald-400 hover:bg-slate-700 transition-colors"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.installDesktop}</span>
            </button>
          )}

          <div className="rounded-lg bg-slate-800/70 px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>{t.dash.cashStatus}</span>
              <span className={activeCashSession ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                {activeCashSession ? t.dash.sessionOpen : t.dash.sessionClosed}
              </span>
            </div>
            {activeCashSession && (
              <div className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
                {formatDZD(activeCashSession.expected_cash_cents, lang, currency)}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="no-print h-14 shrink-0 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-base font-semibold text-slate-900 truncate">{currentTitle}</h1>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-slate-600 shrink-0">
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? t.exitFullscreen : t.enterFullscreen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span className="hidden md:inline">
                {isFullscreen ? t.exitFullscreen : t.enterFullscreen}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span className="hidden md:inline">
                {theme === 'dark' ? t.lightMode : t.darkMode}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'fr' : 'ar')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span>{lang === 'ar' ? t.french : t.arabic}</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              <span className="font-medium text-slate-900">{user?.full_name}</span>
              <span aria-hidden="true">·</span>
              <span>{user ? t.roles[user.role] : ''}</span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-600 bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 hover:border-red-700 transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.logout}</span>
            </button>
          </div>
        </header>

        <main
          className={
            currentPage === 'pos'
              ? 'flex-1 overflow-hidden p-3 sm:p-4'
              : 'flex-1 overflow-y-auto p-6'
          }
        >
          <div
            className={
              currentPage === 'pos' ? 'h-full mx-auto max-w-[1600px]' : 'mx-auto max-w-[1360px]'
            }
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
