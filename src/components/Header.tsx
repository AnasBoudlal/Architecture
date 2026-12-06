import { useState, useEffect } from 'react';
import {
  House,
  BookOpen,
  Building2,
  KeyRound,
  CreditCard,
  Settings,
  ShieldCheck,
  LogOut,
  Search,
  MoreHorizontal,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router';
import { useTheme } from 'next-themes';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { LiquidGlass } from '@/components/ui/liquid-glass';

// Self-navigating via the router.
// Floating desktop glass pill + mobile bottom tab pill styled in the project's
// clean monochrome / SaaS charte graphique (black, dark neutrals, clean borders).
export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const { isArabic, toggleLang } = useLanguage();
  const isDark = resolvedTheme === 'dark';

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleSearchClick = () => {
    if (location.pathname === '/docs') {
      const input = document.getElementById('docs-search') as HTMLInputElement | null;
      if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
      }
      return;
    }
    navigate('/docs');
    setTimeout(() => {
      const input = document.getElementById('docs-search') as HTMLInputElement | null;
      input?.focus();
    }, 250);
  };

  const goHome = () => navigate('/');
  const goToDocs = () => navigate('/docs');
  const goToWorkspaces = () => navigate('/workspaces');
  const goToApiKeys = () => navigate('/api-keys');
  const goToAuditLogs = () => navigate('/admin/audit-logs');
  const goToBilling = () => navigate('/billing');
  const goToProfile = () => navigate('/profile');

  // Desktop navigation items (bilingual EN/FR + Arabic)
  const navLinks = [
    { label: isArabic ? 'التوثيق' : 'Documentation', path: '/docs', icon: BookOpen, onClick: goToDocs },
    { label: isArabic ? 'مساحات العمل' : 'Workspaces', path: '/workspaces', icon: Building2, onClick: goToWorkspaces },
    { label: isArabic ? 'مفاتيح API' : 'API Keys', path: '/api-keys', icon: KeyRound, onClick: goToApiKeys },
    ...(user?.role === 'admin'
      ? [{ label: isArabic ? 'سجل التدقيق' : 'Audit Logs', path: '/admin/audit-logs', icon: ShieldCheck, onClick: goToAuditLogs }]
      : []),
    { label: isArabic ? 'الفوترة' : 'Billing', path: '/billing', icon: CreditCard, onClick: goToBilling },
    { label: isArabic ? 'الإعدادات' : 'Settings', path: '/profile', icon: Settings, onClick: goToProfile },
  ];

  // Mobile bottom pill items (5-6 items to avoid overflow)
  const isMoreActive = location.pathname === '/profile' || location.pathname === '/admin/audit-logs';
  const mobileItems = [
    { label: isArabic ? 'الرئيسية' : 'Home', path: '/', icon: House, onClick: goHome },
    { label: isArabic ? 'التوثيق' : 'Docs', path: '/docs', icon: BookOpen, onClick: goToDocs },
    { label: isArabic ? 'المساحات' : 'Workspaces', path: '/workspaces', icon: Building2, onClick: goToWorkspaces },
    { label: isArabic ? 'المفاتيح' : 'API Keys', path: '/api-keys', icon: KeyRound, onClick: goToApiKeys },
    { label: isArabic ? 'الفوترة' : 'Billing', path: '/billing', icon: CreditCard, onClick: goToBilling },
    {
      label: isArabic ? 'المزيد' : 'More',
      path: null,
      icon: MoreHorizontal,
      onClick: () => setMobileMenuOpen((prev) => !prev),
    },
  ];

  return (
    <>
      {/* ========================================================================= */}
      {/* DESKTOP FLOATING NAVBAR (VASO LIQUID GLASS — ALWAYS ACCESSIBLE)           */}
      {/* ========================================================================= */}
      <header className="fixed top-0 left-0 right-0 z-50 hidden md:block pointer-events-none">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4">
          <LiquidGlass
            variant="bar"
            radius={22}
            depth={1.6}
            blur={2.8}
            dispersion={1.0}
            className="pointer-events-auto rounded-[22px]"
          >
            <nav
              aria-label="Main navigation"
              className="flex items-center justify-between gap-2 h-14 px-3 lg:px-4"
            >
            {/* Left: Brand Logo */}
            <button
              onClick={goHome}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer group shrink-0 whitespace-nowrap"
            >
              <img
                src="/logo.png"
                alt="Clean Architecture Logo"
                className="w-7 h-7 rounded-lg object-contain shadow-xs transition-transform group-hover:scale-105"
              />
              <span className="font-bold text-slate-950 dark:text-white text-xs lg:text-sm tracking-tight whitespace-nowrap">
                Clean Architecture
              </span>
            </button>

            {/* Center: Flex-centered Navigation Links (Zero overlap even for Admin with 6 tabs) */}
            <div className="flex-1 min-w-0 flex items-center justify-center gap-0.5 overflow-x-auto no-scrollbar">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    onClick={item.onClick}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group flex items-center px-2 xl:px-2.5 py-1.5 text-xs font-medium rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'liquid-glass-pill text-slate-950 dark:text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/10'
                    }`}
                  >
                    <span
                      className={`hidden 2xl:inline-flex items-center justify-center overflow-hidden transition-all duration-200 shrink-0 ${
                        isActive
                          ? 'w-4 opacity-100 mr-1.5'
                          : 'w-0 opacity-0 group-hover:w-4 group-hover:opacity-100 group-hover:mr-1.5'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                    </span>
                    <span className="whitespace-nowrap leading-none">{item.label}</span>
                  </button>
                );
              })}

              {/* Divider */}
              <div className="w-px h-4 mx-1 bg-slate-900/15 dark:bg-white/20 shrink-0" />

              {/* Quick Search Button */}
              <button
                onClick={handleSearchClick}
                aria-label="Search documentation"
                title="Search documentation"
                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              {/* Bilingual Arabic / FR Switcher */}
              <button
                onClick={toggleLang}
                aria-label={isArabic ? 'Switch language to French' : 'التبديل إلى اللغة العربية'}
                title={isArabic ? 'Français (LTR)' : 'العربية (RTL)'}
                className="liquid-glass-pill h-8 px-2.5 flex items-center justify-center rounded-xl text-[11px] font-bold text-slate-900 dark:text-white cursor-pointer shrink-0 whitespace-nowrap"
              >
                {isArabic ? 'FR' : 'عربي'}
              </button>

              {/* Light / Dark Theme Toggle */}
              <button
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDark ? 'Light mode' : 'Dark mode'}
                className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer shrink-0"
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Right: Liquid Glass Logout CTA */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={logout}
                className="liquid-btn-primary flex items-center gap-1.5 h-9 px-3.5 lg:px-4 text-xs lg:text-[13px] font-medium rounded-xl cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">{isArabic ? 'خروج' : 'Logout'}</span>
              </button>
            </div>
          </nav>
          </LiquidGlass>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* MOBILE TOP MINI-HEADER (PROJECT CHARTE GRAPHIQUE)                         */}
      {/* ========================================================================= */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white/90 backdrop-blur-[32px] saturate-[200%] border-b border-gray-200/80 shadow-xs">
        <div className="flex items-center justify-between py-3 px-4">
          <button
            onClick={goHome}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <img
              src="/logo.png"
              alt="Clean Architecture Logo"
              className="w-6 h-6 rounded-md object-contain shadow-xs"
            />
            <span className="font-bold text-black text-sm tracking-tight whitespace-nowrap">
              Clean Architecture
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {user?.role === 'admin' && (
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-black text-white rounded-full whitespace-nowrap">
                Admin
              </span>
            )}
            <button
              onClick={logout}
              aria-label="Logout"
              title="Logout"
              className="p-1.5 text-gray-600 hover:text-black rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MOBILE BOTTOM FIXED PILL (PROJECT CHARTE GRAPHIQUE)                       */}
      {/* ========================================================================= */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed left-0 right-0 bottom-0 z-50 px-2 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
      >
        {/* Mobile "More" Drawer / Popover if opened */}
        {mobileMenuOpen && (
          <>
            <div
              className="fixed inset-0 bg-black/20 backdrop-blur-xs z-10"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-20 mb-2 p-3 rounded-2xl border border-gray-200 backdrop-blur-[32px] saturate-[200%] shadow-[0_8px_32px_rgba(0,0,0,0.12)] bg-white/95 animate-in fade-in slide-in-from-bottom-3 duration-200">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                  Menu & Compte
                </span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    goToProfile();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                    location.pathname === '/profile'
                      ? 'bg-black text-white font-semibold'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Settings & Profile</span>
                </button>

                {user?.role === 'admin' && (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      goToAuditLogs();
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                      location.pathname === '/admin/audit-logs'
                        ? 'bg-black text-white font-semibold'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">Audit Logs (Admin)</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer font-medium whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Logout</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* The Bottom Pill Bar (Vaso Liquid Glass) */}
        <LiquidGlass
          variant="bar"
          radius={999}
          depth={1.8}
          blur={2.6}
          dispersion={1.2}
          className="flex w-full py-1 px-1.5 rounded-full"
        >
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.path ? location.pathname === item.path : isMoreActive;
            return (
              <button
                key={item.label}
                onClick={item.onClick}
                aria-current={isActive ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-w-0 active:scale-90 transition-all cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-black font-bold' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <Icon className={`w-[20px] h-[20px] shrink-0 ${isActive ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[9.5px] tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
                {isActive && (
                  <span className="w-1 h-1 rounded-full bg-black -mt-0.5" />
                )}
              </button>
            );
          })}
        </LiquidGlass>
      </nav>
    </>
  );
}
