import React, { useState } from 'react';
import { Globe, Lock, Maximize2, Minimize2, Moon, ShieldCheck, Store, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { ApplicationSettings, PermissionKey, User } from '../types/omnipos';

interface AuthResponse {
  user: User;
  token: string;
  permissions: PermissionKey[];
  settings: ApplicationSettings;
}

export const AuthScreen: React.FC = () => {
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    isFullscreen,
    toggleFullscreen,
    t,
    needsSetup,
    setSessionData,
    notify,
  } = useApp();
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [storeName, setStoreName] = useState('OmniPOS Market');
  const [password, setPassword] = useState('');
  const [seedCatalog, setSeedCatalog] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (needsSetup) {
        const res = await apiRequest<AuthResponse>('/setup/bootstrap', {
          method: 'POST',
          body: JSON.stringify({
            username,
            full_name: fullName,
            password,
            store_name: storeName,
            default_language: lang,
            seed_catalog: seedCatalog,
          }),
        });
        setSessionData(res);
      } else {
        const res = await apiRequest<AuthResponse>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });
        setSessionData(res);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="bg-slate-900 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-600 flex items-center justify-center">
              <Store className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight">{t.appName}</div>
              <div className="text-xs text-slate-400">{t.tagline}</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? t.exitFullscreen : t.enterFullscreen}
              className="inline-flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-700"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              className="inline-flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'fr' : 'ar')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang === 'ar' ? t.french : t.arabic}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {needsSetup ? t.setupTitle : t.welcomeBack}
            </h2>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              {needsSetup ? t.setupSubtitle : t.welcomeSub}
            </p>
          </div>

          {needsSetup && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.storeName}
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fullName}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ahmed Benali"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.username}
            </label>
            <input
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.password}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {needsSetup && (
            <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={seedCatalog}
                onChange={(e) => setSeedCatalog(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>{t.seedCatalogLabel}</span>
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {needsSetup ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            <span>{submitting ? t.loading : needsSetup ? t.createAdminBtn : t.signInBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
