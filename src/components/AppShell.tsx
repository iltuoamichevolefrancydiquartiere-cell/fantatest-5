import { useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  LayoutDashboard,
  Shield,
  Users,
  Shirt,
  ArrowLeftRight,
  Calendar,
  SlidersHorizontal,
  HeartPulse,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  X,
  Plus,
  Globe,
  BarChart3,
  Newspaper,
  BellRing,
} from 'lucide-react';
import { AppView, GENERATED_IMAGES, isCustomLeague, League } from '../types/futsal';
import { TeamCrest } from './ui/TeamCrest';
import { PWAInstallButton } from './ui/PWAInstallButton';
import { useBrowserNotificationPermission } from '../hooks/useNotifications';

interface AppShellProps {
  user: FirebaseUser;
  leagues: League[];
  activeLeague: League | null;
  activeView: AppView;
  injuredCount?: number;
  onSelectView: (view: AppView) => void;
  onSelectLeague: (leagueId: string) => void;
  onSignOut: () => void;
  onOpenNewLeague: () => void;
  onOpenWebsite?: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard; customOnly?: boolean }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'leagues', label: 'Leghe', icon: Shield },
  { id: 'teams', label: 'Squadre', icon: Shirt },
  { id: 'infirmary', label: 'Infermeria', icon: HeartPulse },
  { id: 'players', label: 'Calciatori', icon: Users },
  { id: 'market', label: 'Mercato', icon: ArrowLeftRight },
  { id: 'championship', label: 'Campionato', icon: Calendar },
  { id: 'stats', label: 'Statistiche', icon: BarChart3 },
  { id: 'pressroom', label: 'Sala stampa', icon: Newspaper, customOnly: true },
  { id: 'scoring', label: 'Punteggi', icon: SlidersHorizontal },
];

const MOBILE_BOTTOM_NAV: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'teams', label: 'Squadre', icon: Shirt },
  { id: 'infirmary', label: 'Infermeria', icon: HeartPulse },
  { id: 'market', label: 'Mercato', icon: ArrowLeftRight },
  { id: 'championship', label: 'Calendario', icon: Calendar },
];

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  leagues: 'Gestione Leghe',
  teams: 'Squadre e Formazioni',
  infirmary: 'Infermeria',
  players: 'Calciatori Futsal',
  market: 'Mercato Crediti',
  championship: 'Campionato e Risultati',
  stats: 'Statistiche',
  pressroom: 'Sala stampa',
  scoring: 'Regolamento e Punteggi',
};

export function AppShell({
  user,
  leagues,
  activeLeague,
  activeView,
  injuredCount = 0,
  onSelectView,
  onSelectLeague,
  onSignOut,
  onOpenNewLeague,
  onOpenWebsite,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clickedIcon, setClickedIcon] = useState<{ id: string; seq: number }>({ id: '', seq: 0 });
  const customMode = isCustomLeague(activeLeague);
  const { supported: pushSupported, permission: pushPermission, requestPermission } =
    useBrowserNotificationPermission();

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.customOnly || customMode);

  const triggerIconClick = (id: string) => {
    setClickedIcon((prev) => ({ id, seq: prev.seq + 1 }));
  };

  const handleNav = (view: AppView) => {
    triggerIconClick(view);
    onSelectView(view);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="relative flex flex-col h-full sidebar-aurora border-r border-[#124FB5]/45 text-white overflow-hidden">
      {/* Soft moving vertical sheen across sidebar */}
      <div
        className="pointer-events-none absolute inset-x-0 h-44 bg-gradient-to-b from-transparent via-sky-300/20 to-transparent anim-sidebar-sheen"
        aria-hidden="true"
      />
      {/* Brand */}
      <div className="relative z-10 px-4 h-16 flex items-center justify-between border-b border-white/15 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer min-w-0"
        >
          <img
            src={GENERATED_IMAGES.emblem}
            alt="LEGHE FANTAFUTSAL™"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover bg-[#0B2A5B] border border-sky-300/45 shadow-xs shrink-0"
          />
          <span className="font-display font-extrabold text-[15px] tracking-tight text-white whitespace-nowrap leading-none">
            LEGHE <span className="text-sky-300">FANTAFUTSAL™</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Chiudi menu"
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-sky-200 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* League Switcher */}
      <div className="px-4 py-4 border-b border-white/15 shrink-0">
        <label htmlFor="league-switcher" className="block text-[11px] font-medium text-sky-200/90 mb-2 px-0.5">
          Lega attiva
        </label>
        {leagues.length > 0 ? (
          <div className="flex items-center gap-2">
            <select
              id="league-switcher"
              value={activeLeague?.id ?? ''}
              onChange={(e) => onSelectLeague(e.target.value)}
              className="flex-1 min-w-0 bg-white/12 border border-sky-300/35 rounded-lg px-3 py-2 text-sm font-medium text-white focus:outline-none focus:border-sky-300 cursor-pointer"
            >
              {leagues.map((l) => (
                <option key={l.id} value={l.id} className="text-[#0B2A5B] bg-white">
                  {l.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onOpenNewLeague}
              title="Crea nuova lega"
              aria-label="Crea nuova lega"
              className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg bg-sky-500 hover:bg-sky-400 text-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenNewLeague}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crea prima lega
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="relative z-10 flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu principale">
        {visibleNavItems.map((item, idx) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const showBadge = item.id === 'infirmary' && injuredCount > 0;
          const isClicked = clickedIcon.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              style={{ animationDelay: `${idx * 35}ms` }}
              className={`group w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer whitespace-nowrap icon-hover-bounce hover:translate-x-1 active:scale-[0.98] anim-slide-up ${
                active
                  ? 'bg-white text-[#0B3B8C] font-semibold shadow-[0_6px_16px_rgba(0,0,0,0.22)]'
                  : 'text-sky-100/90 hover:text-white hover:bg-white/14'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  key={isClicked ? `ic-${clickedIcon.seq}` : `ic-idle`}
                  className={`inline-flex items-center justify-center ${
                    isClicked ? 'anim-icon-click' : ''
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      active
                        ? 'text-[#0EA5E9]'
                        : showBadge
                        ? 'text-red-400 anim-heartbeat'
                        : 'text-sky-300 group-hover:text-white'
                    }`}
                  />
                </span>
                <span>{item.label}</span>
              </span>
              {showBadge && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center tabular-nums anim-pop-in">
                  {injuredCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-white/15 shrink-0">
        <div className="flex items-center gap-3 mb-3">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Utente'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-sky-300/40 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-sky-500/30 border border-sky-300/40 flex items-center justify-center font-display font-bold text-sm text-white shrink-0">
              {(user.displayName || user.email || 'U')[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-white truncate">
              {user.displayName || 'Mister'}
            </div>
            <div className="text-[11px] text-sky-200/80 truncate">
              {user.email}
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <PWAInstallButton variant="sidebar" />
          {onOpenWebsite && (
            <button
              type="button"
              onClick={onOpenWebsite}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-sky-300/35 text-xs font-medium text-sky-100 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              Pagina del sito
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/20 text-xs font-medium text-sky-100/90 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Esci dall&apos;account
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#082452] lg:bg-[#EDF5FF] text-[#0B2A5B] flex overflow-x-clip">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Push-Slide Sidebar Drawer (always mounted for smooth open & close) */}
      <aside
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] lg:hidden shadow-[12px_0_40px_rgba(4,16,38,0.55)] transition-transform duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileMenuOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area — smoothly slides right & dims when mobile drawer opens */}
      <div
        className={`relative flex-1 min-w-0 flex flex-col bg-[#EDF5FF] transition-all duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] origin-left lg:transform-none lg:rounded-none lg:shadow-none ${
          mobileMenuOpen
            ? 'translate-x-[min(18rem,82vw)] scale-[0.985] rounded-l-3xl overflow-hidden shadow-[-10px_0_30px_rgba(4,16,38,0.45)]'
            : ''
        }`}
      >
        {/* Dimming tap-to-close overlay on mobile while drawer is open */}
        <div
          aria-hidden={!mobileMenuOpen}
          onClick={() => setMobileMenuOpen(false)}
          className={`fixed inset-0 z-40 lg:hidden bg-[#04142E]/50 backdrop-blur-[1.5px] transition-opacity duration-300 ${
            mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />
        {/* MOBILE & TABLET TOP BAR (lg:hidden) — Screenshot-inspired blue header */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#1256C9] text-white">
          <div className="h-14 px-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Apri menu"
                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-white hover:bg-white/15 cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <img
                src={GENERATED_IMAGES.emblem}
                alt="LEGHE FANTAFUTSAL™"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover bg-[#082452] border border-white/30 shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <div className="font-display font-bold text-[15px] text-white truncate">
                  {activeLeague ? activeLeague.name : 'LEGHE FANTAFUTSAL™'}
                </div>
                <div className="text-[11px] text-sky-100/85 truncate">
                  {VIEW_TITLES[activeView]}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton variant="mobile-icon" />
              <button
                type="button"
                onClick={() => handleNav('infirmary')}
                aria-label="Apri infermeria"
                className="relative w-9 h-9 flex items-center justify-center rounded-full text-white hover:bg-white/15 cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {injuredCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-[9px] font-bold text-white flex items-center justify-center border border-[#1256C9] tabular-nums">
                    {injuredCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenNewLeague}
                aria-label="Nuova lega"
                className="w-9 h-9 flex items-center justify-center rounded-full text-white hover:bg-white/15 cursor-pointer"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          {leagues.length > 0 && (
            <div className="px-4 pb-3">
              <div className="relative">
                <select
                  aria-label="Seleziona lega"
                  value={activeLeague?.id ?? ''}
                  onChange={(e) => onSelectLeague(e.target.value)}
                  className="w-full appearance-none bg-[#082452] text-white text-sm font-semibold rounded-full pl-4 pr-10 py-2.5 border border-white/15 focus:outline-none focus:border-sky-300 cursor-pointer"
                >
                  {leagues.map((l) => (
                    <option key={l.id} value={l.id} className="bg-white text-[#0B2A5B]">
                      {l.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-sky-200 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          )}
        </header>

        {/* DESKTOP TOP BAR (hidden lg:flex) */}
        <header className="hidden lg:flex sticky top-0 z-30 h-16 px-8 bg-white/95 backdrop-blur border-b border-sky-200 items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0 text-sm">
              {activeLeague && (
                <div className="flex items-center gap-2 text-[#5574A6] min-w-0">
                  <TeamCrest
                    crestKey={activeLeague.logoKey}
                    primaryColor={activeLeague.primaryColor}
                    secondaryColor={activeLeague.secondaryColor}
                    label={activeLeague.name}
                    size="xs"
                  />
                  <span className="truncate max-w-[180px] font-medium">{activeLeague.name}</span>
                  <span aria-hidden="true" className="text-sky-300">/</span>
                </div>
              )}
              <h1 className="font-display font-bold text-[#0B2F6B] text-lg truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {customMode && pushSupported && pushPermission !== 'granted' && (
              <button
                type="button"
                onClick={() => void requestPermission()}
                title="Attiva notifiche push per eventi live"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[#0B3B8C] text-xs font-semibold transition-colors cursor-pointer icon-hover-bounce"
              >
                <BellRing className="w-3.5 h-3.5 text-[#0EA5E9] anim-wiggle" />
                <span>Notifiche</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNav('infirmary')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer icon-hover-bounce ${
                injuredCount > 0
                  ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                  : 'bg-[#F4F9FF] border-sky-200 text-[#0B3B8C] hover:bg-sky-100'
              }`}
            >
              <HeartPulse className={`w-3.5 h-3.5 ${injuredCount > 0 ? 'text-red-500 anim-heartbeat' : 'text-[#0EA5E9]'}`} />
              <span>{injuredCount > 0 ? `${injuredCount} in infermeria` : 'Infermeria'}</span>
            </button>
            {activeLeague ? (
              <span className="font-mono text-xs text-[#5574A6] whitespace-nowrap">
                Invito: <strong className="text-[#0EA5E9] font-semibold">{activeLeague.inviteCode}</strong>
              </span>
            ) : null}
            <button
              type="button"
              onClick={onOpenNewLeague}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuova lega</span>
            </button>
          </div>
        </header>

        <main
          className={`flex-1 w-full max-w-[1380px] mx-auto pb-24 lg:pb-8 ${
            activeView === 'dashboard' && activeLeague
              ? 'px-0 pt-0 lg:px-8 lg:pt-8'
              : 'px-4 pt-5 lg:px-8 lg:pt-8'
          }`}
        >
          {children}
        </main>
      </div>

      {/* MOBILE & TABLET FIXED BOTTOM NAVIGATION (lg:hidden) — stays viewport-fixed when closed & glides with drawer */}
      <nav
        aria-label="Navigazione rapida"
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#082452] border-t border-white/12 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(8,36,82,0.28)] transition-all duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] origin-left ${
          mobileMenuOpen ? 'translate-x-[min(18rem,82vw)] scale-[0.985] opacity-80 pointer-events-none' : ''
        }`}
      >
        <div className="grid grid-cols-5 h-16 max-w-xl mx-auto">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const showBadge = item.id === 'infirmary' && injuredCount > 0;
            const isClicked = clickedIcon.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 transition-all duration-200 cursor-pointer active:scale-95 ${
                  active ? 'text-[#38BDF8]' : 'text-sky-100/65 hover:text-white'
                }`}
              >
                <div
                  key={isClicked ? `mob-${clickedIcon.seq}` : 'mob-idle'}
                  className={`relative ${isClicked ? 'anim-icon-click' : ''}`}
                >
                  <Icon className="w-5 h-5" />
                  {showBadge && (
                    <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-red-500 text-[9px] font-bold text-white flex items-center justify-center border border-[#082452] tabular-nums">
                      {injuredCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-semibold tracking-tight leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
