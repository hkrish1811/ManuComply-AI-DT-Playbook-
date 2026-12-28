import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { DEMO_USERS } from '../data/seedData';
import type { UserAccount } from '../types';

const ROLE_CAPABILITIES: Record<UserAccount['role'], string[]> = {
  Inspector: [
    'Upload & extract inspection documents',
    'Run deterministic specification validation',
    'Submit drafts, use AI Assistant & export reports',
  ],
  Manager: [
    'All Inspector permissions included',
    'Approve or reject pending compliance batches',
    'Authorize Concession Override for failed lots',
  ],
  Admin: [
    'All Manager permissions included',
    'Publish new Product Specifications',
    'View Audit Logs & reset demo dataset',
  ],
};

export function LoginView({ onSelectUser }: { onSelectUser: (user: UserAccount) => void }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Left Industrial Brand Panel */}
      <aside className="flex flex-col justify-between bg-[#0B1120] px-8 py-10 text-white lg:w-[420px] lg:shrink-0 lg:px-10 lg:py-12">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-bold tracking-tight">ManuComply AI</span>
          </div>

          <h1 className="mt-10 text-balance text-3xl font-semibold leading-tight tracking-tight text-white">
            Deterministic quality compliance for modern manufacturing.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Automate inspection sheet extraction, run pure mathematical tolerance checks, explain
            deviations with Gemini AI, and enforce role-based approval guardrails before release.
          </p>

          <dl className="mt-10 space-y-4 border-t border-slate-800 pt-8 text-sm">
            <div>
              <dt className="font-semibold text-white">Deterministic Tolerance Engine</dt>
              <dd className="mt-0.5 text-slate-400">
                Pass/fail margins, 10% borderline warnings, and severity ratings run strictly in verified code.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">Transparent AI Advisory</dt>
              <dd className="mt-0.5 text-slate-400">
                Live Gemini root-cause summaries or clearly badged Demo Mode grounded in verified measurements.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">Audit-Ready Separation</dt>
              <dd className="mt-0.5 text-slate-400">
                Every report separates verified deterministic data from non-binding AI recommendations.
              </dd>
            </div>
          </dl>
        </div>

        <p className="mt-10 text-xs text-slate-400">
          Demo environment · Local browser persistence · No ISO/BIS/AS9102 certification claimed
        </p>
      </aside>

      {/* Right Demo Login Cards */}
      <main className="flex flex-1 items-center justify-center px-6 py-12 lg:px-14">
        <div className="w-full max-w-2xl">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Sign in to Workspace
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Choose a preconfigured role below to launch ManuComply AI. You can switch roles anytime from the top-right profile menu.
            </p>
          </div>

          <div className="grid gap-4">
            {DEMO_USERS.map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => onSelectUser(user)}
                className="group flex w-full flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-500 hover:bg-blue-50/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] font-mono text-sm font-semibold text-white">
                    {user.initials}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-base font-semibold text-slate-900">{user.title}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-sm font-medium text-slate-700">{user.name}</span>
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">{user.email}</p>
                    <ul className="mt-3 space-y-1 text-xs text-slate-600">
                      {ROLE_CAPABILITIES[user.role].map((cap) => (
                        <li key={cap} className="flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <span className="inline-flex min-w-[152px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-blue-600">
                  Enter as {user.role}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
