import { useEffect, useRef, useState } from 'react';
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
  Trophy,
  Home,
  Mail,
} from 'lucide-react';
import { AppView, GENERATED_IMAGES, isCustomLeague, League } from '../types/futsal';
import { TeamCrest } from './ui/TeamCrest';
import { LeagueSwitcherModal } from './ui/LeagueSwitcherModal';
import { PWAInstallButton } from './ui/PWAInstallButton';
import { useBrowserNotificationPermission } from '../hooks/useNotifications';
import { ThemeToggleButton } from '../context/ThemeContext';

interface AppShellProps {
  user: FirebaseUser;
  leagues: League[];
  activeLeague: League | null;
  activeView: AppView;
  isAdmin?: boolean;
  injuredCount?: number;
  onSelectView: (view: AppView) => void;
  onSelectLeague: (leagueId: string) => void;
  onSignOut: () => void;
  onOpenNewLeague: () => void;
  onOpenWebsite?: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
  customOnly?: boolean;
  adminOnly?: boolean;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'leagues', label: 'Leghe', icon: Shield },
  { id: 'teams', label: 'Squadre', icon: Shirt },
  { id: 'infirmary', label: 'Infermeria', icon: HeartPulse },
  { id: 'players', label: 'Calciatori', icon: Users },
  { id: 'market', label: 'Mercato', icon: ArrowLeftRight },
  { id: 'sealed', label: 'Buste', icon: Mail },
  { id: 'championship', label: 'Campionato', icon: Calendar },
  { id: 'stats', label: 'Statistiche', icon: BarChart3 },
  { id: 'pressroom', label: 'Sala stampa', icon: Newspaper, customOnly: true },
  { id: 'scoring', label: 'Bonus e Malus', icon: SlidersHorizontal, adminOnly: true },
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
  sealed: 'Buste Segrete',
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
  isAdmin = false,
  injuredCount = 0,
  onSelectView,
  onSelectLeague,
  onSignOut,
  onOpenNewLeague,
  onOpenWebsite,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [desktopProfileOpen, setDesktopProfileOpen] = useState(false);
  const [leagueSwitcherOpen, setLeagueSwitcherOpen] = useState(false);
  const [clickedIcon, setClickedIcon] = useState<{ id: string; seq: number }>({ id: '', seq: 0 });
  const desktopMenuRef = useRef<HTMLDivElement>(null);
  const desktopProfileRef = useRef<HTMLDivElement>(null);

  const customMode = isCustomLeague(activeLeague);
  const { supported: pushSupported, permission: pushPermission, requestPermission } =
    useBrowserNotificationPermission();

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => (!item.customOnly || customMode) && (!item.adminOnly || isAdmin),
  );

  useEffect(() => {
    if (!desktopMenuOpen && !desktopProfileOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (desktopMenuOpen && desktopMenuRef.current && !desktopMenuRef.current.contains(target)) {
        setDesktopMenuOpen(false);
      }
      if (desktopProfileOpen && desktopProfileRef.current && !desktopProfileRef.current.contains(target)) {
        setDesktopProfileOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopMenuOpen(false);
        setDesktopProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [desktopMenuOpen, desktopProfileOpen]);

  const triggerIconClick = (id: string) => {
    setClickedIcon((prev) => ({ id, seq: prev.seq + 1 }));
  };

  const handleNav = (view: AppView) => {
    triggerIconClick(view);
    onSelectView(view);
    setMobileMenuOpen(false);
    setDesktopMenuOpen(false);
    setDesktopProfileOpen(false);
  };

  const handleStandingsShortcut = () => {
    triggerIconClick('classifica-shortcut');
    setDesktopMenuOpen(false);
    setDesktopProfileOpen(false);
    if (activeView === 'dashboard') {
      const el = document.getElementById('classifica-desktop');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    onSelectView('dashboard');
    window.setTimeout(() => {
      document.getElementById('classifica-desktop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const userInitial = (user.displayName || user.email || 'U')[0].toUpperCase();
  const isDashboardWithLeague = activeView === 'dashboard' && Boolean(activeLeague);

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
            alt="Leghe FF"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover bg-[#010A26] border border-sky-300/45 shadow-xs shrink-0"
          />
          <span className="font-display font-extrabold text-[15px] tracking-tight text-white whitespace-nowrap leading-none">
            Leghe <span className="text-sky-300">FF</span>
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
        <div className="text-[11px] font-medium text-sky-200/90 mb-2 px-0.5 flex items-center justify-between">
          <span>Lega attiva</span>
          {leagues.length > 0 && (
            <span className="font-mono text-[10px] text-sky-200/80 tabular-nums">
              {leagues.length} {leagues.length === 1 ? 'lega' : 'leghe'}
            </span>
          )}
        </div>
        {leagues.length > 0 && activeLeague ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDesktopMenuOpen(false);
                setDesktopProfileOpen(false);
                setLeagueSwitcherOpen(true);
              }}
              aria-haspopup="dialog"
              aria-expanded={leagueSwitcherOpen}
              className="group flex-1 min-w-0 flex items-center gap-2.5 bg-white/12 hover:bg-white/20 border border-sky-300/35 hover:border-sky-200/70 rounded-xl px-2.5 py-2 text-left transition-all duration-200 cursor-pointer active:scale-[0.98]"
            >
              <div className="shrink-0 rounded-lg overflow-hidden ring-1 ring-white/40">
                <TeamCrest
                  crestKey={activeLeague.logoKey}
                  primaryColor={activeLeague.primaryColor}
                  secondaryColor={activeLeague.secondaryColor}
                  label={activeLeague.name}
                  size="xs"
                />
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-xs font-bold text-white truncate">
                  {activeLeague.name}
                </div>
                <div className="text-[10px] text-sky-200/85 truncate">
                  Tocca per cambiare
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-sky-200 shrink-0 transition-transform duration-200 ${
                  leagueSwitcherOpen ? 'rotate-180' : 'group-hover:translate-y-0.5'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onOpenNewLeague}
              title="Crea nuova lega"
              aria-label="Crea nuova lega"
              className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-sky-500 hover:bg-sky-400 text-white transition-colors cursor-pointer active:scale-95"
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
                  key={isClicked ? `ic-${clickedIcon.seq}` : 'ic-idle'}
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
              {userInitial}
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
          <ThemeToggleButton variant="sidebar" />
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

  const secondaryMenuActive = !['dashboard', 'teams', 'championship'].includes(activeView);

  return (
    <div className="min-h-screen bg-[#082452] lg:bg-transparent lg:desktop-canvas-bg text-[#0B2A5B] flex lg:block overflow-x-clip">
      {/* Mobile Push-Slide Sidebar Drawer (always mounted for smooth open & close) */}
      <aside
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] lg:hidden shadow-[12px_0_40px_rgba(4,16,38,0.55)] transition-transform duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileMenuOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area — mobile push-slide wrapper; desktop centered web app shell */}
      <div
        className={`relative flex-1 min-w-0 flex flex-col bg-[#EDF5FF] lg:bg-transparent lg:max-w-[1280px] lg:mx-auto lg:w-full lg:px-5 lg:pt-4 lg:pb-10 transition-all duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] origin-left lg:transform-none lg:rounded-none lg:shadow-none ${
          mobileMenuOpen
            ? 'translate-x-[min(18rem,82vw)] scale-[0.985] rounded-l-3xl overflow-hidden shadow-[-10px_0_30px_rgba(4,16,38,0.45)]'
            : ''
        }`}
      >
        {/* Seamless single diagonal-striped blue hero backdrop on Desktop */}
        <div
          aria-hidden="true"
          className={`hidden lg:block absolute top-4 inset-x-5 rounded-[26px] desktop-hero-stripes shadow-[0_14px_34px_rgba(11,59,140,0.2)] pointer-events-none transition-all duration-300 ${
            isDashboardWithLeague ? 'h-[196px]' : 'h-[84px]'
          }`}
        />

        {/* Dimming tap-to-close overlay on mobile while drawer is open */}
        <div
          aria-hidden={!mobileMenuOpen}
          onClick={() => setMobileMenuOpen(false)}
          className={`fixed inset-0 z-40 lg:hidden bg-[#04142E]/50 backdrop-blur-[1.5px] transition-opacity duration-300 ${
            mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* MOBILE & TABLET TOP BAR (lg:hidden) */}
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
                alt="Leghe FF"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover bg-[#010A26] border border-white/30 shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <div className="font-display font-bold text-[15px] text-white truncate">
                  {activeLeague ? activeLeague.name : 'Leghe FF'}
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

          {leagues.length > 0 && activeLeague && (
            <div className="px-4 pb-3">
              <button
                type="button"
                onClick={() => setLeagueSwitcherOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={leagueSwitcherOpen}
                aria-label="Cambia lega"
                className="group w-full flex items-center justify-between gap-2.5 bg-[#082452] hover:bg-[#0A2E66] text-white rounded-full pl-2 pr-3.5 py-1.5 border border-white/18 hover:border-sky-300/50 transition-all duration-200 cursor-pointer active:scale-[0.985] shadow-sm"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0 rounded-full overflow-hidden ring-1 ring-white/40">
                    <TeamCrest
                      crestKey={activeLeague.logoKey}
                      primaryColor={activeLeague.primaryColor}
                      secondaryColor={activeLeague.secondaryColor}
                      label={activeLeague.name}
                      size="xs"
                    />
                  </span>
                  <span className="text-sm font-semibold truncate">{activeLeague.name}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {leagues.length > 1 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white/12 text-[10px] font-mono font-bold text-sky-200 tabular-nums">
                      {leagues.length}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-sky-200 transition-transform duration-200 ${
                      leagueSwitcherOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
            </div>
          )}
        </header>

        {/* DESKTOP FLOATING PILL NAVBAR INSIDE BLUE HERO BANNER (hidden lg:flex) */}
        <header className="hidden lg:flex relative z-30 h-[84px] px-4 xl:px-6 items-center justify-between gap-3 xl:gap-4">
          {/* Left Pill: League Switcher */}
          <div className="relative min-w-0 shrink max-w-[220px] xl:max-w-[290px]">
            {leagues.length > 0 && activeLeague ? (
              <button
                type="button"
                onClick={() => {
                  setDesktopMenuOpen(false);
                  setDesktopProfileOpen(false);
                  setLeagueSwitcherOpen(true);
                }}
                aria-haspopup="dialog"
                aria-expanded={leagueSwitcherOpen}
                aria-label="Cambia lega"
                className="group w-full flex items-center gap-2.5 bg-[#DCE9F9]/95 hover:bg-white transition-all duration-200 border border-white/60 hover:border-sky-300 rounded-full pl-2 pr-3.5 py-1.5 shadow-[0_6px_18px_rgba(4,20,46,0.16)] cursor-pointer text-left active:scale-[0.98]"
              >
                <span className="shrink-0 rounded-full overflow-hidden ring-2 ring-white/80 transition-transform duration-200 group-hover:scale-105">
                  <TeamCrest
                    crestKey={activeLeague.logoKey}
                    primaryColor={activeLeague.primaryColor}
                    secondaryColor={activeLeague.secondaryColor}
                    label={activeLeague.name}
                    size="xs"
                  />
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block font-display font-extrabold text-[13px] text-[#0B3B8C] truncate">
                    {activeLeague.name}
                  </span>
                  <span className="block text-[11px] font-medium text-[#4A6797] truncate">
                    {leagues.length > 1 ? `${leagues.length} leghe · Cambia` : `Invito ${activeLeague.inviteCode}`}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#0B3B8C] shrink-0 transition-transform duration-200 ${
                    leagueSwitcherOpen ? 'rotate-180' : 'group-hover:translate-y-0.5'
                  }`}
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenNewLeague}
                className="flex items-center gap-2.5 bg-[#DCE9F9]/95 hover:bg-white border border-white/60 rounded-full pl-2 pr-4 py-1.5 shadow-md text-[#0B3B8C] font-display font-bold text-xs cursor-pointer"
              >
                <img
                  src={GENERATED_IMAGES.emblem}
                  alt="Leghe FF"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover bg-[#010A26]"
                />
                <span>Crea prima lega</span>
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Center Pill: Icon-above-label primary tabs + Menu dropdown */}
          <nav
            aria-label="Menu principale desktop"
            className="flex items-center gap-1 bg-[#DCE9F9]/95 backdrop-blur-sm border border-white/60 rounded-full px-3 py-1.5 shadow-[0_6px_18px_rgba(4,20,46,0.16)]"
          >
            {[
              { id: 'dashboard' as const, label: 'Dashboard', icon: Home, onClick: () => handleNav('dashboard'), active: activeView === 'dashboard' },
              { id: 'teams' as const, label: 'Rose', icon: Shield, onClick: () => handleNav('teams'), active: activeView === 'teams' },
              { id: 'championship' as const, label: 'Calendario', icon: Calendar, onClick: () => handleNav('championship'), active: activeView === 'championship' },
              { id: 'classifica-shortcut', label: 'Classifica', icon: Trophy, onClick: handleStandingsShortcut, active: false },
            ].map((tab) => {
              const Icon = tab.icon;
              const isClicked = clickedIcon.id === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={tab.onClick}
                  className={`flex flex-col items-center justify-center gap-0.5 px-3.5 py-1 rounded-full transition-all cursor-pointer min-w-[68px] ${
                    tab.active
                      ? 'bg-white text-[#0B3B8C] shadow-xs font-bold'
                      : 'text-[#1E3A6E] hover:bg-white/65 hover:text-[#0B3B8C] font-medium'
                  }`}
                >
                  <span
                    key={isClicked ? `dnav-${clickedIcon.seq}` : 'dnav-idle'}
                    className={isClicked ? 'anim-icon-click' : ''}
                  >
                    <Icon className={`w-4 h-4 ${tab.active ? 'text-[#1256C9]' : 'text-[#2D4A7C]'}`} />
                  </span>
                  <span className="text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}

            {/* Menu dropdown trigger */}
            <div ref={desktopMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setDesktopMenuOpen((v) => !v);
                  setDesktopProfileOpen(false);
                }}
                aria-expanded={desktopMenuOpen}
                aria-haspopup="menu"
                className={`flex flex-col items-center justify-center gap-0.5 px-3.5 py-1 rounded-full transition-all cursor-pointer min-w-[68px] ${
                  desktopMenuOpen || secondaryMenuActive
                    ? 'bg-white text-[#0B3B8C] shadow-xs font-bold'
                    : 'text-[#1E3A6E] hover:bg-white/65 hover:text-[#0B3B8C] font-medium'
                }`}
              >
                <Menu className="w-4 h-4" />
                <span className="text-[11px] leading-none inline-flex items-center gap-0.5 whitespace-nowrap">
                  Menu <ChevronDown className={`w-3 h-3 transition-transform ${desktopMenuOpen ? 'rotate-180' : ''}`} />
                </span>
              </button>

              {desktopMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-3 w-64 rounded-2xl bg-white border border-sky-200 shadow-[0_20px_48px_rgba(8,36,82,0.24)] p-2 z-50 anim-pop-in"
                >
                  <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#5574A6]">
                    Sezioni della lega
                  </div>
                  <div className="space-y-0.5">
                    {visibleNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = activeView === item.id;
                      const showBadge = item.id === 'infirmary' && injuredCount > 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handleNav(item.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1256C9] text-white'
                              : item.id === 'scoring'
                              ? 'bg-amber-50 text-[#082452] hover:bg-amber-100'
                              : 'text-[#0B2F6B] hover:bg-[#EDF5FF]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active
                                  ? 'text-white'
                                  : item.id === 'scoring'
                                  ? 'text-amber-600'
                                  : showBadge
                                  ? 'text-red-500'
                                  : 'text-[#0EA5E9]'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {showBadge && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                              {injuredCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="my-2 border-t border-sky-100" />
                  <div className="space-y-0.5">
                    <ThemeToggleButton variant="menu" />
                    <button
                      type="button"
                      onClick={() => {
                        setDesktopMenuOpen(false);
                        onOpenNewLeague();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#1256C9] hover:bg-sky-50 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Nuova lega</span>
                    </button>
                    {customMode && pushSupported && pushPermission !== 'granted' && (
                      <button
                        type="button"
                        onClick={() => {
                          setDesktopMenuOpen(false);
                          void requestPermission();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#0B2F6B] hover:bg-sky-50 cursor-pointer"
                      >
                        <BellRing className="w-4 h-4 text-[#0EA5E9]" />
                        <span>Attiva notifiche</span>
                      </button>
                    )}
                    {onOpenWebsite && (
                      <button
                        type="button"
                        onClick={() => {
                          setDesktopMenuOpen(false);
                          onOpenWebsite();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#0B2F6B] hover:bg-sky-50 cursor-pointer"
                      >
                        <Globe className="w-4 h-4 text-[#5574A6]" />
                        <span>Pagina del sito</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Esci dall&apos;account</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Right Pills: Admin Bonus e Malus + Bell/Infermeria + User Avatar */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isAdmin && activeLeague && (
              <button
                type="button"
                onClick={() => handleNav('scoring')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_16px_rgba(4,20,46,0.16)] ${
                  activeView === 'scoring'
                    ? 'bg-amber-400 border-amber-200 text-[#082452]'
                    : 'bg-amber-300 hover:bg-amber-400 border-amber-200/80 text-[#082452]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Bonus e Malus</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNav('infirmary')}
              title={injuredCount > 0 ? `${injuredCount} giocatori in infermeria` : 'Infermeria'}
              aria-label="Apri infermeria"
              className="relative w-10 h-10 rounded-full bg-[#DCE9F9]/95 hover:bg-white border border-white/60 text-[#0B3B8C] flex items-center justify-center shadow-[0_6px_18px_rgba(4,20,46,0.16)] transition-colors cursor-pointer"
            >
              <Bell className={`w-4 h-4 ${injuredCount > 0 ? 'text-[#0B3B8C]' : ''}`} />
              {injuredCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-[#0D58CF] tabular-nums">
                  {injuredCount}
                </span>
              )}
            </button>

            <div ref={desktopProfileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setDesktopProfileOpen((v) => !v);
                  setDesktopMenuOpen(false);
                }}
                aria-expanded={desktopProfileOpen}
                aria-label="Menu account"
                className="flex items-center gap-1.5 bg-[#DCE9F9]/95 hover:bg-white border border-white/60 rounded-full pl-2.5 pr-1.5 py-1 shadow-[0_6px_18px_rgba(4,20,46,0.16)] transition-colors cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5 text-[#0B3B8C]" />
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Utente'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-white"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#1256C9] text-white font-display font-bold text-xs flex items-center justify-center">
                    {userInitial}
                  </div>
                )}
              </button>

              {desktopProfileOpen && (
                <div className="absolute right-0 mt-3 w-64 rounded-2xl bg-white border border-sky-200 shadow-[0_20px_48px_rgba(8,36,82,0.24)] p-3 z-50 anim-pop-in">
                  <div className="flex items-center gap-3 pb-3 mb-2 border-b border-sky-100">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Utente'}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-sky-200 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#1256C9] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {userInitial}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0B2F6B] truncate">
                        {user.displayName || 'Mister'}
                      </div>
                      <div className="text-[11px] text-[#5574A6] truncate">{user.email}</div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <ThemeToggleButton variant="menu" />
                    <button
                      type="button"
                      onClick={() => {
                        setDesktopProfileOpen(false);
                        onOpenNewLeague();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#1256C9] hover:bg-sky-50 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Nuova lega
                    </button>
                    {onOpenWebsite && (
                      <button
                        type="button"
                        onClick={() => {
                          setDesktopProfileOpen(false);
                          onOpenWebsite();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#0B2F6B] hover:bg-sky-50 cursor-pointer"
                      >
                        <Globe className="w-4 h-4 text-[#5574A6]" />
                        Pagina del sito
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Esci dall&apos;account
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Desktop Breadcrumb Strip on NON-dashboard views */}
        {!isDashboardWithLeague && (
          <div className="hidden lg:flex items-center justify-between gap-4 px-2 pt-4 pb-3 relative z-10">
            <div className="flex items-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="font-display font-extrabold text-[#1256C9] hover:underline cursor-pointer"
              >
                Leghe FF
              </button>
              <span aria-hidden="true" className="text-sky-400">›</span>
              <span className="px-3 py-1 rounded-full bg-[#38BDF8]/25 text-[#0B3B8C] font-bold">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
            {activeLeague && (
              <span className="font-mono text-xs text-[#5574A6]">
                Invito lega: <strong className="text-[#1256C9]">{activeLeague.inviteCode}</strong>
              </span>
            )}
          </div>
        )}

        <main
          className={`relative z-10 flex-1 w-full pb-24 lg:pb-6 ${
            isDashboardWithLeague
              ? 'px-0 pt-0 lg:px-0 lg:pt-0'
              : 'px-4 pt-5 lg:px-0 lg:pt-1'
          }`}
        >
          {children}
        </main>
      </div>

      {/* MOBILE & TABLET FIXED BOTTOM NAVIGATION (lg:hidden) */}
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

      {/* Custom Animated League Switcher (replaces native browser select on all devices) */}
      <LeagueSwitcherModal
        open={leagueSwitcherOpen}
        leagues={leagues}
        activeLeagueId={activeLeague?.id ?? ''}
        userId={user.uid}
        onSelect={(id) => {
          onSelectLeague(id);
          setMobileMenuOpen(false);
        }}
        onClose={() => setLeagueSwitcherOpen(false)}
        onOpenNewLeague={() => {
          setMobileMenuOpen(false);
          onOpenNewLeague();
        }}
        onManageLeagues={() => handleNav('leagues')}
      />
    </div>
  );
}
