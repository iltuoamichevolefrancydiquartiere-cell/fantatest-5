import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowRight, Menu, X, Check, Trophy, MapPin, Mail, Eye, EyeOff, Lock, User } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile } from '../lib/futsalService';
import {
  DEFAULT_SCORING_RULES,
  FORMATION_TEMPLATES,
  FutsalFormation,
  FutsalRole,
  FUTSAL_ROLE_COLORS,
  GENERATED_IMAGES,
  Player,
} from '../types/futsal';
import { SERIE_A1_CLUBS, SERIE_A1_PLAYERS } from '../data/serieA1Futsal';
import { FutsalCourt } from './ui/FutsalCourt';
import { TeamJersey } from './ui/TeamJersey';
import { BrandLockup } from './AppShell';

interface AuthScreenProps {
  isAuthenticated?: boolean;
  onEnterApp?: () => void;
}

const PREVIEW_PLAYERS: Player[] = [
  {
    id: 'pv-1',
    leagueId: 'preview',
    createdBy: 'preview',
    firstName: 'Portiere',
    lastName: 'POR',
    age: 26,
    role: FutsalRole.POR,
    nationality: '—',
    clubName: 'Preview',
    teamId: 'preview',
    value: 20,
    overall: 80,
    shirtNumber: 1,
    photoUrl: '',
    avatarAccent: '#E9B85B',
    stats: { matches: 0, goals: 0, assists: 0, saves: 0, penaltiesSaved: 0, cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, ownGoals: 0, mvps: 0, fantasyPoints: 0 },
    attributes: { pace: 70, shooting: 50, passing: 78, dribbling: 60, defending: 85, stamina: 78 },
  },
  {
    id: 'pv-2',
    leagueId: 'preview',
    createdBy: 'preview',
    firstName: 'Ultimo',
    lastName: 'ULT',
    age: 27,
    role: FutsalRole.ULT,
    nationality: '—',
    clubName: 'Preview',
    teamId: 'preview',
    value: 24,
    overall: 82,
    shirtNumber: 4,
    photoUrl: '',
    avatarAccent: '#8299ED',
    stats: { matches: 0, goals: 0, assists: 0, saves: 0, penaltiesSaved: 0, cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, ownGoals: 0, mvps: 0, fantasyPoints: 0 },
    attributes: { pace: 76, shooting: 72, passing: 84, dribbling: 75, defending: 86, stamina: 82 },
  },
  {
    id: 'pv-3',
    leagueId: 'preview',
    createdBy: 'preview',
    firstName: 'Laterale',
    lastName: 'LAT SX',
    age: 24,
    role: FutsalRole.LAT,
    nationality: '—',
    clubName: 'Preview',
    teamId: 'preview',
    value: 26,
    overall: 83,
    shirtNumber: 7,
    photoUrl: '',
    avatarAccent: '#9388F0',
    stats: { matches: 0, goals: 0, assists: 0, saves: 0, penaltiesSaved: 0, cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, ownGoals: 0, mvps: 0, fantasyPoints: 0 },
    attributes: { pace: 88, shooting: 78, passing: 80, dribbling: 86, defending: 68, stamina: 85 },
  },
  {
    id: 'pv-4',
    leagueId: 'preview',
    createdBy: 'preview',
    firstName: 'Universale',
    lastName: 'UNI',
    age: 25,
    role: FutsalRole.UNI,
    nationality: '—',
    clubName: 'Preview',
    teamId: 'preview',
    value: 28,
    overall: 84,
    shirtNumber: 10,
    photoUrl: '',
    avatarAccent: '#55C78A',
    stats: { matches: 0, goals: 0, assists: 0, saves: 0, penaltiesSaved: 0, cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, ownGoals: 0, mvps: 0, fantasyPoints: 0 },
    attributes: { pace: 84, shooting: 80, passing: 86, dribbling: 84, defending: 78, stamina: 88 },
  },
  {
    id: 'pv-5',
    leagueId: 'preview',
    createdBy: 'preview',
    firstName: 'Pivot',
    lastName: 'PIV',
    age: 26,
    role: FutsalRole.PIV,
    nationality: '—',
    clubName: 'Preview',
    teamId: 'preview',
    value: 27,
    overall: 84,
    shirtNumber: 9,
    photoUrl: '',
    avatarAccent: '#E66B76',
    stats: { matches: 0, goals: 0, assists: 0, saves: 0, penaltiesSaved: 0, cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, ownGoals: 0, mvps: 0, fantasyPoints: 0 },
    attributes: { pace: 80, shooting: 88, passing: 76, dribbling: 82, defending: 60, stamina: 80 },
  },
];

const PREVIEW_IDS = PREVIEW_PLAYERS.map((p) => p.id);

const TOP_SERIE_A1_STARS = [...SERIE_A1_PLAYERS]
  .sort((a, b) => b.overall - a.overall || b.value - a.value)
  .slice(0, 6);

function mapEmailAuthError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'L’accesso con email e password non è ancora attivo su Firebase. Attivalo in Firebase Console → Authentication → Sign-in method → Email/Password.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email o password non corrette. Controlla i dati e riprova.';
    case 'auth/email-already-in-use':
      return 'Esiste già un account registrato con questa email. Prova ad accedere.';
    case 'auth/weak-password':
      return 'La password deve contenere almeno 6 caratteri.';
    case 'auth/invalid-email':
      return 'Inserisci un indirizzo email valido.';
    case 'auth/too-many-requests':
      return 'Troppi tentativi ravvicinati. Attendi qualche minuto e riprova.';
    case 'auth/network-request-failed':
      return 'Errore di connessione. Verifica la rete e riprova.';
    case 'auth/unauthorized-domain':
      return `Dominio non ancora autorizzato su Firebase: ${window.location.hostname}. Aggiungilo in Firebase Console → Authentication → Settings → Authorized domains.`;
    default:
      return `Operazione non riuscita (${code || 'errore'}). Riprova tra poco.`;
  }
}

export function AuthScreen({ isAuthenticated = false, onEnterApp }: AuthScreenProps) {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');

  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailNotice, setEmailNotice] = useState('');

  const [mobileMenu, setMobileMenu] = useState(false);

  const [previewFormation, setPreviewFormation] = useState<FutsalFormation>('1-2-1');
  const [slotX, setSlotX] = useState<number[]>([...FORMATION_TEMPLATES['1-2-1'].slotX]);
  const [slotY, setSlotY] = useState<number[]>([...FORMATION_TEMPLATES['1-2-1'].slotY]);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);

  const [calcGoals, setCalcGoals] = useState(2);
  const [calcAssists, setCalcAssists] = useState(1);
  const [calcSaves, setCalcSaves] = useState(0);
  const [calcMvp, setCalcMvp] = useState(true);
  const [calcCap, setCalcCap] = useState(false);

  const previewScore = Math.round(
    (calcGoals * DEFAULT_SCORING_RULES.goal +
      calcAssists * DEFAULT_SCORING_RULES.assist +
      calcSaves * DEFAULT_SCORING_RULES.save +
      (calcMvp ? DEFAULT_SCORING_RULES.mvpBonus : 0)) *
      (calcCap ? DEFAULT_SCORING_RULES.captainMultiplier : 1) *
      100,
  ) / 100;

  const scrollToLogin = () => {
    if (isAuthenticated && onEnterApp) {
      onEnterApp();
      return;
    }
    const target = document.getElementById('accedi');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleGoogleSignIn = async () => {
    if (isAuthenticated && onEnterApp) {
      onEnterApp();
      return;
    }
    setGoogleError('');
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code ?? '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setGoogleError('Accesso annullato. Riprova per aprire la piattaforma.');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setGoogleError(
          `Dominio non ancora autorizzato su Firebase: ${window.location.hostname}. Aggiungilo in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setGoogleError('Il browser ha bloccato il popup di Google. Consenti i popup per questo sito e riprova.');
      } else {
        setGoogleError(`Accesso con Google non riuscito (${code || 'errore'}). Controlla che il dominio sia autorizzato su Firebase.`);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailNotice('');

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setEmailError('Inserisci un indirizzo email valido.');
      return;
    }
    if (password.length < 6) {
      setEmailError('La password deve contenere almeno 6 caratteri.');
      return;
    }
    if (emailMode === 'register' && trimmedName.length < 2) {
      setEmailError('Inserisci il tuo nome allenatore (almeno 2 caratteri).');
      return;
    }

    setEmailLoading(true);
    try {
      if (emailMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: trimmedName });
        await ensureUserProfile(cred.user).catch(() => {});
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (err) {
      setEmailError(mapEmailAuthError(err));
    } finally {
      setEmailLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setEmailError('');
    setEmailNotice('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setEmailError('Inserisci prima la tua email per ricevere il link di ripristino.');
      return;
    }
    setEmailLoading(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setEmailNotice('Ti abbiamo inviato un’email per reimpostare la password. Controlla anche la cartella spam.');
    } catch (err) {
      setEmailError(mapEmailAuthError(err));
    } finally {
      setEmailLoading(false);
    }
  };

  const handlePickFormation = (f: Exclude<FutsalFormation, 'custom'>) => {
    setPreviewFormation(f);
    setSlotX([...FORMATION_TEMPLATES[f].slotX]);
    setSlotY([...FORMATION_TEMPLATES[f].slotY]);
    setSelectedSlot(null);
  };

  const handleMoveSlot = (idx: number, x: number, y: number) => {
    const nextX = [...slotX];
    const nextY = [...slotY];
    nextX[idx] = x;
    nextY[idx] = y;
    setSlotX(nextX);
    setSlotY(nextY);
    setPreviewFormation('custom');
  };

  const primaryLabel = isAuthenticated ? 'Apri la piattaforma' : 'Accedi alla lega';

  return (
    <div className="min-h-screen bg-[#19172D] text-[#F5F4FC] scroll-smooth">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-[#302B68]/95 backdrop-blur-md border-b border-[#393451]">
        <div className="max-w-[1280px] mx-auto h-full px-5 lg:px-8 flex items-center justify-between gap-8">
          <a href="#top" className="inline-flex items-center gap-2.5 shrink-0" aria-label="Fantafutsal">
            <BrandLockup />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#AAA5B8]">
            <a href="#funzionalita" className="hover:text-[#F5F4FC] transition-colors whitespace-nowrap shrink-0">
              Funzionalità
            </a>
            <a href="#serie-a1" className="hover:text-[#F5F4FC] transition-colors whitespace-nowrap shrink-0">
              Serie A C5
            </a>
            <a href="#tattica" className="hover:text-[#F5F4FC] transition-colors whitespace-nowrap shrink-0">
              Tattica 5v5
            </a>
            <a href="#punteggi" className="hover:text-[#F5F4FC] transition-colors whitespace-nowrap shrink-0">
              Punteggi
            </a>
            <a href="#come-funziona" className="hover:text-[#F5F4FC] transition-colors whitespace-nowrap shrink-0">
              Come funziona
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={scrollToLogin}
              className="px-4 py-2 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] text-[#19172D] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Dashboard' : 'Accedi'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              aria-label="Apri navigazione"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-[#393451] text-[#F5F4FC] hover:bg-[#6554D9]/25 cursor-pointer transition-colors"
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="md:hidden bg-[#252344] border-b border-[#393451] px-5 py-4 flex flex-col gap-3 text-sm text-[#F5F4FC]">
            <a href="#funzionalita" onClick={() => setMobileMenu(false)} className="py-1.5 hover:text-[#D9F45B]">Funzionalità</a>
            <a href="#serie-a1" onClick={() => setMobileMenu(false)} className="py-1.5 hover:text-[#D9F45B]">Serie A C5</a>
            <a href="#tattica" onClick={() => setMobileMenu(false)} className="py-1.5 hover:text-[#D9F45B]">Tattica 5v5</a>
            <a href="#punteggi" onClick={() => setMobileMenu(false)} className="py-1.5 hover:text-[#D9F45B]">Punteggi</a>
            <a href="#come-funziona" onClick={() => setMobileMenu(false)} className="py-1.5 hover:text-[#D9F45B]">Come funziona</a>
          </div>
        )}
      </header>

      {/* Hero Section: Electric Indigo + Midnight Purple + Electric Lime CTA */}
      <section id="top" className="relative overflow-hidden bg-[#19172D] border-b border-[#393451]">
        <img
          src={GENERATED_IMAGES.heroArena}
          alt="Arena indoor di Calcio a 5 con illuminazione Electric Indigo"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#19172D] via-[#19172D]/82 to-[#302B68]/65" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#19172D]/95 via-[#19172D]/75 to-transparent" />

        <div className="relative z-10 max-w-[1280px] mx-auto px-5 lg:px-8 pt-16 pb-16 lg:pt-24 lg:pb-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#D9F45B] tracking-wide uppercase mb-4">
              <span className="w-2 h-2 rounded-full bg-[#D9F45B]" />
              Piattaforma fantasy · Esclusiva Calcio a 5
            </p>
            <h1
              className="font-display font-extrabold text-[#F5F4FC] leading-[1.06] tracking-tight mb-6"
              style={{ fontSize: 'clamp(2.35rem, 4.8vw, 4rem)', textWrap: 'balance' }}
            >
              Crea la tua lega di Futsal con regole, squadre e asta live.
            </h1>
            <p className="text-base lg:text-lg text-[#AAA5B8] leading-relaxed mb-8 max-w-xl">
              Gestisci campionati privati o la vera Serie A1 di Calcio a 5 con mercato ad asta a prezzi variabili, formazioni 1-2-1, 2-2 e 3-1, maglie storiche RGB, infermeria live e classifiche in tempo reale.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToLogin}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] text-[#19172D] text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{primaryLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#tattica"
                className="px-5 py-3.5 rounded-lg border border-[#393451] bg-[#252344]/80 hover:border-[#6554D9] text-sm font-semibold text-[#F5F4FC] transition-colors whitespace-nowrap"
              >
                Prova la lavagna 5v5
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[340px] rounded-2xl overflow-hidden border border-[#6554D9]/55 bg-[#252344] shadow-md">
              <img
                src={GENERATED_IMAGES.mascot}
                alt="Mascotte ufficiale Fantafutsal Electric Indigo"
                referrerPolicy="no-referrer"
                className="w-full h-[340px] object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#19172D] via-[#19172D]/85 to-transparent p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-extrabold text-sm text-[#F5F4FC]">Electric Indigo</div>
                    <div className="text-[11px] text-[#AAA5B8]">Nuova identità ufficiale Fantafutsal</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[#D9F45B] text-[#19172D] font-mono font-bold text-[10px]">
                    5v5
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Dual Login Section: Without Google (Email/Password) vs With Google */}
      <section id="accedi" className="scroll-mt-16 bg-[#19172D] border-b border-[#393451] py-14 lg:py-16">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8">
          <div className="max-w-xl mb-8">
            <p className="text-xs font-semibold text-[#9388F0] uppercase tracking-wider mb-2">
              Area accesso
            </p>
            <h2
              className="font-display font-extrabold text-[#F5F4FC] tracking-tight leading-tight"
              style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.2rem)', textWrap: 'balance' }}
            >
              Scegli come entrare in Fantafutsal
            </h2>
            <p className="text-sm text-[#AAA5B8] mt-2 leading-relaxed">
              Usa un account email e password oppure entra subito con Google: entrambe le modalità sincronizzano leghe, rose e risultati sul cloud.
            </p>
          </div>

          {isAuthenticated && onEnterApp ? (
            <div className="rounded-xl bg-[#252344] border border-[#393451] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div>
                <h3 className="font-display font-bold text-lg text-[#F5F4FC]">
                  Sessione già attiva
                </h3>
                <p className="text-sm text-[#AAA5B8] mt-1">
                  Sei già collegato con il tuo profilo allenatore. Apri la piattaforma per gestire leghe, formazioni e aste.
                </p>
              </div>
              <button
                type="button"
                onClick={onEnterApp}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] text-[#19172D] text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Apri la piattaforma</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="grid lg:grid-cols-2 gap-6 items-stretch">
              {/* Section 1: Without Google (Email & Password) */}
              <div className="rounded-xl bg-[#252344] border border-[#393451] p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#393451]">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#9388F0] uppercase tracking-wider mb-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        Senza Google
                      </span>
                      <h3 className="font-display font-bold text-xl text-[#F5F4FC]">
                        {emailMode === 'login' ? 'Accedi con email e password' : 'Crea un account con email'}
                      </h3>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Modalità accesso email"
                      className="inline-flex rounded-lg bg-[#19172D] border border-[#393451] p-0.5 shrink-0"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={emailMode === 'login'}
                        onClick={() => {
                          setEmailMode('login');
                          setEmailError('');
                          setEmailNotice('');
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          emailMode === 'login'
                            ? 'bg-[#6554D9] text-[#F5F4FC]'
                            : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
                        }`}
                      >
                        Accedi
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={emailMode === 'register'}
                        onClick={() => {
                          setEmailMode('register');
                          setEmailError('');
                          setEmailNotice('');
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          emailMode === 'register'
                            ? 'bg-[#6554D9] text-[#F5F4FC]'
                            : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
                        }`}
                      >
                        Registrati
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4" noValidate>
                    {emailMode === 'register' && (
                      <div>
                        <label htmlFor="auth-display-name" className="block text-xs font-semibold text-[#F5F4FC] mb-1.5">
                          Nome allenatore
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#AAA5B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-display-name"
                            type="text"
                            autoComplete="name"
                            placeholder="Es. Mister Rossi"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#19172D] border border-[#393451] focus:border-[#D9F45B] text-sm text-[#F5F4FC] placeholder:text-[#7D788F] transition-colors"
                            required
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label htmlFor="auth-email" className="block text-xs font-semibold text-[#F5F4FC] mb-1.5">
                        Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#AAA5B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-email"
                          type="email"
                          autoComplete="email"
                          placeholder="nome@esempio.it"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#19172D] border border-[#393451] focus:border-[#D9F45B] text-sm text-[#F5F4FC] placeholder:text-[#7D788F] transition-colors"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="auth-password" className="block text-xs font-semibold text-[#F5F4FC]">
                          Password
                        </label>
                        {emailMode === 'login' && (
                          <button
                            type="button"
                            onClick={handlePasswordReset}
                            disabled={emailLoading}
                            className="text-xs font-medium text-[#9388F0] hover:text-[#D9F45B] transition-colors cursor-pointer disabled:opacity-60"
                          >
                            Password dimenticata?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#AAA5B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={emailMode === 'login' ? 'current-password' : 'new-password'}
                          placeholder="Almeno 6 caratteri"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full h-11 pl-10 pr-11 rounded-lg bg-[#19172D] border border-[#393451] focus:border-[#D9F45B] text-sm text-[#F5F4FC] placeholder:text-[#7D788F] transition-colors"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Nascondi password' : 'Mostra password'}
                          className="w-10 h-10 absolute right-0.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#AAA5B8] hover:text-[#F5F4FC] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {emailError && (
                      <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-[#E66B76]/15 border border-[#E66B76]/40 text-xs text-[#F5F4FC] leading-relaxed">
                        {emailError}
                      </div>
                    )}

                    {emailNotice && (
                      <div role="status" className="px-3.5 py-2.5 rounded-lg bg-[#55C78A]/15 border border-[#55C78A]/40 text-xs text-[#F5F4FC] leading-relaxed">
                        {emailNotice}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={emailLoading}
                      className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] disabled:opacity-60 text-[#19172D] text-sm font-extrabold transition-colors cursor-pointer"
                    >
                      <span>
                        {emailLoading
                          ? emailMode === 'login'
                            ? 'Accesso in corso...'
                            : 'Creazione account...'
                          : emailMode === 'login'
                          ? 'Accedi con email'
                          : 'Registrati ora'}
                      </span>
                      {!emailLoading && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </form>
                </div>

                <p className="mt-5 pt-4 border-t border-[#393451] text-xs text-[#AAA5B8]">
                  {emailMode === 'login' ? 'Non hai ancora un account?' : 'Hai già un account Fantafutsal?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode((m) => (m === 'login' ? 'register' : 'login'));
                      setEmailError('');
                      setEmailNotice('');
                    }}
                    className="font-semibold text-[#D9F45B] hover:underline cursor-pointer"
                  >
                    {emailMode === 'login' ? 'Registrati con email' : 'Torna al login'}
                  </button>
                </p>
              </div>

              {/* Section 2: With Google */}
              <div className="rounded-xl bg-[#302B68] border border-[#393451] p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="pb-5 border-b border-[#393451]">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#D9F45B] uppercase tracking-wider mb-1.5">
                      Con Google
                    </span>
                    <h3 className="font-display font-bold text-xl text-[#F5F4FC]">
                      Accesso rapido con Google
                    </h3>
                  </div>

                  <p className="mt-5 text-sm text-[#AAA5B8] leading-relaxed">
                    Entra in un solo clic usando il tuo profilo Google esistente, senza dover creare o ricordare un’altra password.
                  </p>

                  <ul className="mt-6 space-y-3 text-sm text-[#F5F4FC]">
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#55C78A] shrink-0 mt-0.5" />
                      <span>Nessuna password aggiuntiva da gestire</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#55C78A] shrink-0 mt-0.5" />
                      <span>Nome profilo e avatar importati automaticamente</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#55C78A] shrink-0 mt-0.5" />
                      <span>Accesso sincronizzato tra smartphone e computer</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-8 space-y-3">
                  {googleError && (
                    <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-[#E66B76]/15 border border-[#E66B76]/40 text-xs text-[#F5F4FC] leading-relaxed">
                      {googleError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading}
                    className="w-full h-12 inline-flex items-center justify-center gap-3 rounded-lg bg-[#F5F4FC] hover:bg-white disabled:opacity-60 text-[#19172D] text-sm font-bold transition-colors cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                    <span>{googleLoading ? 'Connessione a Google...' : 'Continua con Google'}</span>
                  </button>

                  <p className="text-center text-[11px] text-[#AAA5B8]">
                    Autenticazione sicura gestita tramite Firebase Authentication
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Quantitative Strip */}
      <section className="bg-[#252344] border-b border-[#393451]">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="font-display font-extrabold text-3xl text-[#D9F45B] tabular-nums">5 vs 5</div>
            <div className="text-xs text-[#AAA5B8] mt-1">Titolari in campo sul parquet</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-3xl text-[#9388F0] tabular-nums">60 min</div>
            <div className="text-xs text-[#AAA5B8] mt-1">Tempo unico senza pause (configurabile)</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-3xl text-[#F5F4FC] tabular-nums">5 Ruoli</div>
            <div className="text-xs text-[#AAA5B8] mt-1">Portiere, Ultimo, Laterale, Pivot, Universale</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-3xl text-[#55C78A] tabular-nums">Asta Live</div>
            <div className="text-xs text-[#AAA5B8] mt-1">Mercato a prezzi variabili e anti-snipe</div>
          </div>
        </div>
      </section>

      {/* Capabilities Bento */}
      <section id="funzionalita" className="max-w-[1280px] mx-auto px-5 lg:px-8 py-20 lg:py-24">
        <div className="max-w-2xl mb-12">
          <h2
            className="font-display font-extrabold text-[#F5F4FC] tracking-tight leading-tight"
            style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', textWrap: 'balance' }}
          >
            Tutto quello che serve per dirigere un torneo di Calcio a 5
          </h2>
          <p className="text-sm lg:text-base text-[#AAA5B8] mt-3 leading-relaxed">
            Nessun database imposto e nessuna funzione del calcio a 11. Ogni elemento della competizione è creato e modificato dai partecipanti.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 relative rounded-xl overflow-hidden border border-[#393451] min-h-[280px] flex items-end p-8 bg-[#302B68]">
            <img
              src={GENERATED_IMAGES.ballSpotlight}
              alt="Pallone da futsal sul cerchio di centrocampo verde"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#19172D] via-[#19172D]/70 to-[#302B68]/25" />
            <div className="relative z-10 max-w-lg">
              <div className="text-xs font-semibold text-[#D9F45B] mb-2">01. Leghe private online</div>
              <h3 className="font-display font-bold text-2xl text-[#F5F4FC] mb-2">
                Invita gli amici e sincronizza ogni partita
              </h3>
              <p className="text-sm text-[#AAA5B8] leading-relaxed">
                Imposta nome, stemma, colori RGB, numero partecipanti (2–20), crediti iniziali e codice invito univoco. Ogni modifica si aggiorna in tempo reale tra tutti gli iscritti.
              </p>
            </div>
          </div>

          <div className="p-7 rounded-xl bg-[#252344] border border-[#393451] flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold text-[#9388F0] mb-2">02. Calciatori inventati</div>
              <h3 className="font-display font-bold text-xl text-[#F5F4FC] mb-2">
                Schede complete con valutazione 1–100
              </h3>
              <p className="text-sm text-[#AAA5B8] leading-relaxed">
                Crea giocatori su misura con età, nazionalità, ruolo Futsal, valore economico, volto personalizzabile e sei attributi tecnici.
              </p>
            </div>
            <div className="pt-6 text-xs font-mono font-semibold text-[#D9F45B]">
              POR · ULT · LAT · PIV · UNI
            </div>
          </div>

          <div className="p-7 rounded-xl bg-[#252344] border border-[#393451]">
            <div className="text-xs font-semibold text-[#9388F0] mb-2">03. Mercato ad asta</div>
            <h3 className="font-display font-bold text-xl text-[#F5F4FC] mb-2">
              Aste live con prezzi variabili e rilanci
            </h3>
            <p className="text-sm text-[#AAA5B8] leading-relaxed">
              Apri aste con base personalizzabile (anche da 1 cr), rilancio minimo e timer anti-snipe automatico negli ultimi 20 secondi, con storico offerte e bilancio aggiornato.
            </p>
          </div>

          <div className="p-7 rounded-xl bg-[#252344] border border-[#393451]">
            <div className="text-xs font-semibold text-[#9388F0] mb-2">04. Calendario automatico</div>
            <h3 className="font-display font-bold text-xl text-[#F5F4FC] mb-2">
              Andata, ritorno e referti con sostituzioni
            </h3>
            <p className="text-sm text-[#AAA5B8] leading-relaxed">
              Genera le giornate con un clic, registra gol, assist, parate, cartellini e cambi minuto per minuto, aggiornando subito classifica e MVP.
            </p>
          </div>

          <div className="p-7 rounded-xl bg-[#252344] border border-[#393451]">
            <div className="text-xs font-semibold text-[#9388F0] mb-2">05. Statistiche Futsal</div>
            <h3 className="font-display font-bold text-xl text-[#F5F4FC] mb-2">
              Marcatori, assist e classifica portieri
            </h3>
            <p className="text-sm text-[#AAA5B8] leading-relaxed">
              Classifiche dedicate ai bomber, ai migliori assistman, alle parate, ai clean sheet e ai premi MVP di giornata.
            </p>
          </div>

          <div className="p-7 rounded-xl bg-[#252344] border border-[#393451]">
            <div className="text-xs font-semibold text-[#E66B76] mb-2">06. Infermeria live</div>
            <h3 className="font-display font-bold text-xl text-[#F5F4FC] mb-2">
              Monitora infortuni e indisponibili
            </h3>
            <p className="text-sm text-[#AAA5B8] leading-relaxed">
              Segnala subito giocatori infortunati, in dubbio o in fase di recupero con gravità, note mediche e avvisi visibili in tutta la lega prima di schierare il quintetto.
            </p>
          </div>

          <div className="lg:col-span-2 p-7 rounded-xl bg-[#302B68] border border-[#393451] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="max-w-lg">
              <div className="text-xs font-semibold text-[#D9F45B] mb-2">07. Maglie storiche RGB &amp; App Mobile</div>
              <h3 className="font-display font-bold text-xl text-[#F5F4FC] mb-2">
                Divise iconiche personalizzabili e accesso rapido
              </h3>
              <p className="text-sm text-[#AAA5B8] leading-relaxed">
                Scegli template storici come Milan 2007, Juve 2016 e Inter 2010, modifica ogni colore dalla tavola RGB e aggiungi l’app alla schermata Home direttamente dal browser.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <TeamJersey
                kit={{
                  templateId: 'milan_2007',
                  pattern: 'stripes',
                  collar: 'vneck',
                  primaryColor: '#B91C1C',
                  secondaryColor: '#111827',
                  accentColor: '#FFFFFF',
                  numberColor: '#FFFFFF',
                  shirtNumber: 22,
                }}
                size="sm"
                view="front"
                clubLabel="MIL"
              />
              <TeamJersey
                kit={{
                  templateId: 'juve_2016',
                  pattern: 'stripes_wide',
                  collar: 'round',
                  primaryColor: '#111827',
                  secondaryColor: '#FFFFFF',
                  accentColor: '#D9F45B',
                  numberColor: '#111827',
                  shirtNumber: 10,
                }}
                size="sm"
                view="front"
                clubLabel="JUV"
              />
              <TeamJersey
                kit={{
                  templateId: 'inter_2010',
                  pattern: 'stripes',
                  collar: 'polo',
                  primaryColor: '#302B68',
                  secondaryColor: '#19172D',
                  accentColor: '#9388F0',
                  numberColor: '#FFFFFF',
                  shirtNumber: 4,
                }}
                size="sm"
                view="front"
                clubLabel="INT"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Serie A Calcio a 5 Italia Showcase */}
      <section id="serie-a1" className="bg-[#302B68] border-y border-[#393451] text-[#F5F4FC] py-20 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D9F45B] mb-3">
                <Trophy className="w-4 h-4 text-[#D9F45B]" />
                <span>Campionato reale · Stagione 2026/27 · Fonte Tuttocampo</span>
              </div>
              <h2
                className="font-display font-extrabold text-[#F5F4FC] tracking-tight leading-tight"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                Serie A1 Calcio a 5 Italia
              </h2>
              <p className="text-sm lg:text-base text-[#AAA5B8] mt-3 leading-relaxed">
                Oltre alle leghe personalizzate, puoi avviare in un clic il massimo campionato italiano di Futsal a girone unico: andata e ritorno da 26 giornate con partite ufficiali da 2×20 minuti effettivi, Play-Off Scudetto e i veri club e giocatori tratti da Tuttocampo e Divisione Calcio a 5.
              </p>
            </div>

            <button
              type="button"
              onClick={scrollToLogin}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] text-[#19172D] text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
            >
              <span>{isAuthenticated ? 'Crea lega Serie A1' : 'Gioca con la Serie A1'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 4 Numeric Highlights */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { value: `${SERIE_A1_CLUBS.length}`, label: 'Squadre iscritte (Girone Unico)' },
              { value: '26', label: 'Giornate andata e ritorno' },
              { value: '182', label: 'Partite in regular season' },
              { value: `${SERIE_A1_PLAYERS.length}`, label: 'Giocatori reali nel listone' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-[#252344] border border-[#393451] px-5 py-4"
              >
                <div className="font-display font-extrabold text-3xl text-[#D9F45B] tabular-nums">
                  {stat.value}
                </div>
                <div className="text-xs text-[#AAA5B8] mt-1">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* 14 Clubs Grid with Mini Jerseys */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-display font-bold text-lg text-[#F5F4FC]">
                Le {SERIE_A1_CLUBS.length} squadre partecipanti
              </h3>
              <span className="text-xs text-[#AAA5B8]">
                Disponibili come squadre reali complete o come listone svincolati per l&apos;asta
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {SERIE_A1_CLUBS.map((club) => (
                <div
                  key={club.id}
                  className="rounded-xl bg-[#252344] hover:border-[#6554D9] border border-[#393451] p-3 flex flex-col items-center text-center transition-colors"
                >
                  <TeamJersey
                    kit={{
                      templateId: 'custom',
                      pattern: club.kitPattern,
                      collar: club.kitCollar,
                      primaryColor: club.primaryColor,
                      secondaryColor: club.secondaryColor,
                      accentColor: club.accentColor,
                      numberColor: club.numberColor,
                      shirtNumber: 10,
                    }}
                    size="xs"
                    view="front"
                    clubLabel={club.shortName}
                  />
                  <div className="text-xs font-bold text-[#F5F4FC] leading-tight mt-2 line-clamp-2 min-h-[30px] flex items-center">
                    {club.name}
                  </div>
                  <div className="inline-flex items-center gap-1 text-[10px] text-[#AAA5B8] mt-1 truncate max-w-full">
                    <MapPin className="w-2.5 h-2.5 shrink-0 text-[#9388F0]" />
                    <span className="truncate">{club.city}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Players Strip */}
          <div className="rounded-2xl bg-[#19172D] border border-[#393451] p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-display font-bold text-base text-[#F5F4FC]">
                Top protagonisti del listone Serie A1
              </h3>
              <span className="font-mono text-[11px] text-[#9388F0]">
                Ruoli ufficiali: POR · ULT · LAT · PIV · UNI
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TOP_SERIE_A1_STARS.map((player) => (
                <div
                  key={`${player.clubId}-${player.lastName}-${player.shirtNumber}`}
                  className="rounded-xl bg-[#252344] border border-[#393451] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-lg font-mono font-bold text-[11px] text-[#19172D] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: FUTSAL_ROLE_COLORS[player.role] }}
                    >
                      {player.role}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#F5F4FC] truncate">
                        {player.firstName} {player.lastName}
                      </div>
                      <div className="text-[11px] text-[#AAA5B8] truncate">
                        {player.clubName} · {player.nationality}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display font-extrabold text-sm text-[#D9F45B] tabular-nums">
                      OVR {player.overall}
                    </div>
                    <div className="font-mono text-[10px] text-[#9388F0] tabular-nums">
                      {player.value} cr.
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 5v5 Tactical Board */}
      <section id="tattica" className="bg-[#252344] border-b border-[#393451] py-20 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#D9F45B] mb-2">Lavagna tattica interattiva</p>
              <h2
                className="font-display font-extrabold text-[#F5F4FC] tracking-tight leading-tight mb-4"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
              >
                Schiera i tuoi 5 titolari sul campo regolamentare
              </h2>
              <p className="text-sm text-[#AAA5B8] leading-relaxed mb-6">
                Prova qui sotto a cambiare modulo tra le configurazioni classiche del Calcio a 5. Clicca un cerchio per selezionarlo e poi un punto qualsiasi del campo per creare la tua tattica personalizzata.
              </p>

              <div className="flex flex-wrap gap-2">
                {(['1-2-1', '2-2', '3-1', '1-1-2', '2-1-1', '4-0'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handlePickFormation(f)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      previewFormation === f
                        ? 'bg-[#D9F45B] text-[#19172D]'
                        : 'bg-[#302C43] border border-[#393451] text-[#F5F4FC] hover:border-[#6554D9]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#393451] h-56 lg:h-64 relative">
              <img
                src={GENERATED_IMAGES.benchTactics}
                alt="Panchina di futsal con lavagna tattica e fascia da capitano"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#19172D]/90 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-xs text-[#F5F4FC]">
                Panchina personalizzabile da 1 a 10 riserve e scelta del capitano con moltiplicatore configurabile.
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="w-full max-w-[440px]">
              <FutsalCourt
                formation={previewFormation}
                slotX={slotX}
                slotY={slotY}
                starterIds={PREVIEW_IDS}
                players={PREVIEW_PLAYERS}
                captainId="pv-4"
                primaryColor="#6554D9"
                selectedSlot={selectedSlot}
                interactive
                onSelectSlot={(idx) => setSelectedSlot(selectedSlot === idx ? null : idx)}
                onMoveSlot={handleMoveSlot}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Scoring Rules Preview */}
      <section id="punteggi" className="max-w-[1280px] mx-auto px-5 lg:px-8 py-20 lg:py-24">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-[#9388F0] mb-2">Bonus e malus su misura</p>
            <h2
              className="font-display font-extrabold text-[#F5F4FC] tracking-tight leading-tight mb-4"
              style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
            >
              Un sistema di punteggi interamente modificabile
            </h2>
            <p className="text-sm text-[#AAA5B8] leading-relaxed mb-8 max-w-xl">
              Dalla dashboard della tua lega puoi cambiare il valore di ogni evento di gioco. Qui a lato trovi i valori di partenza per il Calcio a 5.
            </p>

            <div className="grid sm:grid-cols-2 gap-x-8 bg-[#252344] rounded-xl px-5 border border-[#393451]">
              {[
                ['Gol segnato', `+${DEFAULT_SCORING_RULES.goal}`, 'text-[#55C78A]'],
                ['Assist vincente', `+${DEFAULT_SCORING_RULES.assist}`, 'text-[#55C78A]'],
                ['Clean sheet portiere', `+${DEFAULT_SCORING_RULES.cleanSheetGK}`, 'text-[#55C78A]'],
                ['Parata effettuata', `+${DEFAULT_SCORING_RULES.save}`, 'text-[#55C78A]'],
                ['Rigore parato', `+${DEFAULT_SCORING_RULES.penaltySaved}`, 'text-[#55C78A]'],
                ['MVP della partita', `+${DEFAULT_SCORING_RULES.mvpBonus}`, 'text-[#D9F45B]'],
                ['Ammonizione', `${DEFAULT_SCORING_RULES.yellowCard}`, 'text-[#E9B85B]'],
                ['Espulsione diretta', `${DEFAULT_SCORING_RULES.redCard}`, 'text-[#E66B76]'],
              ].map(([label, val, colorClass]) => (
                <div key={label} className="flex items-center justify-between py-3.5 border-b border-[#393451]/80 text-sm">
                  <span className="text-[#F5F4FC]">{label}</span>
                  <span className={`font-mono font-bold tabular-nums ${colorClass}`}>{val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Score Simulator */}
          <div className="lg:col-span-5 p-6 rounded-xl bg-[#252344] border border-[#393451] space-y-5">
            <div>
              <h3 className="font-display font-bold text-[#F5F4FC] text-lg">Simula una prestazione</h3>
              <p className="text-xs text-[#AAA5B8] mt-0.5">
                Esempio di calcolo automatico FantaPunti
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#302B68] border border-[#6554D9]/55 text-center">
              <div className="text-xs text-[#AAA5B8]">Punteggio calcolato</div>
              <div className="font-display font-extrabold text-4xl text-[#D9F45B] mt-1 tabular-nums">
                {previewScore > 0 ? `+${previewScore}` : previewScore}
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#F5F4FC]">Gol segnati</span>
                <input type="number" min={0} max={20} value={calcGoals} onChange={(e) => setCalcGoals(Number(e.target.value))} className="w-16 bg-[#302C43] border border-[#393451] rounded px-2 py-1 text-right font-mono text-[#F5F4FC] tabular-nums focus:outline-none focus:border-[#6554D9]" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#F5F4FC]">Assist</span>
                <input type="number" min={0} max={20} value={calcAssists} onChange={(e) => setCalcAssists(Number(e.target.value))} className="w-16 bg-[#302C43] border border-[#393451] rounded px-2 py-1 text-right font-mono text-[#F5F4FC] tabular-nums focus:outline-none focus:border-[#6554D9]" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#F5F4FC]">Parate portiere</span>
                <input type="number" min={0} max={40} value={calcSaves} onChange={(e) => setCalcSaves(Number(e.target.value))} className="w-16 bg-[#302C43] border border-[#393451] rounded px-2 py-1 text-right font-mono text-[#F5F4FC] tabular-nums focus:outline-none focus:border-[#6554D9]" />
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[#F5F4FC]">MVP della partita (+2)</span>
                <input type="checkbox" checked={calcMvp} onChange={(e) => setCalcMvp(e.target.checked)} className="accent-[#D9F45B]" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[#F5F4FC]">Capitano ({DEFAULT_SCORING_RULES.captainMultiplier}x)</span>
                <input type="checkbox" checked={calcCap} onChange={(e) => setCalcCap(e.target.checked)} className="accent-[#D9F45B]" />
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="come-funziona" className="bg-[#252344] border-t border-[#393451] py-20">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8">
          <div className="max-w-xl mb-12">
            <h2
              className="font-display font-extrabold text-[#F5F4FC] tracking-tight"
              style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)' }}
            >
              Pronto in tre passaggi
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="pt-5 border-t-2 border-[#6554D9]">
              <div className="font-mono font-bold text-xs text-[#D9F45B] mb-3">01</div>
              <h3 className="font-display font-bold text-lg text-[#F5F4FC] mb-2">Crea la lega privata</h3>
              <p className="text-sm text-[#AAA5B8] leading-relaxed">
                Accedi con email e password oppure con Google, personalizza stemma, crediti, panchina e durata della partita (60 min senza pause), quindi condividi il codice invito con il gruppo.
              </p>
            </div>
            <div className="pt-5 border-t-2 border-[#6554D9]">
              <div className="font-mono font-bold text-xs text-[#D9F45B] mb-3">02</div>
              <h3 className="font-display font-bold text-lg text-[#F5F4FC] mb-2">Allestisci squadre e mercato ad asta</h3>
              <p className="text-sm text-[#AAA5B8] leading-relaxed">
                Disegna la maglia del club con colori RGB, aggiudicati gli svincolati alle aste live a prezzi variabili, controlla l’infermeria e schiera il quintetto sul campo interattivo.
              </p>
            </div>
            <div className="pt-5 border-t-2 border-[#6554D9]">
              <div className="font-mono font-bold text-xs text-[#D9F45B] mb-3">03</div>
              <h3 className="font-display font-bold text-lg text-[#F5F4FC] mb-2">Gioca il campionato</h3>
              <p className="text-sm text-[#AAA5B8] leading-relaxed">
                Genera andata e ritorno, inserisci i referti con sostituzioni e segui classifica, marcatori, assist, portieri e MVP in tempo reale.
              </p>
            </div>
          </div>

          {/* Closing CTA */}
          <div className="mt-16 p-8 lg:p-12 rounded-2xl bg-[#302B68] border border-[#6554D9]/55 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h3 className="font-display font-extrabold text-2xl lg:text-3xl text-[#F5F4FC]">
                Inizia la tua stagione di Futsal
              </h3>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-xs text-[#AAA5B8]">
                <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#D9F45B]" /> Salvataggio cloud</span>
                <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#D9F45B]" /> Zero pubblicità</span>
                <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#D9F45B]" /> Solo Calcio a 5</span>
              </div>
            </div>
            <button
              type="button"
              onClick={scrollToLogin}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] text-[#19172D] text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#19172D] border-t border-[#393451] text-[#AAA5B8] py-8">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="inline-flex items-center gap-2.5">
            <BrandLockup compact />
          </div>
          <div className="flex items-center gap-6">
            <a href="#funzionalita" className="hover:text-[#F5F4FC] transition-colors">Funzionalità</a>
            <a href="#serie-a1" className="hover:text-[#F5F4FC] transition-colors">Serie A C5</a>
            <a href="#tattica" className="hover:text-[#F5F4FC] transition-colors">Tattica 5v5</a>
            <a href="#punteggi" className="hover:text-[#F5F4FC] transition-colors">Punteggi</a>
            <button type="button" onClick={scrollToLogin} className="hover:text-[#F5F4FC] transition-colors cursor-pointer">
              {isAuthenticated ? 'Dashboard' : 'Accedi'}
            </button>
          </div>
          <div className="text-[#AAA5B8]">© {new Date().getFullYear()} Fantafutsal · Calcio a 5</div>
        </div>
      </footer>
    </div>
  );
}
