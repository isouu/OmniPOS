import React from 'react';
import { Building2, CheckCircle2, Code2, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

const TEAM_MEMBERS = [
  { name: 'Aimen Bendjellab', initials: 'AB' },
  { name: 'Lamoudi Isra', initials: 'LI' },
];

export const AboutPage: React.FC = () => {
  const { t } = useApp();

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Hero / Company Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <Building2 className="h-4 w-4" />
              <span>{t.about.companyLabel}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {t.about.companyName}
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              {t.about.companyDesc}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-end">
            <div className="text-base font-bold text-slate-900">{t.appName}</div>
            <div className="text-xs text-slate-500 mt-0.5">{t.tagline}</div>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-slate-100 text-xs text-slate-500 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{t.about.subtitle}</span>
        </div>
      </div>

      {/* Execution Team */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 mb-4">
          <Code2 className="h-4 w-4 text-emerald-600" />
          <h3 className="text-sm font-semibold text-slate-900">{t.about.teamTitle}</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {TEAM_MEMBERS.map((member) => (
            <div
              key={member.name}
              className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="h-12 w-12 rounded-xl bg-slate-900 text-white font-bold text-sm flex items-center justify-center shrink-0">
                {member.initials}
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-slate-900 truncate">
                  {member.name}
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t.about.memberRole}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* System Capabilities */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">{t.about.featuresTitle}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {t.about.features.map((feat) => (
            <div
              key={feat}
              className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{feat}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            © {new Date().getFullYear()} {t.about.companyName} · {t.appName}
          </span>
          <span>{t.about.rights}</span>
        </div>
      </div>
    </div>
  );
};
