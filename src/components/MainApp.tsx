import { useState } from 'react';
import { SiReact, SiVite, SiTailwindcss, SiReactquery, SiShadcnui, SiExpress, SiSqlite, SiSwagger } from 'react-icons/si';
import { 
  Workflow, Briefcase, Layers, FolderTree, KeyRound, CheckCircle2, Zap, Lock, Activity, RefreshCw, ExternalLink 
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { UserList } from '@/features/users/components/UserList';
import { CreateUserForm } from '@/features/users/components/CreateUserForm';
import { LiquidGlass } from '@/components/ui/liquid-glass';

interface MainAppProps {
  initialTab?: 'architecture' | 'demo';
}

export function MainApp({ initialTab = 'architecture' }: MainAppProps) {
  const { user } = useAuth();
  const { isArabic } = useLanguage();
  const isAdmin = user?.role === 'admin';
  const [activeTab, setActiveTab] = useState<'architecture' | 'demo'>(initialTab);

  return (
    <div className="min-h-screen font-sans text-slate-900 flex flex-col">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[88px] md:pt-[96px] pb-24 md:pb-12 flex-grow w-full flex flex-col justify-center items-center">
        <div className="text-center py-6 w-full max-w-5xl my-auto flex flex-col items-center justify-center">
          <LiquidGlass
            variant="pill"
            radius={999}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-emerald-800 dark:text-emerald-200 text-xs font-semibold mb-4"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {isArabic
                ? '283 اختباراً ناجحاً · قالب SaaS معمّق بالبنية النظيفة'
                : '283 Vitest Tests Passing · Audit-Hardened Clean Architecture'}
            </span>
          </LiquidGlass>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight">
            {isArabic ? 'قالب البنية النظيفة (Clean Architecture)' : 'Clean Architecture Template'}
          </h1>
          <p className="text-slate-700 dark:text-slate-200 mt-3 max-w-2xl mx-auto text-base sm:text-lg">
            {isArabic
              ? 'قالب SaaS متكامل جاهز للإنتاج بمعمارية Ports & Adapters، عزل تام للمستأجرين، مصادقة 2FA وPasskeys وOAuth، وحماية SSRF للـ Webhooks مع أدوات CLI جاهزة.'
              : 'A production-ready SaaS boilerplate with Hexagonal Ports & Adapters, strict Multi-Tenancy isolation, 2FA/Passkeys/OAuth, SSRF-hardened Webhooks, and durable background jobs.'}
          </p>

          {/* Navigation Tabs */}
          <div className="mt-8 flex flex-wrap justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('architecture')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-sm transition-all cursor-pointer ${
                activeTab === 'architecture'
                  ? 'liquid-btn-primary'
                  : 'liquid-glass-pill text-slate-800 dark:text-slate-100'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>{isArabic ? 'المعمارية والمنافذ' : 'Architecture & Ports'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('demo')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-sm transition-all cursor-pointer ${
                activeTab === 'demo'
                  ? 'liquid-btn-primary'
                  : 'liquid-glass-pill text-slate-800 dark:text-slate-100'
              }`}
            >
              <Workflow className="w-4 h-4" />
              <span>{isArabic ? 'عرض حي (إدارة المستخدمين)' : 'Live Demo (Users Feature)'}</span>
            </button>
          </div>

          {/* TAB 1: Architecture Overview */}
          {activeTab === 'architecture' && (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 text-left w-full mx-auto">
              <LiquidGlass variant="card" radius={24} className="p-6 rounded-3xl">
                <h3 className="font-bold text-slate-950 dark:text-white mb-4 flex items-center gap-2">
                  <SiReact className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  Frontend Layer
                </h3>
                <ul className="text-sm text-slate-700 dark:text-slate-200 space-y-3">
                  <li className="flex items-center gap-3">
                    <SiReact className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span>React 19 + Vite + React Router</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <SiTailwindcss className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span>Tailwind CSS 4 + Vaso Liquid Glass</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <SiReactquery className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span>TanStack React Query</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <RefreshCw className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                    <span className="font-semibold text-slate-950 dark:text-white">Axios 401 Auto-Refresh Interceptor</span>
                  </li>
                </ul>
              </LiquidGlass>

              <LiquidGlass variant="card" radius={24} className="p-6 rounded-3xl">
                <h3 className="font-bold text-slate-950 dark:text-white mb-4 flex items-center gap-2">
                  <SiExpress className="w-5 h-5 text-slate-950 dark:text-white" />
                  Backend Layer
                </h3>
                <ul className="text-sm text-slate-700 dark:text-slate-200 space-y-3">
                  <li className="flex items-center gap-3">
                    <SiExpress className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span>Express 4 Composition Root</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <SiSqlite className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span>SQLite (WAL) + Postgres Ready</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <SiSwagger className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                    <a
                      href="/api/docs"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-blue-700 dark:text-sky-300 font-semibold underline decoration-blue-700/40 underline-offset-4 hover:decoration-blue-700 transition-colors"
                    >
                      <span>Swagger API Docs</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <Activity className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
                    <span>Bounded Route Metrics & Error Hook</span>
                  </li>
                </ul>
              </LiquidGlass>

              <LiquidGlass variant="card" radius={24} className="p-6 rounded-3xl">
                <h3 className="font-bold text-slate-950 dark:text-white mb-4 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  Domain & Ports
                </h3>
                <ul className="text-sm text-slate-700 dark:text-slate-200 space-y-3">
                  <li className="flex items-center gap-3">
                    <Workflow className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span>Hexagonal Ports & Adapters</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Lock className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span className="font-semibold text-slate-950 dark:text-white">IPasswordHasher Port (Bcrypt)</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Zap className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span className="font-semibold text-slate-950 dark:text-white">ITokenService Port (JWT/Crypto)</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Briefcase className="w-5 h-5 text-slate-800 dark:text-slate-200" />
                    <span>Repository Pattern & DI</span>
                  </li>
                </ul>
              </LiquidGlass>
            </div>
          )}

          {/* TAB 2: Live Demo (Users Feature) */}
          {activeTab === 'demo' && (
            <div className="mt-10 max-w-3xl mx-auto text-left animate-in fade-in duration-300 h-full">
              <div className="liquid-glass mb-6 p-4 rounded-2xl">
                <h3 className="text-lg font-semibold text-black">Users Feature Demo</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Traces the complete hexagonal lifecycle: Component → React Query → Axios (with auto-refresh) → Controller → Service → Ports → SQLite Adapter.
                </p>
              </div>

              {isAdmin ? (
                <>
                  <CreateUserForm />
                  <UserList />
                </>
              ) : (
                <div className="liquid-glass text-gray-500 text-center py-12 rounded-2xl">
                  <p className="font-medium text-gray-700">The users directory is visible to admins only.</p>
                  <p className="text-sm mt-1">You are currently signed in as a regular user.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
