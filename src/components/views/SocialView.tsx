import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BarChart2,
  Flame,
  Image as ImageIcon,
  Megaphone,
  MessageSquare,
  Pin,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  createLeaguePoll,
  sendChatMessage,
  toggleMessageReaction,
  voteLeaguePoll,
} from '../../lib/advancedService';
import { generateBanterLine } from '../../lib/advancedAnalytics';
import { usePreferences } from '../../lib/preferences';
import { playSoundCue } from '../../lib/soundEffects';
import {
  ChatMessage,
  DEFAULT_ADVANCED_CONFIG,
  LeaguePoll,
} from '../../types/advanced';
import {
  isSafeHttpUrl,
  League,
  LeagueMember,
  Match,
  Team,
} from '../../types/futsal';
import { TeamCrest } from '../ui/TeamCrest';

interface SocialViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  members: LeagueMember[];
  matches: Match[];
  isAdmin: boolean;
}

type SocialTab = 'general' | 'board' | 'dm' | 'polls' | 'coaches';
const QUICK_EMOJIS = ['🔥', '👏', '😂', '⚽', '🧱', '👑'];

function makeDmChannelKey(uidA: string, uidB: string): string {
  const [first, second] = [uidA, uidB].sort();
  return `dm:${first}_${second}`;
}

export function SocialView({
  user,
  league,
  teams,
  members,
  matches,
  isAdmin,
}: SocialViewProps) {
  const { prefs } = usePreferences();
  const [tab, setTab] = useState<SocialTab>('general');
  const [selectedDmUid, setSelectedDmUid] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [polls, setPolls] = useState<LeaguePoll[]>([]);
  const [text, setText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [showMediaInput, setShowMediaInput] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Poll form
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '', '']);

  const advConfig = {
    ...DEFAULT_ADVANCED_CONFIG,
    ...(league?.advancedConfig ?? {}),
  };
  const banterActive = prefs.banterEnabled && advConfig.banterEnabled;

  const myTeam = useMemo(
    () => teams.find((t) => t.ownerId === user.uid) ?? null,
    [teams, user.uid],
  );

  const otherMembers = useMemo(
    () => members.filter((m) => m.uid !== user.uid),
    [members, user.uid],
  );

  useEffect(() => {
    if (!selectedDmUid && otherMembers.length > 0) {
      setSelectedDmUid(otherMembers[0].uid);
    }
  }, [otherMembers, selectedDmUid]);

  const activeChannelKey = useMemo(() => {
    if (tab === 'board') return 'board';
    if (tab === 'dm' && selectedDmUid) return makeDmChannelKey(user.uid, selectedDmUid);
    return 'general';
  }, [tab, selectedDmUid, user.uid]);

  useEffect(() => {
    if (!league || (tab !== 'general' && tab !== 'board' && tab !== 'dm')) {
      setMessages([]);
      return;
    }
    if (tab === 'dm' && !selectedDmUid) {
      setMessages([]);
      return;
    }
    const path = `leagues/${league.id}/chatMessages`;
    const q = query(
      collection(db, path),
      where('channelKey', '==', activeChannelKey),
      limit(60),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ChatMessage)
          .filter((m) => banterActive || !m.isBanter)
          .sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            const at = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
            const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
            return at - bt;
          });
        setMessages(list);
      },
      (err) => {
        console.warn('Errore chat:', err);
        setMessages([]);
      },
    );
    return () => unsub();
  }, [league?.id, tab, activeChannelKey, selectedDmUid, banterActive]);

  useEffect(() => {
    if (!league || tab !== 'polls') return;
    const path = `leagues/${league.id}/polls`;
    const q = query(collection(db, path), limit(25));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPolls(snap.docs.map((d) => d.data() as LeaguePoll));
      },
      (err) => {
        console.warn('Errore sondaggi:', err);
        setPolls([]);
      },
    );
    return () => unsub();
  }, [league?.id, tab]);

  if (!league) {
    return (
      <div className="p-10 rounded-2xl bg-white border border-[var(--ff-border)] text-center space-y-2 shadow-xs">
        <MessageSquare className="w-9 h-9 text-[var(--ff-link)] mx-auto" />
        <h2 className="font-display font-bold text-lg text-[var(--ff-text)]">
          Seleziona o crea una lega
        </h2>
        <p className="text-sm text-[var(--ff-text-muted)]">
          La community, i sondaggi e i messaggi privati sono legati alla lega attiva.
        </p>
      </div>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (mediaUrl.trim() && !isSafeHttpUrl(mediaUrl.trim())) {
      setError('Inserisci solo URL http o https validi per immagini/GIF.');
      return;
    }
    setSending(true);
    try {
      await sendChatMessage({
        leagueId: league.id,
        channelKey: activeChannelKey,
        user,
        senderTeamName: myTeam?.name || '',
        text,
        mediaUrl: mediaUrl.trim(),
      });
      setText('');
      setMediaUrl('');
      setShowMediaInput(false);
      playSoundCue('click', prefs.soundEffects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invio messaggio non riuscito.');
    } finally {
      setSending(false);
    }
  };

  const handleSendBanter = async () => {
    const latestPlayed = [...matches]
      .filter((m) => m.status === 'played')
      .sort((a, b) => b.matchday - a.matchday)[0];
    if (!latestPlayed) {
      setError('Nessuna partita giocata su cui generare uno sfottò automatico.');
      return;
    }
    const line = generateBanterLine(latestPlayed);
    if (!line) return;
    setSending(true);
    setError('');
    try {
      await sendChatMessage({
        leagueId: league.id,
        channelKey: 'general',
        user,
        senderTeamName: 'Sfottò Arena',
        text: line,
        isBanter: true,
      });
      playSoundCue('notify', prefs.soundEffects);
      setNotice('Sfottò pubblicato in chat generale!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore pubblicazione sfottò.');
    } finally {
      setSending(false);
    }
  };

  const handleTogglePin = async (m: ChatMessage) => {
    if (!isAdmin) return;
    const path = `leagues/${league.id}/chatMessages/${m.id}`;
    try {
      await updateDoc(doc(db, path), { pinned: !m.pinned });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await createLeaguePoll({
        leagueId: league.id,
        question: pollQuestion,
        options: pollOptions,
        user,
      });
      setPollQuestion('');
      setPollOptions(['', '', '']);
      setNotice('Sondaggio creato!');
      playSoundCue('notify', prefs.soundEffects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile creare il sondaggio.');
    }
  };

  const isChatTab = tab === 'general' || tab === 'board' || tab === 'dm';

  return (
    <div className="space-y-5">
      {/* Header Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#252344] border border-[#6554D9]/18 rounded-2xl overflow-x-auto">
          {(
            [
              { id: 'general', label: 'Chat Generale', icon: MessageSquare },
              { id: 'board', label: 'Bacheca', icon: Megaphone },
              { id: 'dm', label: 'Messaggi Privati', icon: Send },
              { id: 'polls', label: 'Sondaggi', icon: BarChart2 },
              { id: 'coaches', label: 'Profili Coach', icon: Users },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-[#D9F45B] text-[#19172D] font-bold'
                    : 'text-[var(--ff-text-muted)] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'general' && banterActive && (
          <button
            type="button"
            disabled={sending}
            onClick={() => void handleSendBanter()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[var(--ff-text)] text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Flame className="w-3.5 h-3.5" />
            Lancia sfottò ultima gara
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {/* Chat / Board / DM */}
      {isChatTab && (
        <div className="bg-white border border-[var(--ff-border)] rounded-2xl shadow-xs overflow-hidden flex flex-col">
          {tab === 'dm' && (
            <div className="p-3.5 bg-[var(--ff-surface-2)] border-b border-[var(--ff-border)] flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--ff-text)]">Conversazione con:</span>
              {otherMembers.length === 0 ? (
                <span className="text-xs text-[var(--ff-text-muted)]">
                  Nessun altro allenatore presente in questa lega.
                </span>
              ) : (
                <select
                  value={selectedDmUid}
                  onChange={(e) => setSelectedDmUid(e.target.value)}
                  className="bg-white border border-[var(--ff-border)] rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--ff-text)]"
                >
                  {otherMembers.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.displayName || 'Allenatore'}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Messages List */}
          <div className="p-4 space-y-3 max-h-[480px] overflow-y-auto min-h-[260px]">
            {messages.length === 0 ? (
              <div className="text-center py-12 text-sm text-[var(--ff-text-muted)]">
                {tab === 'dm'
                  ? 'Nessun messaggio privato ancora. Scrivi il primo!'
                  : tab === 'board'
                  ? 'Nessun avviso pubblicato in bacheca.'
                  : 'Chat silenziosa! Rompi il ghiaccio.'}
              </div>
            ) : (
              messages.map((m) => {
                const mine = m.senderUid === user.uid;
                const safeImg = m.mediaUrl && isSafeHttpUrl(m.mediaUrl) ? m.mediaUrl : '';
                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-3.5 border space-y-2 ${
                      m.pinned
                        ? 'bg-amber-50 border-amber-200'
                        : m.isBanter
                        ? 'bg-[var(--ff-surface-2)] border-[#6554D9]'
                        : mine
                        ? 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] ml-auto max-w-[90%] sm:max-w-[78%]'
                        : 'bg-white border-[var(--ff-border)] max-w-[90%] sm:max-w-[78%]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-[var(--ff-text)] truncate">
                          {m.senderName}
                        </span>
                        {m.senderTeamName && (
                          <span className="text-[var(--ff-text-muted)] truncate">· {m.senderTeamName}</span>
                        )}
                        {m.pinned && (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-bold">
                            <Pin className="w-3 h-3" /> In evidenza
                          </span>
                        )}
                        {m.isBanter && (
                          <span className="inline-flex items-center gap-1 text-[var(--ff-link)] font-bold">
                            <Flame className="w-3 h-3" /> Sfottò
                          </span>
                        )}
                      </div>
                      {isAdmin && tab !== 'dm' && (
                        <button
                          type="button"
                          onClick={() => void handleTogglePin(m)}
                          title={m.pinned ? 'Rimuovi evidenza' : 'Fissa in alto'}
                          className="text-[var(--ff-text-muted)] hover:text-[var(--ff-link)] cursor-pointer"
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {m.text && (
                      <p className="text-sm text-[var(--ff-text)] leading-relaxed whitespace-pre-wrap break-words">
                        {m.text}
                      </p>
                    )}

                    {safeImg && (
                      <img
                        src={safeImg}
                        alt="Media condiviso"
                        referrerPolicy="no-referrer"
                        className="max-h-60 rounded-xl border border-[var(--ff-border)] object-contain"
                      />
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {QUICK_EMOJIS.map((emoji) => {
                        const list = m.reactions?.[emoji] || [];
                        const active = list.includes(user.uid);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() =>
                              void toggleMessageReaction(league.id, m, emoji, user.uid)
                            }
                            className={`px-2 py-0.5 rounded-lg text-xs border cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#6554D9] text-white border-[#6554D9]'
                                : 'bg-[var(--ff-surface-2)] text-[var(--ff-text-muted)] border-[var(--ff-border)] hover:border-[#6554D9]'
                            }`}
                          >
                            {emoji} {list.length > 0 ? list.length : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Composer */}
          {(tab !== 'board' || isAdmin) && (tab !== 'dm' || Boolean(selectedDmUid)) && (
            <form
              onSubmit={handleSend}
              className="p-3.5 bg-[var(--ff-surface-2)] border-t border-[var(--ff-border)] space-y-2.5"
            >
              {showMediaInput && (
                <input
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="URL immagine o GIF (solo https://...)"
                  className="w-full bg-white border border-[var(--ff-border)] rounded-xl px-3 py-2 text-xs text-[var(--ff-text)]"
                />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMediaInput((v) => !v)}
                  title="Allega immagine o GIF da URL"
                  className="w-10 h-10 rounded-xl bg-white border border-[var(--ff-border)] flex items-center justify-center text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)] cursor-pointer shrink-0"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  maxLength={600}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    tab === 'board'
                      ? 'Pubblica un comunicato ufficiale in bacheca...'
                      : 'Scrivi un messaggio...'
                  }
                  className="flex-1 bg-white border border-[var(--ff-border)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--ff-text)]"
                />
                <button
                  type="submit"
                  disabled={sending || (!text.trim() && !mediaUrl.trim())}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Invia</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Polls */}
      {tab === 'polls' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <form
            onSubmit={handleCreatePoll}
            className="lg:col-span-2 bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3 h-fit"
          >
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[var(--ff-link)]" />
              Nuovo sondaggio
            </h3>
            <input
              type="text"
              required
              maxLength={180}
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="Domanda per la lega..."
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ff-text)]"
            />
            {pollOptions.map((opt, idx) => (
              <input
                key={idx}
                type="text"
                maxLength={80}
                value={opt}
                onChange={(e) =>
                  setPollOptions((prev) =>
                    prev.map((v, i) => (i === idx ? e.target.value : v)),
                  )
                }
                placeholder={`Opzione ${idx + 1}${idx < 2 ? ' (obbligatoria)' : ''}`}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2 text-xs text-[var(--ff-text)]"
              />
            ))}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
            >
              Pubblica sondaggio
            </button>
          </form>

          <div className="lg:col-span-3 space-y-3">
            {polls.length === 0 ? (
              <div className="bg-white border border-[var(--ff-border)] rounded-2xl p-8 text-center text-sm text-[var(--ff-text-muted)]">
                Nessun sondaggio attivo nella lega.
              </div>
            ) : (
              polls.map((poll) => {
                const totalVotes = poll.options.reduce((s, o) => s + o.voterUids.length, 0);
                return (
                  <div
                    key={poll.id}
                    className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display font-bold text-sm text-[var(--ff-text)]">
                          {poll.question}
                        </h4>
                        <div className="text-[11px] text-[var(--ff-text-muted)] mt-0.5">
                          Creato da {poll.createdByName} · {totalVotes} voti
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {poll.options.map((opt) => {
                        const pct =
                          totalVotes > 0
                            ? Math.round((opt.voterUids.length / totalVotes) * 100)
                            : 0;
                        const voted = opt.voterUids.includes(user.uid);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              void voteLeaguePoll(league.id, poll, opt.id, user.uid);
                              playSoundCue('click', prefs.soundEffects);
                            }}
                            className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                              voted
                                ? 'border-[#6554D9] bg-[var(--ff-surface-2)]'
                                : 'border-[var(--ff-border)] bg-[var(--ff-surface-2)] hover:border-[#6554D9]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--ff-text)] mb-1">
                              <span>{opt.label}</span>
                              <span className="font-mono tabular-nums">
                                {opt.voterUids.length} ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[var(--ff-surface-2)] overflow-hidden">
                              <div
                                className="h-full bg-[#6554D9] rounded-full transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Coaches Profiles */}
      {tab === 'coaches' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((m) => {
            const team = teams.find((t) => t.id === m.teamId || t.ownerId === m.uid);
            const played = matches.filter(
              (x) =>
                x.status === 'played' &&
                team &&
                (x.homeTeamId === team.id || x.awayTeamId === team.id),
            );
            const wins = played.filter((x) => {
              if (!team) return false;
              return x.homeTeamId === team.id
                ? x.homeGoals > x.awayGoals
                : x.awayGoals > x.homeGoals;
            }).length;
            return (
              <div
                key={m.uid}
                className="bg-white border border-[var(--ff-border)] rounded-2xl p-4 shadow-xs flex items-center gap-3.5"
              >
                {team ? (
                  <TeamCrest
                    crestKey={team.crestKey}
                    primaryColor={team.primaryColor}
                    secondaryColor={team.secondaryColor}
                    label={team.name}
                    size="sm"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-[var(--ff-surface-2)] flex items-center justify-center font-display font-bold text-[var(--ff-link)] shrink-0">
                    {(m.displayName || 'M')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-sm text-[var(--ff-text)] truncate">
                    {m.displayName || 'Allenatore'}
                  </div>
                  <div className="text-xs text-[var(--ff-text-muted)] truncate">
                    {team ? team.name : 'Senza squadra'} ·{' '}
                    {m.role === 'president'
                      ? 'Presidente'
                      : m.role === 'admin'
                      ? 'Amministratore'
                      : 'Allenatore'}
                  </div>
                  {team && (
                    <div className="text-[11px] font-mono text-[var(--ff-link)] mt-1 tabular-nums">
                      {played.length} gare · {wins} vittorie · {team.credits} cr
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
