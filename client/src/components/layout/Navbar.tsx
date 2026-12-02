import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Sun,
  Moon,
  Globe,
  Menu,
  Volume2,
  VolumeX,
  BookOpen,
  ChevronRight,
  ChevronDown,
  Calendar,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useBranding } from '../../context/BrandingContext';
import { soundService } from '../../services/sound';
import { NotificationCenter } from '../notifications/NotificationCenter';
import { ClockWidget } from '../employee-portal/ClockWidget';
import { OnboardingTourModal } from '../onboarding/OnboardingTourModal';
import { UserProfileModal } from './UserProfileModal';
import { LanguageModal } from './LanguageModal';
import { MODULE_TOURS } from '../common/ModuleOnboardingModal';

export type TopbarTimeframe = 'all' | 'thisYear' | 'thisQuarter' | 'last30' | 'thisWeek' | 'today';

interface NavbarProps {
  currentRoute?: string;
  onOpenSearch: () => void;
  onToggleSidebar: () => void;
  isSidebarCollapsed?: boolean;
  onToggleDesktopSidebar?: () => void;
  onNavigate?: (route: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute = '/',
  onOpenSearch,
  onToggleSidebar,
  isSidebarCollapsed = false,
  onToggleDesktopSidebar,
  onNavigate,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { language, t } = useLanguage();
  const { user, updatePreferences } = useAuth();
  const { branding } = useBranding();
  const [isMuted, setIsMuted] = useState(() => soundService.isMuted());
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isRangeOpen, setIsRangeOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState<TopbarTimeframe>(() => {
    const saved = localStorage.getItem('dama_active_timeframe') as TopbarTimeframe | null;
    if (saved && ['all', 'thisYear', 'thisQuarter', 'last30', 'thisWeek', 'today'].includes(saved)) {
      return saved;
    }
    return 'thisYear';
  });
  const rangeRef = useRef<HTMLDivElement>(null);

  const currentModuleTitle =
    MODULE_TOURS[currentRoute]?.moduleTitle || t('dashboard', 'Panel Principal');

  useEffect(() => {
    const openProfile = () => setIsProfileModalOpen(true);
    window.addEventListener('dama:open-profile-modal', openProfile);
    return () => window.removeEventListener('dama:open-profile-modal', openProfile);
  }, []);

  useEffect(() => {
    if (!isRangeOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (rangeRef.current && !rangeRef.current.contains(e.target as Node)) {
        setIsRangeOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsRangeOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [isRangeOpen]);

  const handleToggleSound = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    soundService.setMuted(nextMuted);
    if (!nextMuted) {
      soundService.playPopSound();
    }
    updatePreferences({ soundEnabled: !nextMuted });
  };

  const handleOpenModuleGuide = () => {
    window.dispatchEvent(new CustomEvent('dama:open-module-tour'));
  };

  const rangeOptions: Array<{ id: TopbarTimeframe; label: string }> = [
    { id: 'thisYear', label: language === 'en' ? 'This year' : 'Este año' },
    { id: 'thisQuarter', label: language === 'en' ? 'This quarter' : 'Este trimestre' },
    { id: 'last30', label: language === 'en' ? 'Last 30 days' : 'Últimos 30 días' },
    { id: 'thisWeek', label: t('dashboard.thisWeek', 'Esta semana') },
    { id: 'today', label: t('dashboard.today', 'Hoy') },
    { id: 'all', label: language === 'en' ? 'All history' : 'Todo el histórico' },
  ];

  const activeRangeLabel =
    rangeOptions.find((r) => r.id === selectedRange)?.label || rangeOptions[0].label;

  const handleRangeSelect = (range: TopbarTimeframe) => {
    setSelectedRange(range);
    setIsRangeOpen(false);
    localStorage.setItem('dama_active_timeframe', range);
    window.dispatchEvent(new CustomEvent('dama:timeframe-change', { detail: { range } }));
    soundService.playPopSound();
  };

  return (
    <header
      data-testid="app-topbar"
      className="sticky top-0 z-30 flex items-center justify-between gap-2 h-16 px-2.5 sm:px-6 glass-card rounded-none border-x-0 border-t-0 text-[#0A1730] dark:text-[#F8FAFC] transition-colors"
    >
      {/* Left: Mobile Menu + Desktop Sidebar Toggle + Unboxed DAMA Logo (when collapsed/mobile) + Breadcrumb + Search */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="h-8 w-8 sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-xl md:hidden glass-soft text-[#334155] dark:text-[#CBD5E1] hover:text-[#0A1730] dark:hover:text-white transition-colors shrink-0 cursor-pointer"
          title={t('menu')}
          aria-label={t('menu')}
        >
          <Menu className="w-4 h-4" />
        </button>

        {onToggleDesktopSidebar && (
          <button
            type="button"
            onClick={() => {
              soundService.play('toggle');
              onToggleDesktopSidebar();
            }}
            className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-xl glass-soft text-[#334155] dark:text-[#CBD5E1] hover:text-[#0A1730] dark:hover:text-white transition-colors shrink-0 cursor-pointer"
            title={isSidebarCollapsed ? 'Desplegar menú lateral' : 'Plegar menú lateral'}
            aria-label={isSidebarCollapsed ? 'Desplegar menú lateral' : 'Plegar menú lateral'}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Always show DAMA unboxed logo on mobile or when sidebar is collapsed */}
        <button
          type="button"
          onClick={() => (onNavigate ? onNavigate('/') : undefined)}
          className={`${isSidebarCollapsed ? 'flex' : 'flex md:hidden'} items-center shrink-0 focus:outline-none cursor-pointer`}
          aria-label="DAMA CRM"
        >
          <img
            src="/assets/logos/dama-logo-color.png"
            alt="DAMA"
            className="h-5 sm:h-6 w-auto object-contain dark:hidden"
          />
          <img
            src="/assets/logos/dama-logo-white.png"
            alt="DAMA"
            className="h-5 sm:h-6 w-auto object-contain hidden dark:block"
          />
        </button>

        {/* Contextual Breadcrumb (Desktop) */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs select-none mr-1 min-w-0 max-w-[190px] xl:max-w-[260px]">
          <span className="hidden 2xl:inline font-medium text-[#64748B] dark:text-[#94A3B8] shrink-0">
            {branding.companyName}
          </span>
          <ChevronRight className="hidden 2xl:inline w-3.5 h-3.5 text-[#94A3B8] dark:text-[#64748B] shrink-0" />
          <span className="font-semibold text-[#0A1730] dark:text-[#F8FAFC] truncate">
            {currentModuleTitle}
          </span>
        </div>

        {/* Sleek Command Search Trigger */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="h-8 w-8 sm:h-9 sm:w-36 xl:w-48 flex items-center gap-2 px-2 sm:px-3 rounded-xl glass-soft text-[#475569] dark:text-[#CBD5E1] hover:text-[#0A1730] dark:hover:text-white text-xs font-medium transition-all cursor-pointer justify-center sm:justify-start shrink-0"
          title="Buscar módulos, clientes o comandos (⌘K)"
          aria-label="Buscar"
        >
          <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8] shrink-0" />
          <span className="hidden sm:inline truncate">Buscar...</span>
          <kbd className="ml-auto hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-white/75 dark:bg-white/10 text-[#334155] dark:text-[#CBD5E1] border border-[#0F2D6B]/15 dark:border-white/15">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Period Filter, Harvest ClockWidget, Module Guide, Utility Dock & User Profile */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* DB Date-Range Dropdown */}
        {currentRoute === '/' && (
          <div ref={rangeRef} className="relative">
            <button
              type="button"
              onClick={() => setIsRangeOpen((o) => !o)}
              aria-expanded={isRangeOpen}
              aria-haspopup="listbox"
              aria-label={activeRangeLabel}
              title={activeRangeLabel}
              className="h-8 sm:h-9 inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 rounded-xl glass-soft text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] hover:bg-white/90 dark:hover:bg-white/10 transition-all cursor-pointer shrink-0"
            >
              <Calendar className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA] shrink-0" />
              <span className="hidden xl:inline whitespace-nowrap">{activeRangeLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8] shrink-0" />
            </button>

            {isRangeOpen && (
              <div
                role="listbox"
                aria-label="Seleccionar rango temporal"
                className="absolute right-0 mt-2 w-48 rounded-2xl glass-modal p-1.5 z-50 space-y-0.5"
              >
                {rangeOptions.map((opt) => {
                  const isSelected = selectedRange === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleRangeSelect(opt.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'brand-solid-gradient text-white shadow-brand'
                          : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-white/70 dark:hover:bg-white/10 hover:text-[#0A1730] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 1-Click Harvest Timer Widget */}
        <ClockWidget compact />

        {/* Module Onboarding Guide Trigger */}
        <button
          type="button"
          onClick={handleOpenModuleGuide}
          data-testid="reopen-module-onboarding-btn"
          aria-label={`Abrir guía de inicio rápido de ${currentModuleTitle}`}
          title={`Ver guía de uso de ${currentModuleTitle}`}
          className="hidden sm:inline-flex h-9 items-center gap-1.5 px-2.5 sm:px-3 rounded-xl text-xs font-semibold glass-soft text-[#0A1730] dark:text-[#F8FAFC] hover:bg-white/90 dark:hover:bg-white/10 transition-all cursor-pointer shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA] shrink-0" />
          <span className="hidden 2xl:inline">Guía del Módulo</span>
        </button>

        {/* Unified Utility Dock (Sound, Language, Theme, Notifications) */}
        <div className="h-9 flex items-center gap-0.5 px-1 rounded-xl glass-soft shrink-0">
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={isMuted ? t('enableSound') : t('muteSound')}
            className="hidden lg:inline-flex w-7 h-7 items-center justify-center rounded-lg text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title={isMuted ? t('enableSound') : t('muteSound')}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundService.playPopSound();
              setIsLanguageModalOpen(true);
            }}
            aria-label={t('languageSelect')}
            title={t('languageSelect')}
            className="hidden sm:inline-flex h-7 px-1.5 items-center justify-center gap-1 rounded-lg text-[#334155] dark:text-[#CBD5E1] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#475569] dark:text-[#94A3B8]" />
            <span className="text-[10px] font-mono font-semibold uppercase">{language}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t('themeToggle')}
            data-testid="topbar-theme-toggle"
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title={theme === 'dark' ? t('lightMode') : t('darkMode')}
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#0F2D6B]" />
            )}
          </button>

          <NotificationCenter />
        </div>

        {/* User Pill & Profile Popup Trigger */}
        {user && (
          <button
            type="button"
            onClick={() => {
              soundService.playPopSound();
              setIsProfileModalOpen(true);
            }}
            className="h-9 flex items-center gap-2 pl-1.5 pr-2.5 rounded-xl glass-soft hover:bg-white/90 dark:hover:bg-white/10 transition-all text-left cursor-pointer shrink-0"
            title="Ver perfil de usuario, preferencias y sesión"
          >
            <div className="w-6 h-6 rounded-lg brand-solid-gradient text-white flex items-center justify-center font-bold text-[11px] shrink-0 overflow-hidden">
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="hidden lg:block text-left leading-none">
              <div className="text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] truncate max-w-[110px]">
                {user.name}
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] font-medium mt-0.5">
                {user.role}
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Centered Modals */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onNavigate={(route) => {
          if (onNavigate) {
            onNavigate(route);
          } else {
            window.location.href = route;
          }
        }}
      />

      <LanguageModal
        isOpen={isLanguageModalOpen}
        onClose={() => setIsLanguageModalOpen(false)}
      />

      <OnboardingTourModal
        isOpen={isTourOpen}
        forceOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />
    </header>
  );
};
