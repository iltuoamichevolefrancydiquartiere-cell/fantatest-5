import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Menu, X, Check, Trophy, MapPin } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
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
import { PWAInstallButton } from './ui/PWAInstallButton';
import { ThemeToggleButton } from '../context/ThemeContext';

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
    avatarAccent: '#F59E0B',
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
    avatarAccent: '#0B3B8C',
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
    avatarAccent: '#0EA5E9',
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
    avatarAccent: '#10B981',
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
    avatarAccent: '#EF4444',
    stats: { matches: 0, goals: 0, assists: 0, saves: 0, penaltiesSaved: 0, cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, ownGoals: 0, mvps: 0, fantasyPoints: 0 },
    attributes: { pace: 80, shooting: 88, passing: 76, dribbling: 82, defending: 60, stamina: 80 },
  },
];

const PREVIEW_IDS = PREVIEW_PLAYERS.map((p) => p.id);

const TOP_SERIE_A1_STARS = [...SERIE_A1_PLAYERS]
  .sort((a, b) => b.overall - a.overall || b.value - a.value)
  .slice(0, 6);

export function AuthScreen({ isAuthenticated = false, onEnterApp }: AuthScreenProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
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

  const handlePrimaryAction = async () => {
    if (isAuthenticated && onEnterApp) {
      onEnterApp();
      return;
    }
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code ?? '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setError('Accesso annullato. Riprova per aprire la piattaforma.');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setError(
          `Dominio non ancora autorizzato su Firebase: ${window.location.hostname}. Aggiungilo in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setError('Il browser ha bloccato il popup di Google. Consenti i popup per questo sito e riprova.');
      } else {
        setError(`Accesso con Google non riuscito (${code || 'errore'}). Controlla che il dominio sia autorizzato su Firebase.`);
      }
    } finally {
      setLoading(false);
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

  const primaryLabel = isAuthenticated
    ? 'Apri la piattaforma'
    : loading
    ? 'Connessione...'
    : 'Accedi con Google';

  return (
    <div className="min-h-screen bg-[#EDF5FF] text-[#0B2A5B] scroll-smooth">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-sky-200">
        <div className="max-w-[1280px] mx-auto h-full px-5 lg:px-8 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 font-display font-extrabold text-lg lg:text-xl tracking-tight text-[#0B3B8C] whitespace-nowrap shrink-0"
          >
            <img
              src={GENERATED_IMAGES.emblem}
              alt="LEGHE FANTAFUTSAL™"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover bg-[#0B2A5B] border border-sky-200 shadow-xs shrink-0"
            />
            <span>
              LEGHE <span className="text-[#0EA5E9]">FANTAFUTSAL™</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#2D4A7C]">
            <a href="#funzionalita" className="hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0">
              Funzionalità
            </a>
            <a href="#serie-a1" className="hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0">
              Serie A C5
            </a>
            <a href="#tattica" className="hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0">
              Tattica 5v5
            </a>
            <a href="#punteggi" className="hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0">
              Punteggi
            </a>
            <a href="#come-funziona" className="hover:text-[#0B3B8C] transition-colors whitespace-nowrap shrink-0">
              Come funziona
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggleButton variant="icon" />
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Dashboard' : 'Accedi'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              aria-label="Apri navigazione"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-sky-200 text-[#0B3B8C] cursor-pointer"
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="md:hidden bg-white border-b border-sky-200 px-5 py-4 flex flex-col gap-3 text-sm text-[#0B2F6B]">
            <a href="#funzionalita" onClick={() => setMobileMenu(false)} className="py-1.5">Funzionalità</a>
            <a href="#serie-a1" onClick={() => setMobileMenu(false)} className="py-1.5">Serie A C5</a>
            <a href="#tattica" onClick={() => setMobileMenu(false)} className="py-1.5">Tattica 5v5</a>
            <a href="#punteggi" onClick={() => setMobileMenu(false)} className="py-1.5">Punteggi</a>
            <a href="#come-funziona" onClick={() => setMobileMenu(false)} className="py-1.5">Come funziona</a>
          </div>
        )}
      </header>

      {/* Hero Section: Royal Blue + Azzurro gradient over arena */}
      <section id="top" className="relative overflow-hidden bg-[#0B3B8C]">
        <img
          src={GENERATED_IMAGES.heroArena}
          alt="Palazzetto indoor per il Calcio a 5 illuminato in blu e azzurro"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#082452] via-[#0B3B8C]/78 to-[#0EA5E9]/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#082452]/95 via-[#0B3B8C]/75 to-transparent" />

        <div className="relative z-10 max-w-[1280px] mx-auto px-5 lg:px-8 pt-20 pb-16 lg:pt-28 lg:pb-24">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-sky-300 mb-4">
              Piattaforma fantacalcio · Esclusiva Calcio a 5
            </p>
            <h1
              className="font-display font-extrabold text-white leading-[1.06] tracking-tight mb-6"
              style={{ fontSize: 'clamp(2.35rem, 4.8vw, 4rem)', textWrap: 'balance' }}
            >
              Crea la tua lega di Futsal con regole, squadre e giocatori inventati.
            </h1>
            <p className="text-base lg:text-lg text-sky-100 leading-relaxed mb-8 max-w-xl">
              Gestisci campionati privati o la vera Serie A1 di Calcio a 5 con mercato ad asta a prezzi variabili, formazioni 1-2-1, 2-2 e 3-1, maglie storiche RGB, infermeria live e classifiche in tempo reale.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={loading}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-white hover:bg-sky-50 disabled:opacity-60 text-[#0B3B8C] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{primaryLabel}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
              <a
                href="#tattica"
                className="px-5 py-3.5 text-sm font-medium text-white hover:text-sky-200 underline underline-offset-4 decoration-sky-300/70 transition-colors whitespace-nowrap"
              >
                Prova la lavagna 5v5
              </a>
            </div>

            {error && (
              <div className="mt-5 max-w-md px-4 py-3 rounded-lg bg-red-500/20 border border-red-300/40 text-xs text-white">
                {error}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Quantitative Strip */}
      <section className="bg-white border-b border-sky-200">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="font-display font-extrabold text-3xl text-[#0B3B8C] tabular-nums">5 vs 5</div>
            <div className="text-xs text-[#5574A6] mt-1">Titolari in campo sul parquet</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-3xl text-[#0EA5E9] tabular-nums">60 min</div>
            <div className="text-xs text-[#5574A6] mt-1">Tempo unico senza pause (configurabile)</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-3xl text-[#0B3B8C] tabular-nums">5 Ruoli</div>
            <div className="text-xs text-[#5574A6] mt-1">Portiere, Ultimo, Laterale, Pivot, Universale</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-3xl text-[#0EA5E9] tabular-nums">Asta Live</div>
            <div className="text-xs text-[#5574A6] mt-1">Mercato a prezzi variabili e anti-snipe</div>
          </div>
        </div>
      </section>

      {/* Capabilities Bento */}
      <section id="funzionalita" className="max-w-[1280px] mx-auto px-5 lg:px-8 py-20 lg:py-24">
        <div className="max-w-2xl mb-12">
          <h2
            className="font-display font-extrabold text-[#0B2F6B] tracking-tight leading-tight"
            style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', textWrap: 'balance' }}
          >
            Tutto quello che serve per dirigere un torneo di Calcio a 5
          </h2>
          <p className="text-sm lg:text-base text-[#4A6797] mt-3 leading-relaxed">
            Nessun database imposto e nessuna funzione del calcio a 11. Ogni elemento della competizione è creato e modificato dai partecipanti.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 relative rounded-xl overflow-hidden border border-[#124FB5]/30 min-h-[280px] flex items-end p-8 bg-[#0B3B8C]">
            <img
              src={GENERATED_IMAGES.ballSpotlight}
              alt="Pallone da futsal sul cerchio di centrocampo blu"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-60"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#082452] via-[#0B3B8C]/70 to-[#0EA5E9]/20" />
            <div className="relative z-10 max-w-lg">
              <div className="text-xs font-semibold text-sky-300 mb-2">01. Leghe private online</div>
              <h3 className="font-display font-bold text-2xl text-white mb-2">
                Invita gli amici e sincronizza ogni partita
              </h3>
              <p className="text-sm text-sky-100 leading-relaxed">
                Imposta nome, stemma, colori RGB, numero partecipanti (2–20), crediti iniziali e codice invito univoco. Ogni modifica si aggiorna in tempo reale tra tutti gli iscritti.
              </p>
            </div>
          </div>

          <div className="p-7 rounded-xl bg-white border border-sky-200 shadow-xs flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold text-[#0EA5E9] mb-2">02. Calciatori inventati</div>
              <h3 className="font-display font-bold text-xl text-[#0B2F6B] mb-2">
                Schede complete con valutazione 1–100
              </h3>
              <p className="text-sm text-[#4A6797] leading-relaxed">
                Crea giocatori su misura con età, nazionalità, ruolo Futsal, valore economico, volto personalizzabile e sei attributi tecnici.
              </p>
            </div>
            <div className="pt-6 text-xs font-mono font-semibold text-[#0B3B8C]">
              POR · ULT · LAT · PIV · UNI
            </div>
          </div>

          <div className="p-7 rounded-xl bg-white border border-sky-200 shadow-xs">
            <div className="text-xs font-semibold text-[#0EA5E9] mb-2">03. Mercato ad asta</div>
            <h3 className="font-display font-bold text-xl text-[#0B2F6B] mb-2">
              Aste live con prezzi variabili e rilanci
            </h3>
            <p className="text-sm text-[#4A6797] leading-relaxed">
              Apri aste con base personalizzabile (anche da 1 cr), rilancio minimo e timer anti-snipe automatico negli ultimi 20 secondi, con storico offerte e bilancio aggiornato.
            </p>
          </div>

          <div className="p-7 rounded-xl bg-white border border-sky-200 shadow-xs">
            <div className="text-xs font-semibold text-[#0EA5E9] mb-2">04. Calendario automatico</div>
            <h3 className="font-display font-bold text-xl text-[#0B2F6B] mb-2">
              Andata, ritorno e referti con sostituzioni
            </h3>
            <p className="text-sm text-[#4A6797] leading-relaxed">
              Genera le giornate con un clic, registra gol, assist, parate, cartellini e cambi minuto per minuto, aggiornando subito classifica e MVP.
            </p>
          </div>

          <div className="p-7 rounded-xl bg-white border border-sky-200 shadow-xs">
            <div className="text-xs font-semibold text-[#0EA5E9] mb-2">05. Statistiche Futsal</div>
            <h3 className="font-display font-bold text-xl text-[#0B2F6B] mb-2">
              Marcatori, assist e classifica portieri
            </h3>
            <p className="text-sm text-[#4A6797] leading-relaxed">
              Classifiche dedicate ai bomber, ai migliori assistman, alle parate, ai clean sheet e ai premi MVP di giornata.
            </p>
          </div>

          <div className="p-7 rounded-xl bg-white border border-sky-200 shadow-xs">
            <div className="text-xs font-semibold text-red-500 mb-2">06. Infermeria live</div>
            <h3 className="font-display font-bold text-xl text-[#0B2F6B] mb-2">
              Monitora infortuni e indisponibili
            </h3>
            <p className="text-sm text-[#4A6797] leading-relaxed">
              Segnala subito giocatori infortunati, in dubbio o in fase di recupero con gravità, note mediche e avvisi visibili in tutta la lega prima di schierare il quintetto.
            </p>
          </div>

          <div className="lg:col-span-2 p-7 rounded-xl bg-gradient-to-br from-[#F4F9FF] via-white to-sky-50 border border-sky-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="max-w-lg">
              <div className="text-xs font-semibold text-[#0B3B8C] mb-2">07. Maglie storiche RGB &amp; App Mobile</div>
              <h3 className="font-display font-bold text-xl text-[#0B2F6B] mb-2">
                Divise iconiche personalizzabili e accesso rapido
              </h3>
              <p className="text-sm text-[#4A6797] leading-relaxed">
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
                  accentColor: '#FACC15',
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
                  primaryColor: '#0B3B8C',
                  secondaryColor: '#0F172A',
                  accentColor: '#38BDF8',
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
      <section id="serie-a1" className="bg-gradient-to-b from-[#082452] via-[#0B3B8C] to-[#0E4AB3] text-white py-20 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-300 mb-3">
                <Trophy className="w-4 h-4 text-amber-300" />
                <span>Campionato reale · Stagione 2026/27 · Fonte Tuttocampo</span>
              </div>
              <h2
                className="font-display font-extrabold text-white tracking-tight leading-tight"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                Serie A1 Calcio a 5 Italia
              </h2>
              <p className="text-sm lg:text-base text-sky-100/90 mt-3 leading-relaxed">
                Oltre alle leghe personalizzate, puoi avviare in un clic il massimo campionato italiano di Futsal a girone unico: andata e ritorno da 26 giornate con partite ufficiali da 2×20 minuti effettivi, Play-Off Scudetto e i veri club e giocatori tratti da Tuttocampo e Divisione Calcio a 5.
              </p>
            </div>

            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-white hover:bg-sky-50 disabled:opacity-60 text-[#0B3B8C] text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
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
                className="rounded-xl bg-white/10 border border-white/15 px-5 py-4 backdrop-blur-xs"
              >
                <div className="font-display font-extrabold text-3xl text-white tabular-nums">
                  {stat.value}
                </div>
                <div className="text-xs text-sky-200 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* 14 Clubs Grid with Mini Jerseys */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-display font-bold text-lg text-white">
                Le {SERIE_A1_CLUBS.length} squadre partecipanti
              </h3>
              <span className="text-xs text-sky-200">
                Disponibili come squadre reali complete o come listone svincolati per l&apos;asta
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {SERIE_A1_CLUBS.map((club) => (
                <div
                  key={club.id}
                  className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 flex flex-col items-center text-center transition-colors"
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
                  <div className="text-xs font-bold text-white leading-tight mt-2 line-clamp-2 min-h-[30px] flex items-center">
                    {club.name}
                  </div>
                  <div className="inline-flex items-center gap-1 text-[10px] text-sky-200/85 mt-1 truncate max-w-full">
                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{club.city}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Players Strip */}
          <div className="rounded-2xl bg-[#04142E]/70 border border-white/12 p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-display font-bold text-base text-white">
                Top protagonisti del listone Serie A1
              </h3>
              <span className="font-mono text-[11px] text-sky-300">
                Ruoli ufficiali: POR · ULT · LAT · PIV · UNI
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TOP_SERIE_A1_STARS.map((player) => (
                <div
                  key={`${player.clubId}-${player.lastName}-${player.shirtNumber}`}
                  className="rounded-xl bg-white/8 border border-white/12 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-lg font-mono font-bold text-[11px] text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: FUTSAL_ROLE_COLORS[player.role] }}
                    >
                      {player.role}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {player.firstName} {player.lastName}
                      </div>
                      <div className="text-[11px] text-sky-200/85 truncate">
                        {player.clubName} · {player.nationality}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display font-extrabold text-sm text-white tabular-nums">
                      OVR {player.overall}
                    </div>
                    <div className="font-mono text-[10px] text-sky-300 tabular-nums">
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
      <section id="tattica" className="bg-white border-y border-sky-200 py-20 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#0EA5E9] mb-2">Lavagna tattica interattiva</p>
              <h2
                className="font-display font-extrabold text-[#0B2F6B] tracking-tight leading-tight mb-4"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
              >
                Schiera i tuoi 5 titolari sul campo regolamentare
              </h2>
              <p className="text-sm text-[#4A6797] leading-relaxed mb-6">
                Prova qui sotto a cambiare modulo tra le configurazioni classiche del Calcio a 5. Clicca un cerchio per selezionarlo e poi un punto qualsiasi del parquet per creare la tua tattica personalizzata.
              </p>

              <div className="flex flex-wrap gap-2">
                {(['1-2-1', '2-2', '3-1', '1-1-2', '2-1-1', '4-0'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handlePickFormation(f)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      previewFormation === f
                        ? 'bg-[#0EA5E9] text-white'
                        : 'bg-[#F0F7FF] border border-sky-200 text-[#0B3B8C] hover:bg-sky-100'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-sky-200 h-56 lg:h-64 relative">
              <img
                src={GENERATED_IMAGES.benchTactics}
                alt="Panchina di futsal con lavagna tattica e fascia da capitano"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#082452]/80 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-xs text-white">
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
                primaryColor="#0EA5E9"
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
            <p className="text-xs font-semibold text-[#0EA5E9] mb-2">Bonus e malus su misura</p>
            <h2
              className="font-display font-extrabold text-[#0B2F6B] tracking-tight leading-tight mb-4"
              style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', textWrap: 'balance' }}
            >
              Un sistema di punteggi interamente modificabile
            </h2>
            <p className="text-sm text-[#4A6797] leading-relaxed mb-8 max-w-xl">
              Dalla dashboard della tua lega puoi cambiare il valore di ogni evento di gioco. Qui a lato trovi i valori di partenza per il Calcio a 5.
            </p>

            <div className="grid sm:grid-cols-2 gap-x-8 border-t border-sky-200 bg-white rounded-xl px-5 border shadow-xs">
              {[
                ['Gol segnato', `+${DEFAULT_SCORING_RULES.goal}`, 'text-emerald-700'],
                ['Assist vincente', `+${DEFAULT_SCORING_RULES.assist}`, 'text-emerald-700'],
                ['Clean sheet portiere', `+${DEFAULT_SCORING_RULES.cleanSheetGK}`, 'text-emerald-700'],
                ['Parata effettuata', `+${DEFAULT_SCORING_RULES.save}`, 'text-emerald-700'],
                ['Rigore parato', `+${DEFAULT_SCORING_RULES.penaltySaved}`, 'text-emerald-700'],
                ['MVP della partita', `+${DEFAULT_SCORING_RULES.mvpBonus}`, 'text-[#0EA5E9]'],
                ['Ammonizione', `${DEFAULT_SCORING_RULES.yellowCard}`, 'text-amber-700'],
                ['Espulsione diretta', `${DEFAULT_SCORING_RULES.redCard}`, 'text-red-600'],
              ].map(([label, val, colorClass]) => (
                <div key={label} className="flex items-center justify-between py-3.5 border-b border-sky-100 text-sm">
                  <span className="text-[#2D4A7C]">{label}</span>
                  <span className={`font-mono font-bold tabular-nums ${colorClass}`}>{val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Score Simulator */}
          <div className="lg:col-span-5 p-6 rounded-xl bg-white border border-sky-200 shadow-xs space-y-5">
            <div>
              <h3 className="font-display font-bold text-[#0B2F6B] text-lg">Simula una prestazione</h3>
              <p className="text-xs text-[#5574A6] mt-0.5">
                Esempio di calcolo automatico FantaPunti
              </p>
            </div>

            <div className="p-4 rounded-xl bg-gradient-to-r from-[#0B3B8C] to-[#0EA5E9] text-center">
              <div className="text-xs text-sky-100">Punteggio calcolato</div>
              <div className="font-display font-extrabold text-4xl text-white mt-1 tabular-nums">
                {previewScore > 0 ? `+${previewScore}` : previewScore}
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#2D4A7C]">Gol segnati</span>
                <input type="number" min={0} max={20} value={calcGoals} onChange={(e) => setCalcGoals(Number(e.target.value))} className="w-16 bg-[#F4F9FF] border border-sky-200 rounded px-2 py-1 text-right font-mono text-[#0B2A5B] tabular-nums" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#2D4A7C]">Assist</span>
                <input type="number" min={0} max={20} value={calcAssists} onChange={(e) => setCalcAssists(Number(e.target.value))} className="w-16 bg-[#F4F9FF] border border-sky-200 rounded px-2 py-1 text-right font-mono text-[#0B2A5B] tabular-nums" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#2D4A7C]">Parate portiere</span>
                <input type="number" min={0} max={40} value={calcSaves} onChange={(e) => setCalcSaves(Number(e.target.value))} className="w-16 bg-[#F4F9FF] border border-sky-200 rounded px-2 py-1 text-right font-mono text-[#0B2A5B] tabular-nums" />
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[#2D4A7C]">MVP della partita (+2)</span>
                <input type="checkbox" checked={calcMvp} onChange={(e) => setCalcMvp(e.target.checked)} className="accent-[#0EA5E9]" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[#2D4A7C]">Capitano ({DEFAULT_SCORING_RULES.captainMultiplier}x)</span>
                <input type="checkbox" checked={calcCap} onChange={(e) => setCalcCap(e.target.checked)} className="accent-[#0EA5E9]" />
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="come-funziona" className="bg-white border-t border-sky-200 py-20">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8">
          <div className="max-w-xl mb-12">
            <h2
              className="font-display font-extrabold text-[#0B2F6B] tracking-tight"
              style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)' }}
            >
              Pronto in tre passaggi
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="pt-5 border-t-2 border-sky-200">
              <div className="font-mono font-bold text-xs text-[#0EA5E9] mb-3">01</div>
              <h3 className="font-display font-bold text-lg text-[#0B2F6B] mb-2">Crea la lega privata</h3>
              <p className="text-sm text-[#4A6797] leading-relaxed">
                Accedi con Google, personalizza stemma, crediti, panchina e durata della partita (60 min senza pause), quindi condividi il codice invito con il gruppo.
              </p>
            </div>
            <div className="pt-5 border-t-2 border-sky-200">
              <div className="font-mono font-bold text-xs text-[#0EA5E9] mb-3">02</div>
              <h3 className="font-display font-bold text-lg text-[#0B2F6B] mb-2">Allestisci squadre e mercato ad asta</h3>
              <p className="text-sm text-[#4A6797] leading-relaxed">
                Disegna la maglia del club con colori RGB, aggiudicati gli svincolati alle aste live a prezzi variabili, controlla l’infermeria e schiera il quintetto sul campo interattivo.
              </p>
            </div>
            <div className="pt-5 border-t-2 border-sky-200">
              <div className="font-mono font-bold text-xs text-[#0EA5E9] mb-3">03</div>
              <h3 className="font-display font-bold text-lg text-[#0B2F6B] mb-2">Gioca il campionato</h3>
              <p className="text-sm text-[#4A6797] leading-relaxed">
                Genera andata e ritorno, inserisci i referti con sostituzioni e segui classifica, marcatori, assist, portieri e MVP in tempo reale.
              </p>
            </div>
          </div>

          {/* Closing CTA */}
          <div className="mt-16 p-8 lg:p-12 rounded-2xl bg-gradient-to-r from-[#082452] via-[#0B3B8C] to-[#0EA5E9] flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h3 className="font-display font-extrabold text-2xl lg:text-3xl text-white">
                Inizia la tua stagione di Futsal
              </h3>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-xs text-sky-100">
                <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-sky-300" /> Salvataggio cloud</span>
                <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-sky-300" /> Zero pubblicità</span>
                <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-sky-300" /> Solo Calcio a 5</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-white hover:bg-sky-50 disabled:opacity-60 text-[#0B3B8C] text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{primaryLabel}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#082452] text-sky-100 py-8">
        <div className="max-w-[1280px] mx-auto px-5 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="inline-flex items-center gap-2.5 font-display font-bold text-sm text-white">
            <img
              src={GENERATED_IMAGES.emblem}
              alt="LEGHE FANTAFUTSAL™"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover bg-[#0B2A5B] border border-sky-300/35 shrink-0"
            />
            <span>
              LEGHE <span className="text-sky-300">FANTAFUTSAL™</span>
            </span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#funzionalita" className="hover:text-white transition-colors">Funzionalità</a>
            <a href="#serie-a1" className="hover:text-white transition-colors">Serie A C5</a>
            <a href="#tattica" className="hover:text-white transition-colors">Tattica 5v5</a>
            <a href="#punteggi" className="hover:text-white transition-colors">Punteggi</a>
            <button type="button" onClick={handlePrimaryAction} className="hover:text-white transition-colors cursor-pointer">
              {isAuthenticated ? 'Dashboard' : 'Accedi'}
            </button>
          </div>
          <div className="text-sky-200/80">© {new Date().getFullYear()} LEGHE FANTAFUTSAL™ · Calcio a 5</div>
        </div>
      </footer>
    </div>
  );
}
