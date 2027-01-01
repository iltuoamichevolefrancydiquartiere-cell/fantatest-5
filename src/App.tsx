import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { Trophy, Sparkles, Bell, X } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  autoLinkCoCoachUid,
  createLeague,
  ensureUserProfile,
  joinLeagueByCode,
  seedSerieA1IntoLeague,
} from './lib/futsalService';
import {
  SERIE_A1_CLUBS,
  SERIE_A1_PLAYERS,
  SERIE_A1_PRESET_CONFIG,
  SERIE_A1_SOURCE_NOTE,
} from './data/serieA1Futsal';
import {
  AppView,
  Auction,
  CREST_PRESETS,
  FUTSAL_CUSTOM_MAX_PARTICIPANTS,
  FUTSAL_SERIE_A_MAX_PARTICIPANTS,
  isCustomLeague,
  League,
  LeagueMember,
  LeagueNotification,
  Match,
  Player,
  SealedRound,
  Team,
  Transfer,
} from './types/futsal';
import { useLiveNotificationToasts } from './hooks/useNotifications';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { Modal } from './components/ui/Modal';
import { TeamCrest } from './components/ui/TeamCrest';
import { RgbColorPicker } from './components/ui/RgbColorPicker';
import { OfflineIndicator } from './components/ui/PWAInstallButton';
import { SplashLastMatch, SplashScreen } from './components/ui/SplashScreen';
import { CrestProvider } from './context/CrestContext';
import { DashboardView } from './components/views/DashboardView';
import { LeaguesView } from './components/views/LeaguesView';
import { PlayersView } from './components/views/PlayersView';
import { TeamsView } from './components/views/TeamsView';
import { MarketView } from './components/views/MarketView';
import { SealedBidsView } from './components/views/SealedBidsView';
import { ChampionshipView } from './components/views/ChampionshipView';
import { ScoringView } from './components/views/ScoringView';
import { InfermeriaView } from './components/views/InfermeriaView';
import { StatsView } from './components/views/StatsView';
import { PressRoomView } from './components/views/PressRoomView';
import { MatchLiveView } from './components/views/MatchLiveView';
import { BugReportView } from './components/views/BugReportView';
import { LiveCenterView } from './components/views/LiveCenterView';
import { SocialView } from './components/views/SocialView';
import { HallOfFameView } from './components/views/HallOfFameView';
import { AssistantView } from './components/views/AssistantView';
import { AdminCenterView } from './components/views/AdminCenterView';
import { SettingsView } from './components/views/SettingsView';
import { SmartNotification } from './types/advanced';
import { usePreferences } from './lib/preferences';
import { isAppCreator } from './lib/bugReportService';

const ACTIVE_LEAGUE_STORAGE_KEY = 'fantacreator_active_league_id';

function FantaCreatorApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [minSplashDone, setMinSplashDone] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinSplashDone(true), 1850);
    return () => window.clearTimeout(timer);
  }, []);

  const [leagues, setLeagues] = useState<League[]>([]);
  const [leaguesLoaded, setLeaguesLoaded] = useState(false);
  const [activeLeagueId, setActiveLeagueId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_LEAGUE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [activeView, setActiveView] = useState<AppView>('dashboard');

  const [members, setMembers] = useState<LeagueMember[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [smartNotifications, setSmartNotifications] = useState<SmartNotification[]>([]);
  const { prefs } = usePreferences();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [sealedRounds, setSealedRounds] = useState<SealedRound[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [notifications, setNotifications] = useState<LeagueNotification[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [uploadedCrests, setUploadedCrests] = useState<Record<string, string>>({});
  const [uploadedPlayerAvatars, setUploadedPlayerAvatars] = useState<Record<string, string>>({});

  const injuredCount = useMemo(
    () => players.filter((p) => Boolean(p.injury && p.injury.status !== 'recupero')).length,
    [players],
  );

  // Global modals
  const [newLeagueOpen, setNewLeagueOpen] = useState(false);
  const [joinLeagueOpen, setJoinLeagueOpen] = useState(false);
  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const [newLeagueForm, setNewLeagueForm] = useState({
    name: '',
    description: '',
    primaryColor: '#6554D9',
    secondaryColor: '#FFFFFF',
    logoKey: 'shield',
    maxParticipants: 8,
    initialCredits: 500,
    benchSize: 5,
    halfDurationMinutes: 60,
    doubleRoundRobin: true,
  });
  const [leaguePreset, setLeaguePreset] = useState<'custom' | 'serie_a1'>('custom');
  const [serieA1IncludeTeams, setSerieA1IncludeTeams] = useState(false);
  const [serieA1GenerateSchedule, setSerieA1GenerateSchedule] = useState(true);
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        void ensureUserProfile(fbUser).catch(() => {});
      } else {
        setLeagues([]);
        setMembers([]);
        setTeams([]);
        setPlayers([]);
        setTransfers([]);
        setAuctions([]);
        setSealedRounds([]);
        setMatches([]);
        setNotifications([]);
        setSelectedMatchId(null);
        setUploadedCrests({});
        setUploadedPlayerAvatars({});
        setLeaguesLoaded(false);
      }
    });
    return unsub;
  }, []);

  // Scoped leagues listener (strictly memberUids array-contains uid)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = 'leagues';
    const q = query(
      collection(db, path),
      where('memberUids', 'array-contains', uid),
      limit(25),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as League);
        setLeagues(list);
        setLeaguesLoaded(true);
        setActiveLeagueId((prev) => {
          if (prev && list.some((l) => l.id === prev)) return prev;
          return list[0]?.id ?? '';
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path),
    );
    return unsub;
  }, [authReady, uid]);

  // Persist active league selection locally
  useEffect(() => {
    try {
      if (activeLeagueId) localStorage.setItem(ACTIVE_LEAGUE_STORAGE_KEY, activeLeagueId);
      else localStorage.removeItem(ACTIVE_LEAGUE_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }, [activeLeagueId]);

  const activeLeague = useMemo(
    () => leagues.find((l) => l.id === activeLeagueId) ?? leagues[0] ?? null,
    [leagues, activeLeagueId],
  );

  // Live subcollection listeners for the selected league
  const selectedId = activeLeague?.id;
  useEffect(() => {
    if (!authReady || !uid || !selectedId) {
      setMembers([]);
      setTeams([]);
      setPlayers([]);
      setTransfers([]);
      setAuctions([]);
      setSealedRounds([]);
      setMatches([]);
      setNotifications([]);
      setSelectedMatchId(null);
      setUploadedCrests({});
      setUploadedPlayerAvatars({});
      return;
    }

    const base = `leagues/${selectedId}`;
    const unsubMembers = onSnapshot(
      query(collection(db, base, 'members'), limit(30)),
      (snap) => setMembers(snap.docs.map((d) => d.data() as LeagueMember)),
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/members`),
    );
    const unsubTeams = onSnapshot(
      query(collection(db, base, 'teams'), limit(30)),
      (snap) => setTeams(snap.docs.map((d) => d.data() as Team)),
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/teams`),
    );
    const unsubPlayers = onSnapshot(
      query(collection(db, base, 'players'), limit(300)),
      (snap) => setPlayers(snap.docs.map((d) => d.data() as Player)),
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/players`),
    );
    const unsubTransfers = onSnapshot(
      query(collection(db, base, 'transfers'), limit(150)),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as Transfer);
        rows.sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setTransfers(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/transfers`),
    );
    const unsubMatches = onSnapshot(
      query(collection(db, base, 'matches'), limit(200)),
      (snap) => setMatches(snap.docs.map((d) => d.data() as Match)),
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/matches`),
    );
    const unsubCrests = onSnapshot(
      query(collection(db, base, 'teamCrests'), limit(30)),
      (snap) => {
        const next: Record<string, string> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as { dataUrl?: unknown };
          if (typeof data.dataUrl === 'string') {
            next[d.id] = data.dataUrl;
          }
        });
        setUploadedCrests(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/teamCrests`),
    );
    const unsubPlayerAvatars = onSnapshot(
      query(collection(db, base, 'playerAvatars'), limit(300)),
      (snap) => {
        const next: Record<string, string> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as { dataUrl?: unknown };
          if (typeof data.dataUrl === 'string') {
            next[d.id] = data.dataUrl;
          }
        });
        setUploadedPlayerAvatars(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/playerAvatars`),
    );

    const unsubAuctions = onSnapshot(
      query(collection(db, base, 'auctions'), limit(100)),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as Auction);
        const rank = (s: Auction['status']) =>
          s === 'open' ? 0 : s === 'paused' ? 1 : 2;
        rows.sort((a, b) => {
          const ra = rank(a.status);
          const rb = rank(b.status);
          if (ra !== rb) return ra - rb;
          if (a.status === 'open') return a.endsAtMs - b.endsAtMs;
          if (a.status === 'paused') {
            return (a.pausedRemainingMs ?? 0) - (b.pausedRemainingMs ?? 0);
          }
          return b.endsAtMs - a.endsAtMs;
        });
        setAuctions(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/auctions`),
    );

    const unsubSealedRounds = onSnapshot(
      query(collection(db, base, 'sealedRounds'), limit(50)),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as SealedRound);
        const rank = (s: SealedRound['status']) =>
          s === 'resolving' ? 0 : s === 'open' ? 1 : s === 'draft' ? 2 : s === 'closed' ? 3 : 4;
        rows.sort((a, b) => {
          const ra = rank(a.status);
          const rb = rank(b.status);
          if (ra !== rb) return ra - rb;
          if (a.status === 'closed' || a.status === 'cancelled') {
            return b.endsAtMs - a.endsAtMs;
          }
          return a.endsAtMs - b.endsAtMs;
        });
        setSealedRounds(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/sealedRounds`),
    );

    const isSelectedCustom = activeLeague?.mode === 'custom';
    const unsubNotifications = isSelectedCustom
      ? onSnapshot(
          query(collection(db, base, 'notifications'), limit(30)),
          (snap) => {
            const rows = snap.docs.map((d) => d.data() as LeagueNotification);
            rows.sort((a, b) => {
              const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
              const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
              return tb - ta;
            });
            setNotifications(rows);
          },
          () => setNotifications([]),
        )
      : () => {};

    const unsubSmartNotifications = onSnapshot(
      query(collection(db, base, 'smartNotifications'), limit(25)),
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as SmartNotification)
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setSmartNotifications(rows);
      },
      () => setSmartNotifications([]),
    );

    if (!isSelectedCustom) {
      setNotifications([]);
    }

    return () => {
      unsubMembers();
      unsubTeams();
      unsubPlayers();
      unsubTransfers();
      unsubAuctions();
      unsubSealedRounds();
      unsubMatches();
      unsubCrests();
      unsubPlayerAvatars();
      unsubNotifications();
      unsubSmartNotifications();
    };
  }, [authReady, uid, selectedId, activeLeague?.mode]);

  const activeLeagueIsCustom = isCustomLeague(activeLeague);
  const { toasts, dismissToast } = useLiveNotificationToasts(notifications, activeLeagueIsCustom);

  // Auto-link co-coach UID when invited user signs into a CUSTOM league
  useEffect(() => {
    if (!user || !activeLeague || !activeLeagueIsCustom || !user.email) return;
    const emailLower = user.email.trim().toLowerCase();
    for (const t of teams) {
      const invited = (t.coCoachEmails ?? []).map((e) => e.toLowerCase()).includes(emailLower);
      const linked = (t.coCoachUids ?? []).includes(user.uid);
      if (invited && !linked) {
        void autoLinkCoCoachUid(activeLeague.id, t, user);
      }
    }
  }, [user, activeLeague, activeLeagueIsCustom, teams]);

  // Clear selected match when switching away from championship/livecenter
  useEffect(() => {
    if (activeView !== 'championship' && activeView !== 'livecenter') {
      setSelectedMatchId(null);
    }
  }, [activeView, activeLeague?.id]);

  // Redirect away from pressroom if user switches to a STANDARD league
  useEffect(() => {
    if (activeView === 'pressroom' && !activeLeagueIsCustom) {
      setActiveView('dashboard');
    }
  }, [activeView, activeLeagueIsCustom]);

  const selectedMatch = useMemo(
    () => (selectedMatchId ? matches.find((m) => m.id === selectedMatchId) ?? null : null),
    [matches, selectedMatchId],
  );

  const isAdmin = useMemo(() => {
    if (!user || !activeLeague) return false;
    if (activeLeague.ownerId === user.uid) return true;
    return members.some(
      (m) => m.uid === user.uid && (m.role === 'president' || m.role === 'admin'),
    );
  }, [user, activeLeague, members]);

  const filteredSmartNotifications = useMemo(() => {
    if (!user) return [];
    return smartNotifications.filter(
      (sn) =>
        (!sn.targetUid || sn.targetUid === user.uid) &&
        prefs.notifications[sn.category] !== false,
    );
  }, [smartNotifications, user, prefs.notifications]);

  const isCreator = useMemo(() => isAppCreator(user), [user]);

  const handleSelectLeaguePreset = (preset: 'custom' | 'serie_a1') => {
    setLeaguePreset(preset);
    if (preset === 'serie_a1') {
      setNewLeagueForm({
        name: SERIE_A1_PRESET_CONFIG.name,
        description: SERIE_A1_PRESET_CONFIG.description,
        primaryColor: SERIE_A1_PRESET_CONFIG.primaryColor,
        secondaryColor: SERIE_A1_PRESET_CONFIG.secondaryColor,
        logoKey: SERIE_A1_PRESET_CONFIG.logoKey,
        maxParticipants: SERIE_A1_PRESET_CONFIG.maxParticipants,
        initialCredits: SERIE_A1_PRESET_CONFIG.initialCredits,
        benchSize: SERIE_A1_PRESET_CONFIG.benchSize,
        halfDurationMinutes: SERIE_A1_PRESET_CONFIG.halfDurationMinutes,
        doubleRoundRobin: SERIE_A1_PRESET_CONFIG.doubleRoundRobin,
      });
    } else {
      setNewLeagueForm({
        name: '',
        description: '',
        primaryColor: '#6554D9',
        secondaryColor: '#FFFFFF',
        logoKey: 'shield',
        maxParticipants: 8,
        initialCredits: 500,
        benchSize: 5,
        halfDurationMinutes: 60,
        doubleRoundRobin: true,
      });
    }
  };

  const handleCreateLeague = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setModalSaving(true);
    setModalError('');
    try {
      const id = await createLeague(
        {
          ...newLeagueForm,
          mode: leaguePreset === 'custom' ? 'custom' : 'standard',
          maxParticipants: Math.min(
            leaguePreset === 'custom' ? FUTSAL_CUSTOM_MAX_PARTICIPANTS : FUTSAL_SERIE_A_MAX_PARTICIPANTS,
            Math.max(2, newLeagueForm.maxParticipants),
          ),
        },
        user,
      );
      if (leaguePreset === 'serie_a1') {
        await seedSerieA1IntoLeague(id, user.uid, {
          includeRealTeams: serieA1IncludeTeams,
          generateSchedule: serieA1IncludeTeams && serieA1GenerateSchedule,
          initialCredits: newLeagueForm.initialCredits,
          halfDurationMinutes: newLeagueForm.halfDurationMinutes,
          doubleRoundRobin: newLeagueForm.doubleRoundRobin,
          benchSize: newLeagueForm.benchSize,
        });
      }
      setActiveLeagueId(id);
      setNewLeagueOpen(false);
      setActiveView('dashboard');
      setLeaguePreset('custom');
      setSerieA1IncludeTeams(false);
      setSerieA1GenerateSchedule(true);
      setNewLeagueForm({
        name: '',
        description: '',
        primaryColor: '#6554D9',
        secondaryColor: '#FFFFFF',
        logoKey: 'shield',
        maxParticipants: 8,
        initialCredits: 500,
        benchSize: 5,
        halfDurationMinutes: 60,
        doubleRoundRobin: true,
      });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Impossibile creare la lega.');
    } finally {
      setModalSaving(false);
    }
  };

  const handleJoinLeague = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setModalSaving(true);
    setModalError('');
    try {
      const { leagueId } = await joinLeagueByCode(inviteCodeInput, user);
      setActiveLeagueId(leagueId);
      setInviteCodeInput('');
      setJoinLeagueOpen(false);
      setActiveView('dashboard');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Impossibile unirsi alla lega.');
    } finally {
      setModalSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const liveSplashLastMatch = useMemo<SplashLastMatch | null>(() => {
    const played = matches.filter((m) => m.status === 'played');
    if (played.length === 0) return null;
    const sorted = [...played].sort((a, b) => {
      const ta = a.playedAt ? Date.parse(a.playedAt) : 0;
      const tb = b.playedAt ? Date.parse(b.playedAt) : 0;
      if (tb !== ta) return tb - ta;
      return b.matchday - a.matchday;
    });
    const m = sorted[0];
    const hTeam = teams.find((t) => t.id === m.homeTeamId);
    const aTeam = teams.find((t) => t.id === m.awayTeamId);
    return {
      matchday: m.matchday,
      homeTeamName: hTeam?.name || m.homeTeamName,
      awayTeamName: aTeam?.name || m.awayTeamName,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      homeFantasyPoints: m.homeFantasyPoints,
      awayFantasyPoints: m.awayFantasyPoints,
      homeCrestKey: hTeam?.crestKey || 'shield',
      homePrimaryColor: hTeam?.primaryColor || '#6554D9',
      homeSecondaryColor: hTeam?.secondaryColor || '#FFFFFF',
      awayCrestKey: aTeam?.crestKey || 'shield',
      awayPrimaryColor: aTeam?.primaryColor || '#302B68',
      awaySecondaryColor: aTeam?.secondaryColor || '#FFFFFF',
      leagueName: activeLeague?.name,
    };
  }, [matches, teams, activeLeague?.name]);

  const [cachedSplashLastMatch, setCachedSplashLastMatch] = useState<SplashLastMatch | null>(() => {
    try {
      const raw = localStorage.getItem('leghe_ff_last_match_snapshot');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SplashLastMatch;
      return parsed && typeof parsed.homeTeamName === 'string' ? parsed : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!liveSplashLastMatch) return;
    setCachedSplashLastMatch(liveSplashLastMatch);
    try {
      localStorage.setItem('leghe_ff_last_match_snapshot', JSON.stringify(liveSplashLastMatch));
    } catch {
      // Ignore storage quota errors
    }
  }, [liveSplashLastMatch]);

  const splashLastMatch = liveSplashLastMatch ?? cachedSplashLastMatch;

  const isAppDataReady = authReady && (!user || leaguesLoaded);
  const isSplashActive = !minSplashDone || !isAppDataReady;

  const appContent = !authReady ? null : !user ? (
    <AuthScreen />
  ) : (
    <CrestProvider crests={uploadedCrests} playerAvatars={uploadedPlayerAvatars}>
      <AppShell
        user={user}
        leagues={leagues}
        activeLeague={activeLeague}
        activeView={activeView}
        isAdmin={isAdmin}
        isCreator={isCreator}
        injuredCount={injuredCount}
        smartNotifications={filteredSmartNotifications}
        onSelectView={setActiveView}
        onSelectLeague={(id) => setActiveLeagueId(id)}
        onSignOut={handleSignOut}
        onOpenNewLeague={() => {
          setModalError('');
          setNewLeagueOpen(true);
        }}
      >
        {!leaguesLoaded ? (
          <div className="space-y-4">
            <div className="h-36 rounded-xl bg-white border border-[var(--ff-border)] animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-white border border-[var(--ff-border)] animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {activeView === 'dashboard' && (
              <DashboardView
                user={user}
                isAdmin={isAdmin}
                league={activeLeague}
                members={members}
                teams={teams}
                players={players}
                matches={matches}
                onNavigate={setActiveView}
                onOpenNewLeague={() => {
                  setModalError('');
                  setNewLeagueOpen(true);
                }}
                onOpenJoinLeague={() => {
                  setModalError('');
                  setJoinLeagueOpen(true);
                }}
              />
            )}
            {activeView === 'leagues' && (
              <LeaguesView
                user={user}
                leagues={leagues}
                activeLeague={activeLeague}
                members={members}
                isAdmin={isAdmin}
                onSelectLeague={(id) => setActiveLeagueId(id)}
                onOpenNewLeague={() => {
                  setModalError('');
                  setNewLeagueOpen(true);
                }}
                onOpenJoinLeague={() => {
                  setModalError('');
                  setJoinLeagueOpen(true);
                }}
              />
            )}
            {activeView === 'players' && (
              <PlayersView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                isAdmin={isAdmin}
              />
            )}
            {activeView === 'teams' && (
              <TeamsView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                isAdmin={isAdmin}
              />
            )}
            {activeView === 'infirmary' && (
              <InfermeriaView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                isAdmin={isAdmin}
                onNavigate={setActiveView}
              />
            )}
            {activeView === 'market' && (
              <MarketView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                transfers={transfers}
                auctions={auctions}
                isAdmin={isAdmin}
              />
            )}
            {activeView === 'sealed' && (
              <SealedBidsView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                auctions={auctions}
                sealedRounds={sealedRounds}
                isAdmin={isAdmin}
              />
            )}
            {activeView === 'championship' && (
              selectedMatch && activeLeague ? (
                <MatchLiveView
                  user={user}
                  league={activeLeague}
                  match={selectedMatch}
                  teams={teams}
                  players={players}
                  isAdmin={isAdmin}
                  onBack={() => setSelectedMatchId(null)}
                />
              ) : (
                <ChampionshipView
                  user={user}
                  league={activeLeague}
                  teams={teams}
                  players={players}
                  matches={matches}
                  isAdmin={isAdmin}
                  onOpenMatchDetail={(m) => setSelectedMatchId(m.id)}
                />
              )
            )}
            {activeView === 'stats' && (
              <StatsView
                league={activeLeague}
                teams={teams}
                players={players}
                matches={matches}
                currentUserId={user.uid}
              />
            )}
            {activeView === 'livecenter' && (
              <LiveCenterView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                matches={matches}
                isAdmin={isAdmin}
                onOpenMatchPitch={(matchId) => {
                  setSelectedMatchId(matchId);
                  setActiveView('championship');
                }}
              />
            )}
            {activeView === 'social' && (
              <SocialView
                user={user}
                league={activeLeague}
                teams={teams}
                members={members}
                matches={matches}
                isAdmin={isAdmin}
              />
            )}
            {activeView === 'hof' && (
              <HallOfFameView
                league={activeLeague}
                teams={teams}
                players={players}
                matches={matches}
              />
            )}
            {activeView === 'assistant' && (
              <AssistantView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                matches={matches}
              />
            )}
            {activeView === 'admin' && (
              <AdminCenterView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                matches={matches}
                members={members}
                isAdmin={isAdmin}
              />
            )}
            {activeView === 'settings' && <SettingsView />}
            {activeView === 'pressroom' && activeLeagueIsCustom && (
              <PressRoomView
                user={user}
                league={activeLeague}
                teams={teams}
                players={players}
                matches={matches}
                notifications={notifications}
              />
            )}
            {activeView === 'scoring' && (
              <ScoringView league={activeLeague} isAdmin={isAdmin} />
            )}
            {activeView === 'bugs' && (
              <BugReportView user={user} league={activeLeague} />
            )}
          </>
        )}
      </AppShell>

      {/* Live Push Notification Toasts (CUSTOM leagues only) */}
      {activeLeagueIsCustom && toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-[70] flex flex-col gap-2 w-[320px] max-w-[calc(100vw-2rem)] pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto anim-toast-in bg-[#302B68] text-white border border-[#6554D9]/40 rounded-xl p-3.5 shadow-md flex items-start gap-3"
            >
              <Bell className="w-4 h-4 text-[#9388F0] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-xs leading-tight">{toast.title}</div>
                {toast.body && (
                  <p className="text-[11px] text-[#AAA5B8]/90 mt-0.5 leading-snug">{toast.body}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Chiudi notifica"
                className="text-[#9388F0] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Create New League Modal */}
      <Modal
        open={newLeagueOpen}
        onClose={() => setNewLeagueOpen(false)}
        title="Crea nuova lega Futsal"
        subtitle="Configura identità visiva, numero partecipanti, crediti e durata partita (tempo unico senza pause)."
        size="lg"
      >
        <form onSubmit={handleCreateLeague} className="space-y-5">
          {modalError && (
            <div className="px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {modalError}
            </div>
          )}

          {/* Tipo di lega: Personalizzata vs SERIE A1 CALCIO A 5 ITALIANO */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[var(--ff-text)]">
              Scegli la modalità di lega
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSelectLeaguePreset('custom')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  leaguePreset === 'custom'
                    ? 'bg-[var(--ff-surface-2)] border-[#6554D9] ring-2 ring-[#6554D9]/30'
                    : 'bg-white border-[var(--ff-border)] hover:border-[#6554D9]'
                }`}
              >
                <div className="flex items-center gap-2 font-display font-bold text-sm text-[var(--ff-text)]">
                  <Sparkles className="w-4 h-4 text-[var(--ff-link)] shrink-0" />
                  <span>Lega Personalizzata</span>
                </div>
                <p className="text-[11px] text-[var(--ff-text-muted)] mt-1 leading-snug">
                  Crea squadre e calciatori da zero con regole su misura.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectLeaguePreset('serie_a1')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  leaguePreset === 'serie_a1'
                    ? 'bg-gradient-to-br from-[#302B68] to-[#6554D9] border-[#6554D9] text-white ring-2 ring-sky-400/50 shadow-sm'
                    : 'bg-white border-[var(--ff-border)] hover:border-[#6554D9]/40 text-[var(--ff-text)]'
                }`}
              >
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <Trophy
                    className={`w-4 h-4 shrink-0 ${
                      leaguePreset === 'serie_a1' ? 'text-amber-300' : 'text-[var(--ff-link)]'
                    }`}
                  />
                  <span>SERIE A1 Calcio a 5</span>
                </div>
                <p
                  className={`text-[11px] mt-1 leading-snug ${
                    leaguePreset === 'serie_a1' ? 'text-[#AAA5B8]' : 'text-[var(--ff-text-muted)]'
                  }`}
                >
                  {SERIE_A1_CLUBS.length} squadre e {SERIE_A1_PLAYERS.length} giocatori reali (Tuttocampo).
                </p>
              </button>
            </div>

            {leaguePreset === 'serie_a1' && (
              <div className="p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[#6554D9] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[var(--ff-link)]">
                    🇮🇹 Campionato Reale · Serie A1 Futsal 2026/27
                  </div>
                  <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-[var(--ff-border)] text-[var(--ff-link)]">
                    Fonte: Tuttocampo
                  </span>
                </div>
                <p className="text-[11px] text-[#35568B] leading-relaxed">
                  {SERIE_A1_SOURCE_NOTE} Include club come Meta Catania, L84 Torino, Napoli Futsal, Feldi Eboli, Sandro Abate, Roma 1927 Futsal, Fortitudo Pomezia e altri.
                </p>

                <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-[var(--ff-border)] cursor-pointer">
                    <input
                      type="radio"
                      name="serieA1Mode"
                      checked={!serieA1IncludeTeams}
                      onChange={() => setSerieA1IncludeTeams(false)}
                      className="mt-0.5 accent-[#D9F45B]"
                    />
                    <span className="text-[11px] text-[var(--ff-text)] leading-snug">
                      <strong className="block">Solo listone giocatori</strong>
                      <span className="text-[var(--ff-text-muted)]">
                        {SERIE_A1_PLAYERS.length} svincolati pronti per asta e mercato tra amici.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-[var(--ff-border)] cursor-pointer">
                    <input
                      type="radio"
                      name="serieA1Mode"
                      checked={serieA1IncludeTeams}
                      onChange={() => setSerieA1IncludeTeams(true)}
                      className="mt-0.5 accent-[#D9F45B]"
                    />
                    <span className="text-[11px] text-[var(--ff-text)] leading-snug">
                      <strong className="block">Anche le 14 squadre reali</strong>
                      <span className="text-[var(--ff-text-muted)]">
                        Crea i 14 club con maglie ufficiali e rose complete.
                      </span>
                    </span>
                  </label>
                </div>

                {serieA1IncludeTeams && (
                  <label className="flex items-center gap-2 text-xs text-[var(--ff-text)] cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={serieA1GenerateSchedule}
                      onChange={(e) => setSerieA1GenerateSchedule(e.target.checked)}
                      className="accent-[#D9F45B]"
                    />
                    Genera automaticamente il calendario ({newLeagueForm.doubleRoundRobin ? 'andata/ritorno · 182 gare' : 'solo andata · 91 gare'})
                  </label>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
            <TeamCrest
              crestKey={newLeagueForm.logoKey}
              primaryColor={newLeagueForm.primaryColor}
              secondaryColor={newLeagueForm.secondaryColor}
              label={newLeagueForm.name || 'F5'}
              size="lg"
            />
            <div className="text-xs text-[var(--ff-text-muted)]">
              Stemma e colori personalizzati della lega. Al momento della creazione riceverai un codice invito univoco.
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Nome della lega *</label>
              <input
                type="text"
                required
                maxLength={80}
                placeholder="Es. Lega Futsal Serale"
                value={newLeagueForm.name}
                onChange={(e) => setNewLeagueForm({ ...newLeagueForm, name: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Descrizione (opzionale)</label>
              <input
                type="text"
                maxLength={400}
                placeholder="Torneo tra amici al palazzetto ogni giovedì"
                value={newLeagueForm.description}
                onChange={(e) => setNewLeagueForm({ ...newLeagueForm, description: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Partecipanti massimi (2–{leaguePreset === 'custom' ? FUTSAL_CUSTOM_MAX_PARTICIPANTS : FUTSAL_SERIE_A_MAX_PARTICIPANTS})
              </label>
              <input
                type="number"
                min={2}
                max={leaguePreset === 'custom' ? FUTSAL_CUSTOM_MAX_PARTICIPANTS : FUTSAL_SERIE_A_MAX_PARTICIPANTS}
                value={newLeagueForm.maxParticipants}
                onChange={(e) => setNewLeagueForm({ ...newLeagueForm, maxParticipants: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Crediti iniziali</label>
              <input
                type="number"
                min={50}
                max={10000}
                value={newLeagueForm.initialCredits}
                onChange={(e) => setNewLeagueForm({ ...newLeagueForm, initialCredits: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Panchina personalizzata (1–10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={newLeagueForm.benchSize}
                onChange={(e) => setNewLeagueForm({ ...newLeagueForm, benchSize: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Durata partita (tempo unico, min)</label>
              <input
                type="number"
                min={10}
                max={120}
                value={newLeagueForm.halfDurationMinutes}
                onChange={(e) => setNewLeagueForm({ ...newLeagueForm, halfDurationMinutes: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Logo lega</label>
              <select
                value={CREST_PRESETS.some((p) => p.key === newLeagueForm.logoKey) ? newLeagueForm.logoKey : 'custom'}
                onChange={(e) => setNewLeagueForm({ ...newLeagueForm, logoKey: e.target.value === 'custom' ? '' : e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              >
                {CREST_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
                <option value="custom">URL immagine</option>
              </select>
              {!CREST_PRESETS.some((p) => p.key === newLeagueForm.logoKey) && (
                <input
                  type="url"
                  placeholder="https://..."
                  value={newLeagueForm.logoKey}
                  onChange={(e) => setNewLeagueForm({ ...newLeagueForm, logoKey: e.target.value })}
                  className="mt-2 w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-xs text-[var(--ff-text)]"
                />
              )}
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2.5 text-sm text-[var(--ff-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newLeagueForm.doubleRoundRobin}
                  onChange={(e) => setNewLeagueForm({ ...newLeagueForm, doubleRoundRobin: e.target.checked })}
                  className="accent-[#D9F45B]"
                />
                Calendario andata e ritorno
              </label>
            </div>
            <RgbColorPicker
              label="Colore primario"
              value={newLeagueForm.primaryColor}
              onChange={(hex) => setNewLeagueForm({ ...newLeagueForm, primaryColor: hex })}
            />
            <RgbColorPicker
              label="Colore secondario"
              value={newLeagueForm.secondaryColor}
              onChange={(hex) => setNewLeagueForm({ ...newLeagueForm, secondaryColor: hex })}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setNewLeagueOpen(false)}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={modalSaving}
              className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {modalSaving
                ? leaguePreset === 'serie_a1'
                  ? 'Importazione Serie A1...'
                  : 'Creazione...'
                : leaguePreset === 'serie_a1'
                ? 'Crea lega Serie A1'
                : 'Crea lega'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Join League Modal */}
      <Modal
        open={joinLeagueOpen}
        onClose={() => setJoinLeagueOpen(false)}
        title="Unisciti a una lega"
        subtitle="Inserisci il codice invito fornito dall'amministratore."
        size="sm"
      >
        <form onSubmit={handleJoinLeague} className="space-y-4">
          {modalError && (
            <div className="px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {modalError}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Codice invito</label>
            <input
              type="text"
              required
              maxLength={20}
              placeholder="Es. F5-A1B2C3"
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 font-mono text-sm uppercase text-[var(--ff-text)] tracking-wider focus:outline-none focus:border-[#6554D9]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setJoinLeagueOpen(false)}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={modalSaving}
              className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {modalSaving ? 'Accesso...' : 'Entra nella lega'}
            </button>
          </div>
        </form>
      </Modal>
    </CrestProvider>
  );

  return (
    <>
      {appContent}
      <CrestProvider crests={uploadedCrests} playerAvatars={uploadedPlayerAvatars}>
        <SplashScreen
          active={isSplashActive}
          ready={isAppDataReady}
          lastMatch={splashLastMatch}
        />
      </CrestProvider>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FantaCreatorApp />
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
