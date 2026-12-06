import { useState } from 'react';
import { Search, BookOpen, Menu, X } from 'lucide-react';
import { DOC_SECTIONS, DOC_SECTIONS_AR } from '../data/docsContent';
import { useLanguage } from '@/context/LanguageContext';
import { LiquidGlass } from '@/components/ui/liquid-glass';

interface DocsSidebarProps {
  activeSection: string;
  onSelectSection: (sectionId: string, subId?: string) => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
}

export function DocsSidebar({
  activeSection,
  onSelectSection,
  searchTerm,
  onSearchChange,
}: DocsSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isArabic, setLang } = useLanguage();
  const sections = isArabic ? DOC_SECTIONS_AR : DOC_SECTIONS;

  const filteredSections = sections.filter((sec) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    const matchesTitle = sec.title.toLowerCase().includes(term);
    const matchesSummary = sec.summary.toLowerCase().includes(term);
    const matchesSub = sec.subsections.some((sub) => sub.title.toLowerCase().includes(term));
    return matchesTitle || matchesSummary || matchesSub;
  });

  const handleSelect = (sectionId: string) => {
    onSelectSection(sectionId);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Top Toggle */}
      <div className="liquid-glass lg:hidden mb-6 p-3 rounded-2xl flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-slate-950 dark:text-white" />
          <span className="font-semibold text-sm text-slate-950 dark:text-white">
            {isArabic ? 'فهرس التوثيق' : 'Table des Matières'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 rounded-lg border border-slate-200/80 hover:bg-white/80 transition-colors cursor-pointer"
          aria-label={isArabic ? 'إظهار القائمة' : 'Afficher le menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Clean Flat Sticky Sidebar — Zero inner scrollbar/carousel */}
      <aside
        className={`${
          mobileOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-72 flex-shrink-0 lg:sticky lg:top-24 lg:self-start mb-8 lg:mb-0`}
      >
        <LiquidGlass variant="panel" radius={24} className="rounded-3xl p-4">
          {/* Bilingual Switcher (FR / العربية) */}
          <div className="grid grid-cols-2 gap-1.5 mb-3 p-1 rounded-2xl bg-slate-900/5 dark:bg-white/10">
            <button
              type="button"
              onClick={() => setLang('fr')}
              className={`py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                !isArabic
                  ? 'liquid-btn-primary'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10'
              }`}
            >
              Français
            </button>
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer font-arabic-display ${
                isArabic
                  ? 'liquid-btn-primary'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10'
              }`}
            >
              العربية
            </button>
          </div>

          {/* Search Box */}
          <div className="relative mb-3">
            <Search
              className={`w-4 h-4 text-slate-600 dark:text-slate-300 absolute top-1/2 -translate-y-1/2 ${
                isArabic ? 'right-3' : 'left-3'
              }`}
              aria-hidden="true"
            />
            <label htmlFor="docs-search" className="sr-only">
              {isArabic ? 'البحث في التوثيق' : 'Rechercher dans la documentation'}
            </label>
            <input
              id="docs-search"
              type="search"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={isArabic ? 'ابحث في التوثيق...' : 'Rechercher dans la doc...'}
              className={`liquid-input w-full py-2 text-xs sm:text-sm rounded-2xl ${
                isArabic ? 'pr-9 pl-7' : 'pl-9 pr-7'
              }`}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={isArabic ? 'مسح البحث' : 'Effacer la recherche'}
                className={`absolute top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-950 text-xs cursor-pointer ${
                  isArabic ? 'left-2.5' : 'right-2.5'
                }`}
              >
                ×
              </button>
            )}
          </div>

          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2 px-1">
            {isArabic ? `الفهرس (${sections.length} قسماً)` : `Sommaire (${sections.length} Sections)`}
          </div>

          <nav aria-label={isArabic ? 'فهرس التوثيق' : 'Sommaire de la documentation'} className="space-y-1">
            {filteredSections.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-600 dark:text-slate-300">
                {isArabic ? `لا توجد نتائج لـ "${searchTerm}"` : `Aucun résultat pour "${searchTerm}"`}
              </div>
            ) : (
              filteredSections.map((section) => {
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => handleSelect(section.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={`w-full px-3 py-1.5 rounded-xl text-xs font-medium transition-all block cursor-pointer leading-snug ${
                      isArabic ? 'text-right' : 'text-left'
                    } ${
                      isActive
                        ? 'liquid-btn-primary font-semibold'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10'
                    }`}
                  >
                    {section.title}
                  </button>
                );
              })
            )}
          </nav>

          <div className="mt-4 pt-3 border-t border-slate-900/10 dark:border-white/15 px-1">
            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {isArabic ? 'البنية النظيفة' : 'Clean Architecture'}
              </span>
              <span>Archify 3.3</span>
            </div>
          </div>
        </LiquidGlass>
      </aside>
    </>
  );
}
