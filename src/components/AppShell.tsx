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
  BarChart3,
  Newspaper,
  BellRing,
  Mail,
  Bug,
  ChevronsUpDown,
  Radio,
  MessageSquare,
  Trophy,
  Bot,
  ShieldCheck,
  Settings,
} from 'lucide-react';
import { AppView, isCustomLeague, League } from '../types/futsal';
import { SmartNotification } from '../types/advanced';
import { TeamCrest } from './ui/TeamCrest';
import { LeagueSwitcherModal } from './ui/LeagueSwitcherModal';
import { useBrowserNotificationPermission } from '../hooks/useNotifications';

interface AppShellProps {
  user: FirebaseUser;
  leagues: League[];
  activeLeague: League | null;
  activeView: AppView;
  isAdmin?: boolean;
  isCreator?: boolean;
  injuredCount?: number;
  smartNotifications?: SmartNotification[];
  onSelectView: (view: AppView) => void;
  onSelectLeague: (leagueId: string) => void;
  onSignOut: () => void;
  onOpenNewLeague: () => void;
  children: React.ReactNode;
}

interface NavItem {
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'principale' | 'competizione' | 'gestione';
  customOnly?: boolean;
  adminOnly?: boolean;
  creatorOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'principale' },
  { id: 'teams', label: 'Rose e Squadre', icon: Shirt, group: 'principale' },
  { id: 'players', label: 'Calciatori', icon: Users, group: 'principale' },
  { id: 'leagues', label: 'Leghe', icon: Shield, group: 'principale' },
  { id: 'infirmary', label: 'Infermeria', icon: HeartPulse, group: 'principale' },
  { id: 'market', label: 'Mercato', icon: ArrowLeftRight, group: 'competizione' },
  { id: 'sealed', label: 'Buste Segrete', icon: Mail, group: 'competizione' },
  { id: 'championship', label: 'Campionato', icon: Calendar, group: 'competizione' },
  { id: 'livecenter', label: 'Live Center', icon: Radio, group: 'competizione' },
  { id: 'stats', label: 'Statistiche', icon: BarChart3, group: 'competizione' },
  { id: 'hof', label: 'Hall of Fame', icon: Trophy, group: 'competizione' },
  { id: 'social', label: 'Social & Chat', icon: MessageSquare, group: 'competizione' },
  { id: 'assistant', label: 'Assistente AI', icon: Bot, group: 'competizione' },
  { id: 'pressroom', label: 'Sala stampa', icon: Newspaper, group: 'competizione', customOnly: true },
  { id: 'scoring', label: 'Bonus e Malus', icon: SlidersHorizontal, group: 'gestione' },
  { id: 'admin', label: 'Centro Admin', icon: ShieldCheck, group: 'gestione', adminOnly: true },
  { id: 'settings', label: 'Preferenze', icon: Settings, group: 'gestione' },
  { id: 'bugs', label: 'Segnala Bug', icon: Bug, group: 'gestione' },
];

const NAV_GROUPS: Array<{ key: NavItem['group']; label: string }> = [
  { key: 'principale', label: 'La tua lega' },
  { key: 'competizione', label: 'Competizione' },
  { key: 'gestione', label: 'Impostazioni' },
];

type DockIconProps = { active?: boolean; className?: string };

function DockArenaIcon({ active, className = 'w-5 h-5' }: DockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.5"
        y="4.5"
        width="19"
        height="15"
        rx="4"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.2 : 0}
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <line x1="12" y1="4.8" x2="12" y2="19.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.6" fill={active ? 'currentColor' : 'none'} />
      <path d="M2.8 9.2h2.2a2.2 2.2 0 0 1 0 5.6H2.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M21.2 9.2H19a2.2 2.2 0 0 0 0 5.6h2.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function DockJerseyIcon({ active, className = 'w-5 h-5' }: DockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.4 3.6h7.2l2.1 2 3.3 2.5-2.1 3.6-2.4-1.3v9.2a1.4 1.4 0 0 1-1.4 1.4H8.9a1.4 1.4 0 0 1-1.4-1.4v-9.2l-2.4 1.3-2.1-3.6 3.3-2.5 2.1-2Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.2 : 0}
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      <path d="M9.6 3.8a2.4 2.4 0 0 0 4.8 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 10.5v5.5m0-5.5-1.5 1.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DockMedicalIcon({ active, className = 'w-5 h-5' }: DockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.8 4.8 5.9v5.4c0 4.8 3 8.9 7.2 10.2 4.2-1.3 7.2-5.4 7.2-10.2V5.9L12 2.8Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.2 : 0}
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      <path d="M7.6 12h2l1.2-2.6 2 5 1.3-2.4h2.3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DockMarketIcon({ active, className = 'w-5 h-5' }: DockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.6 19.8 7v10L12 21.4 4.2 17V7L12 2.6Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.2 : 0}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M8.5 9.8h7l-1.9-1.9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.5 14.2h-7l1.9 1.9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DockCalendarIcon({ active, className = 'w-5 h-5' }: DockIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.2"
        y="5.2"
        width="17.6"
        height="15.4"
        rx="3.4"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.2 : 0}
        stroke="currentColor"
        strokeWidth="1.85"
      />
      <path d="M8 3.2v3.6M16 3.2v3.6M3.5 9.8h17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="8.8" cy="14" r="1.2" fill="currentColor" />
      <circle cx="12" cy="14" r="1.2" fill="currentColor" />
      <circle cx="15.2" cy="14" r="1.2" fill="currentColor" />
      <path d="M8.8 17.2h6.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

const MOBILE_BOTTOM_NAV: Array<{
  id: AppView;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
}> = [
  { id: 'dashboard', label: 'Arena', renderIcon: (a) => <DockArenaIcon active={a} className="w-[21px] h-[21px]" /> },
  { id: 'teams', label: 'Rosa', renderIcon: (a) => <DockJerseyIcon active={a} className="w-[21px] h-[21px]" /> },
  { id: 'infirmary', label: 'Infermeria', renderIcon: (a) => <DockMedicalIcon active={a} className="w-[21px] h-[21px]" /> },
  { id: 'market', label: 'Mercato', renderIcon: (a) => <DockMarketIcon active={a} className="w-[21px] h-[21px]" /> },
  { id: 'championship', label: 'Lega', renderIcon: (a) => <DockCalendarIcon active={a} className="w-[21px] h-[21px]" /> },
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
  livecenter: 'Live Center',
  stats: 'Statistiche',
  hof: 'Hall of Fame',
  social: 'Social & Chat',
  assistant: 'Assistente AI',
  pressroom: 'Sala stampa',
  scoring: 'Regolamento e Punteggi',
  admin: 'Centro Admin',
  settings: 'Preferenze e Notifiche',
  bugs: 'Segnalazione Bug',
};

export function AppShell({
  user,
  leagues,
  activeLeague,
  activeView,
  isAdmin = false,
  isCreator = false,
  injuredCount = 0,
  smartNotifications = [],
  onSelectView,
  onSelectLeague,
  onSignOut,
  onOpenNewLeague,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopProfileOpen, setDesktopProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [leagueSwitcherOpen, setLeagueSwitcherOpen] = useState(false);
  const [clickedIcon, setClickedIcon] = useState<{ id: string; seq: number }>({ id: '', seq: 0 });
  const desktopProfileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const customMode = isCustomLeague(activeLeague);
  const { supported: pushSupported, permission: pushPermission, requestPermission } =
    useBrowserNotificationPermission();

  const visibleNavItems = NAV_ITEMS.filter(
    (item) =>
      (!item.customOnly || customMode) &&
      (!item.adminOnly || isAdmin) &&
      (!item.creatorOnly || isCreator),
  );

  useEffect(() => {
    if (!desktopProfileOpen && !notifOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (desktopProfileRef.current && !desktopProfileRef.current.contains(target)) {
        setDesktopProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopProfileOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [desktopProfileOpen, notifOpen]);

  const triggerIconClick = (id: string) => {
    setClickedIcon((prev) => ({ id, seq: prev.seq + 1 }));
  };

  const handleNav = (view: AppView) => {
    triggerIconClick(view);
    onSelectView(view);
    setMobileMenuOpen(false);
    setDesktopProfileOpen(false);
  };

  const userInitial = (user.displayName || user.email || 'U')[0].toUpperCase();
  const isDashboardWithLeague = activeView === 'dashboard' && Boolean(activeLeague);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#071226] border-r border-sky-400/15 text-white">
      {/* Brand Header */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-sky-400/12 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2 cursor-pointer min-w-0 group"
          aria-label="Vai alla Dashboard Fantafutsal"
        >
          <img
            src="/assets/aistudio/Logo_sportivo_Fantafutsal_trasparente_0fe05991.png"
            alt="Fantafutsal™"
            referrerPolicy="no-referrer"
            className="h-7 w-auto object-contain select-none transition-opacity group-hover:opacity-90"
            draggable={false}
          />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Chiudi menu"
          className="lg:hidden min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg text-sky-200 hover:text-white hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active League Switcher */}
      <div className="px-3.5 py-3.5 border-b border-sky-400/12 shrink-0">
        <div className="flex items-center justify-between px-1 mb-2">
          <span className="text-[11px] font-medium text-[#8EA7C8]">Lega attiva</span>
          {leagues.length > 0 && (
            <span className="font-mono text-[11px] text-[#7CC8FF] tabular-nums">
              {leagues.length} {leagues.length === 1 ? 'lega' : 'leghe'}
            </span>
          )}
        </div>
        {leagues.length > 0 && activeLeague ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDesktopProfileOpen(false);
                setLeagueSwitcherOpen(true);
              }}
              aria-haspopup="dialog"
              aria-expanded={leagueSwitcherOpen}
              className="group flex-1 min-w-0 flex items-center gap-2.5 bg-[#0D1E3D] hover:bg-[#122952] border border-sky-400/18 hover:border-sky-400/40 rounded-xl px-2.5 py-2 text-left transition-all duration-150 cursor-pointer active:scale-[0.98]"
            >
              <div className="shrink-0 rounded-lg overflow-hidden ring-1 ring-white/15">
                <TeamCrest
                  crestKey={activeLeague.logoKey}
                  primaryColor={activeLeague.primaryColor}
                  secondaryColor={activeLeague.secondaryColor}
                  label={activeLeague.name}
                  size="xs"
                />
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[13px] font-semibold text-white truncate">
                  {activeLeague.name}
                </div>
                <div className="text-[11px] text-[#8EA7C8] truncate font-mono">
                  {activeLeague.inviteCode}
                </div>
              </div>
              <ChevronsUpDown className="w-3.5 h-3.5 text-[#8EA7C8] group-hover:text-sky-300 shrink-0 transition-colors" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenNewLeague();
              }}
              title="Crea nuova lega"
              aria-label="Crea nuova lega"
              className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-[#1256C9] hover:bg-[#1D63D8] text-white transition-colors cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenNewLeague();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#1256C9] hover:bg-[#1D63D8] text-white text-xs font-semibold transition-colors cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            Crea prima lega
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        className="flex-1 px-3 py-3 space-y-5 overflow-y-auto"
        aria-label="Menu laterale"
      >
        {NAV_GROUPS.map((group) => {
          const items = visibleNavItems.filter((item) => item.group === group.key);
          if (items.length === 0) return null;
          return (
            <div key={group.key}>
              <div className="px-3 mb-1.5 text-[11px] font-medium text-[#7B95B8]">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  const showBadge = item.id === 'infirmary' && injuredCount > 0;
                  const isClicked = clickedIcon.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`group relative w-full flex items-center justify-between gap-2 px-3 py-2.5 min-h-[42px] rounded-xl text-[13px] transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-[0.99] ${
                        active
                          ? 'bg-[#123D8A]/90 text-white font-semibold shadow-sm'
                          : 'text-[#B2C5DF] hover:text-white hover:bg-white/[0.06] font-medium'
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
                            className={`w-[18px] h-[18px] shrink-0 transition-colors duration-150 ${
                              active
                                ? 'text-[#38BDF8]'
                                : showBadge
                                ? 'text-red-400'
                                : 'text-[#7B95B8] group-hover:text-sky-300'
                            }`}
                          />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {showBadge && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-md bg-red-500/90 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                          {injuredCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-3.5 border-t border-sky-400/12 shrink-0 space-y-2.5">
        <div className="flex items-center gap-2.5 px-1">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Utente'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-sky-300/30 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-[#123D8A] border border-sky-300/30 flex items-center justify-center font-display font-bold text-sm text-white shrink-0">
              {userInitial}
            </div>
          )}
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[13px] font-semibold text-white truncate">
              {user.displayName || 'Mister'}
            </div>
            <div className="text-[11px] text-[#8EA7C8] truncate">{user.email}</div>
          </div>
        </div>

        {customMode && pushSupported && pushPermission !== 'granted' && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              void requestPermission();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 min-h-[38px] rounded-xl bg-[#0D1E3D] hover:bg-[#132A54] border border-sky-400/20 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5 text-[#38BDF8]" />
            Attiva notifiche
          </button>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 min-h-[38px] rounded-xl border border-white/12 text-xs font-medium text-[#B2C5DF] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Esci dall&apos;account
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen desktop-canvas-bg text-[#EEF4FC] flex overflow-x-clip">
      {/* Desktop Fixed Sidebar (lg+) */}
      <aside
        aria-label="Navigazione principale desktop"
        className="hidden lg:block fixed inset-y-0 left-0 z-40 w-[252px]"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Push-Slide Sidebar Drawer (< lg) */}
      <aside
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] lg:hidden shadow-[14px_0_44px_rgba(0,0,0,0.6)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileMenuOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div
        className={`relative flex-1 min-w-0 flex flex-col lg:pl-[252px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:transform-none ${
          mobileMenuOpen ? 'translate-x-[min(18rem,82vw)] lg:translate-x-0' : ''
        }`}
      >
        {/* Dimming tap-to-close overlay on mobile while drawer is open */}
        <div
          aria-hidden={!mobileMenuOpen}
          onClick={() => setMobileMenuOpen(false)}
          className={`fixed inset-0 z-40 lg:hidden bg-[#020816]/65 backdrop-blur-[2px] transition-opacity duration-200 ${
            mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* MOBILE & TABLET COMPACT STICKY TOP BAR (lg:hidden, 56px height) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#07142B]/95 backdrop-blur-md border-b border-sky-400/15 px-3 flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Apri menu"
              className="min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-xl text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeLeague) {
                  setLeagueSwitcherOpen(true);
                } else {
                  onOpenNewLeague();
                }
              }}
              aria-label={activeLeague ? 'Cambia lega' : 'Crea lega'}
              className="flex items-center gap-2 min-w-0 py-1 pr-2 rounded-xl hover:bg-white/[0.06] transition-colors cursor-pointer text-left"
            >
              {activeLeague ? (
                <div className="shrink-0 rounded-lg overflow-hidden ring-1 ring-white/20">
                  <TeamCrest
                    crestKey={activeLeague.logoKey}
                    primaryColor={activeLeague.primaryColor}
                    secondaryColor={activeLeague.secondaryColor}
                    label={activeLeague.name}
                    size="xs"
                  />
                </div>
              ) : (
                <img
                  src="/assets/aistudio/Logo_sportivo_Fantafutsal_trasparente_0fe05991.png"
                  alt="Fantafutsal™"
                  referrerPolicy="no-referrer"
                  className="h-6 w-auto object-contain shrink-0"
                />
              )}
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1 font-display font-bold text-[14px] text-white truncate">
                  <span className="truncate">{activeLeague ? activeLeague.name : 'Fantafutsal'}</span>
                  {activeLeague && <ChevronDown className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                </div>
                <div className="text-[11px] text-[#8EA7C8] truncate">{VIEW_TITLES[activeView]}</div>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('infirmary')}
              aria-label="Apri infermeria"
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-sky-100 hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {injuredCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center border border-[#07142B] tabular-nums">
                  {injuredCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenNewLeague}
              aria-label="Nuova lega"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-sky-100 hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* DESKTOP CLEAN STICKY TOP HEADER (hidden lg:flex) */}
        <header className="hidden lg:flex sticky top-0 z-30 h-16 px-6 xl:px-8 items-center justify-between gap-6 bg-[#071226]/88 backdrop-blur-md border-b border-sky-400/14">
          {/* Left: Title & Clean Unboxed Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-display font-bold text-[18px] text-white whitespace-nowrap">
              {VIEW_TITLES[activeView]}
            </h1>
            {activeLeague && (
              <div className="hidden xl:flex items-center gap-2 text-xs text-[#8EA7C8] min-w-0">
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[220px]">{activeLeague.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#7CC8FF] whitespace-nowrap">
                  {activeLeague.inviteCode}
                </span>
              </div>
            )}
          </div>

          {/* Right: Compact Action Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            {activeLeague && (
              <button
                type="button"
                onClick={() => handleNav('scoring')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeView === 'scoring'
                    ? 'bg-[#1256C9] border-sky-400/40 text-white'
                    : 'bg-[#0D1E3D] hover:bg-[#132A54] border-sky-400/20 text-sky-100'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Bonus e Malus</span>
              </button>
            )}

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                title="Centro notifiche"
                aria-label="Centro notifiche"
                className="relative w-10 h-10 rounded-xl bg-[#0D1E3D] hover:bg-[#132A54] border border-sky-400/20 text-sky-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {injuredCount + smartNotifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-[#071226] tabular-nums">
                    {Math.min(99, injuredCount + smartNotifications.length)}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#0C1A33] border border-sky-400/20 shadow-[0_18px_48px_rgba(0,0,0,0.48)] p-3 z-50 anim-pop-in space-y-2">
                  <div className="flex items-center justify-between px-1 pb-2 border-b border-sky-400/12">
                    <span className="text-xs font-bold text-white">Notifiche recenti</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        handleNav('settings');
                      }}
                      className="text-[11px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      Gestisci
                    </button>
                  </div>
                  {injuredCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        handleNav('infirmary');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-red-500/15 border border-red-400/25 hover:bg-red-500/20 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-red-200">
                        {injuredCount} giocator{injuredCount === 1 ? 'e' : 'i'} in infermeria
                      </div>
                      <div className="text-[11px] text-red-100/80">Tocca per aprire il reparto medico</div>
                    </button>
                  )}
                  <div className="max-h-64 overflow-y-auto space-y-1.5">
                    {smartNotifications.length === 0 ? (
                      <div className="text-[11px] text-[#8EA7C8] text-center py-4">
                        Nessuna notifica recente per questa lega.
                      </div>
                    ) : (
                      smartNotifications.slice(0, 10).map((sn) => (
                        <button
                          key={sn.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (sn.targetView) {
                              handleNav(sn.targetView as AppView);
                            }
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-[#102140] hover:bg-[#17305C] border border-sky-400/12 cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-white">{sn.title}</div>
                          {sn.body && (
                            <div className="text-[11px] text-[#9FB4D1] mt-0.5 line-clamp-2">{sn.body}</div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div ref={desktopProfileRef} className="relative">
              <button
                type="button"
                onClick={() => setDesktopProfileOpen((v) => !v)}
                aria-expanded={desktopProfileOpen}
                aria-label="Menu account"
                className="flex items-center gap-2 bg-[#0D1E3D] hover:bg-[#132A54] border border-sky-400/20 rounded-xl pl-2 pr-2.5 py-1.5 transition-colors cursor-pointer"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Utente'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-lg object-cover border border-white/15"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-[#1256C9] text-white font-display font-bold text-xs flex items-center justify-center">
                    {userInitial}
                  </div>
                )}
                <span className="hidden xl:inline text-xs font-medium text-white max-w-[120px] truncate">
                  {user.displayName?.split(' ')[0] || 'Mister'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#8EA7C8] transition-transform duration-150 ${
                    desktopProfileOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {desktopProfileOpen && (
                <div className="absolute right-0 mt-2.5 w-64 rounded-2xl bg-[#0C1A33] border border-sky-400/20 shadow-[0_18px_48px_rgba(0,0,0,0.48)] p-3 z-50 anim-pop-in">
                  <div className="flex items-center gap-3 pb-3 mb-2 border-b border-sky-400/12">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Utente'}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-lg object-cover border border-sky-300/25 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[#1256C9] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {userInitial}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {user.displayName || 'Mister'}
                      </div>
                      <div className="text-[11px] text-[#8EA7C8] truncate">{user.email}</div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDesktopProfileOpen(false);
                        onOpenNewLeague();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-sky-200 hover:bg-white/[0.08] cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4 text-[#38BDF8]" />
                      Nuova lega
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('leagues')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-sky-100 hover:bg-white/[0.08] cursor-pointer transition-colors"
                    >
                      <Shield className="w-4 h-4 text-[#8EA7C8]" />
                      Gestisci leghe
                    </button>
                    {customMode && pushSupported && pushPermission !== 'granted' && (
                      <button
                        type="button"
                        onClick={() => {
                          setDesktopProfileOpen(false);
                          void requestPermission();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-sky-100 hover:bg-white/[0.08] cursor-pointer transition-colors"
                      >
                        <BellRing className="w-4 h-4 text-[#38BDF8]" />
                        Attiva notifiche
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-300 hover:bg-red-500/15 cursor-pointer transition-colors"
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

        {/* Main Workspace */}
        <main
          className={`relative z-10 flex-1 w-full pb-28 lg:pb-10 lg:max-w-[1380px] lg:mx-auto ${
            isDashboardWithLeague
              ? 'px-0 pt-0 lg:px-6 xl:px-8 lg:pt-6'
              : 'px-3.5 pt-4 lg:px-6 xl:px-8 lg:pt-6'
          }`}
        >
          <div key={activeView} className="anim-view-enter">
            {children}
          </div>
        </main>
      </div>

      {/* MOBILE & TABLET FLOATING FUTSAL DOCK NAVIGATION (lg:hidden) */}
      <div
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 pointer-events-none px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileMenuOpen ? 'translate-x-[min(18rem,82vw)] opacity-60' : ''
        }`}
      >
        <nav
          aria-label="Navigazione rapida"
          className="pointer-events-auto max-w-md mx-auto rounded-[22px] bg-[#081731]/94 backdrop-blur-xl border border-sky-400/24 shadow-[0_14px_34px_rgba(2,8,22,0.58),inset_0_1px_0_rgba(125,211,252,0.16)] px-1.5 py-1.5"
        >
          <div className="grid grid-cols-5 gap-1">
            {MOBILE_BOTTOM_NAV.map((item) => {
              const active = activeView === item.id;
              const showBadge = item.id === 'infirmary' && injuredCount > 0;
              const isClicked = clickedIcon.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer active:scale-92 ${
                    active
                      ? 'bg-gradient-to-b from-[#1764E2]/90 to-[#0E46A6]/95 text-white shadow-[0_6px_16px_rgba(14,165,233,0.28)]'
                      : 'text-[#8EA7C8] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <div
                    key={isClicked ? `mob-${clickedIcon.seq}` : 'mob-idle'}
                    className={`relative transition-transform duration-200 ${
                      active ? '-translate-y-[1px]' : ''
                    } ${isClicked ? 'anim-icon-click' : ''}`}
                  >
                    {item.renderIcon(active)}
                    {showBadge && (
                      <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-[9px] font-bold text-white flex items-center justify-center border border-[#081731] tabular-nums shadow-xs">
                        {injuredCount}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] tracking-tight leading-none whitespace-nowrap transition-colors ${
                      active ? 'font-bold text-sky-100' : 'font-medium text-[#8EA7C8]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Custom Animated League Switcher */}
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
