import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Play,
  RefreshCw,
  Shuffle,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  SkipForward,
  CheckCircle2,
  XCircle,
  Pause,
  RotateCcw,
  Trash2,
  Sparkles,
  ArrowRight,
  Clock,
  Trophy,
  Users,
} from 'lucide-react';
import {
  GamePhase,
  QuizEntry,
  QuizSettings,
  RoundOutcome,
} from '../types/quiz';
import {
  clearEntriesInGas,
  clearLocalEntries,
  fetchEntriesFromGas,
  getLocalEntries,
  seedLocalPracticeEntries,
} from '../utils/gasClient';
import { soundFx } from '../utils/sound';

interface HostViewProps {
  gasUrl: string;
  sessionId: string;
  onOpenShare: () => void;
  onOpenGuide: () => void;
  onOpenJoin: () => void;
}

const DEFAULT_SETTINGS: QuizSettings = {
  secondsPerRound: 30,
  revealMode: 'sequential',
  shuffleOrder: true,
  soundEnabled: true,
  showRosterChoices: true,
};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const HostView: React.FC<HostViewProps> = ({
  gasUrl,
  sessionId,
  onOpenShare,
  onOpenGuide,
  onOpenJoin,
}) => {
  const [entries, setEntries] = useState<QuizEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoPoll, setAutoPoll] = useState(false);
  const [hideLobbyNames, setHideLobbyNames] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_SETTINGS);
  const [phase, setPhase] = useState<GamePhase>('LOBBY');

  // Active game state
  const [deck, setDeck] = useState<QuizEntry[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealedSlots, setRevealedSlots] = useState<number>(0);
  const [wrongGuesses, setWrongGuesses] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [paused, setPaused] = useState(false);
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([]);
  const [lastOutcome, setLastOutcome] = useState<RoundOutcome | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});

  const timerRef = useRef<number | null>(null);

  const loadEntries = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        if (gasUrl.trim()) {
          const list = await fetchEntriesFromGas(gasUrl, sessionId);
          setEntries(list);
        } else {
          const list = getLocalEntries(sessionId);
          setEntries(list);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : '참가자 데이터를 불러오지 못했습니다.'
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [gasUrl, sessionId]
  );

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    if (!autoPoll || phase !== 'LOBBY') return;
    const id = window.setInterval(() => {
      loadEntries(true);
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoPoll, phase, loadEntries]);

  const currentEntry: QuizEntry | undefined = deck[currentIndex];

  const finishRound = useCallback(
    (status: 'correct' | 'passed' | 'timeout', guessedBy?: string) => {
      if (!currentEntry) return;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }

      if (status === 'correct') {
        soundFx.correct(settings.soundEnabled);
      } else if (status === 'timeout') {
        soundFx.timeout(settings.soundEnabled);
      } else {
        soundFx.reveal(settings.soundEnabled);
      }

      const outcome: RoundOutcome = {
        entry: currentEntry,
        status,
        guessedBy,
        elapsedSeconds: Number(elapsedSeconds.toFixed(1)),
        revealedCount: revealedSlots,
      };

      setRevealedSlots(currentEntry.keywords.length);
      setLastOutcome(outcome);
      setOutcomes((prev) => [...prev, outcome]);
      if (guessedBy) {
        setScores((prev) => ({
          ...prev,
          [guessedBy]: (prev[guessedBy] || 0) + 1,
        }));
      }
      setPhase('ROUND_REVEAL');
    },
    [currentEntry, elapsedSeconds, revealedSlots, settings.soundEnabled]
  );

  // Round countdown & elapsed ticker
  useEffect(() => {
    if (phase !== 'PLAYING' || paused || !currentEntry) {
      return;
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);

      if (settings.secondsPerRound > 0) {
        setTimeLeft((prev) => {
          const next = prev - 1;
          if (next <= 0) {
            // Defer timeout trigger outside state setter
            window.setTimeout(() => {
              finishRound('timeout');
            }, 0);
            return 0;
          }
          if (next <= 5) {
            soundFx.tick(settings.soundEnabled, true);
          } else if (next <= 10) {
            soundFx.tick(settings.soundEnabled, false);
          }
          return next;
        });
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [phase, paused, currentEntry, settings.secondsPerRound, settings.soundEnabled, finishRound]);

  const startRoundAt = (index: number, targetDeck: QuizEntry[]) => {
    const item = targetDeck[index];
    if (!item) {
      setPhase('SUMMARY');
      return;
    }
    setCurrentIndex(index);
    setRevealedSlots(
      settings.revealMode === 'all' ? item.keywords.length : 1
    );
    setWrongGuesses([]);
    setTimeLeft(settings.secondsPerRound);
    setElapsedSeconds(0);
    setPaused(false);
    setLastOutcome(null);
    setPhase('PLAYING');
    soundFx.flip(settings.soundEnabled);
  };

  const handleStartGame = () => {
    if (entries.length === 0) return;
    const prepared = settings.shuffleOrder ? shuffleArray(entries) : [...entries];
    setDeck(prepared);
    setOutcomes([]);
    setScores({});
    startRoundAt(0, prepared);
  };

  const handleRevealNextKeyword = useCallback(() => {
    if (!currentEntry || phase !== 'PLAYING') return;
    if (revealedSlots < currentEntry.keywords.length) {
      setRevealedSlots((prev) => prev + 1);
      soundFx.flip(settings.soundEnabled);
    }
  }, [currentEntry, phase, revealedSlots, settings.soundEnabled]);

  const handleGuessCandidate = (candidateName: string) => {
    if (!currentEntry || phase !== 'PLAYING') return;
    if (candidateName === currentEntry.name) {
      finishRound('correct');
    } else {
      if (!wrongGuesses.includes(candidateName)) {
        setWrongGuesses((prev) => [...prev, candidateName]);
        soundFx.timeout(settings.soundEnabled);
      }
    }
  };

  const handleAssignGuesser = (guesserName: string) => {
    if (!lastOutcome) return;
    const prevGuesser = lastOutcome.guessedBy;
    if (prevGuesser === guesserName) return;

    setScores((prev) => {
      const next = { ...prev };
      if (prevGuesser) {
        next[prevGuesser] = Math.max(0, (next[prevGuesser] || 1) - 1);
      }
      if (guesserName) {
        next[guesserName] = (next[guesserName] || 0) + 1;
      }
      return next;
    });

    const updated = { ...lastOutcome, guessedBy: guesserName || undefined };
    setLastOutcome(updated);
    setOutcomes((prev) =>
      prev.map((item, idx) => (idx === prev.length - 1 ? updated : item))
    );
  };

  const handleNextRound = () => {
    const nextIdx = currentIndex + 1;
    if (nextIdx >= deck.length) {
      setPhase('SUMMARY');
    } else {
      startRoundAt(nextIdx, deck);
    }
  };

  const handleSeedSamples = () => {
    const list = seedLocalPracticeEntries(sessionId);
    setEntries(list);
  };

  const handleClearEntries = async () => {
    setLoading(true);
    setError('');
    try {
      if (gasUrl.trim()) {
        await clearEntriesInGas(gasUrl, sessionId);
      } else {
        clearLocalEntries(sessionId);
      }
      setEntries([]);
      setConfirmClear(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : '초기화에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // Keyboard shortcuts during active play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'PLAYING') {
        if (e.code === 'Space') {
          e.preventDefault();
          handleRevealNextKeyword();
        }
      } else if (phase === 'ROUND_REVEAL') {
        if (e.code === 'Enter') {
          e.preventDefault();
          handleNextRound();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Unique participant names for candidate buttons & score assignment
  const uniqueNames = Array.from(new Set(entries.map((e) => e.name))).sort((a, b) =>
    a.localeCompare(b, 'ko')
  );

  // ==================== LOBBY VIEW ====================
  if (phase === 'LOBBY') {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Status summary bar */}
        <div className="mb-8 flex flex-col gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-amber-400">
              {gasUrl.trim()
                ? `Google 시트 연동 중 · 세션 ${sessionId}`
                : `브라우저 연습 모드 · 세션 ${sessionId}`}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              진행자 대기실
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              참가자들이 키워드 3~5개를 제출하면 실시간으로 불러와 스피드 퀴즈를 진행할 수 있습니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!gasUrl.trim() && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                구글 시트(GAS) 연결하기
              </button>
            )}
            <button
              type="button"
              onClick={onOpenShare}
              className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
            >
              참가자 링크 / QR 보기
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Submitted Roster (7 cols) */}
          <section className="flex flex-col rounded-2xl border border-slate-800 bg-[#121C2E] p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-white">제출된 참가자</h2>
                <span className="font-mono text-sm font-semibold text-amber-400 tabular-nums">
                  {entries.length}명
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHideLobbyNames((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {hideLobbyNames ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>이름 보이기</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>이름 가리기</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoPoll((prev) => !prev)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    autoPoll
                      ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {autoPoll ? '자동 갱신 켜짐' : '자동 갱신 끔'}
                </button>

                <button
                  type="button"
                  onClick={() => loadEntries(false)}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>새로고침</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            {entries.length === 0 ? (
              <div className="my-auto flex flex-col items-center justify-center py-14 text-center">
                <p className="text-base font-medium text-slate-200">
                  아직 등록된 참가자가 없습니다
                </p>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
                  참가자에게 링크 또는 QR 코드를 공유하거나, 테스트를 위해 직접 입력하거나 예시 데이터를 불러와 보세요.
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenJoin}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
                  >
                    참가자 화면에서 직접 입력
                  </button>
                  {!gasUrl.trim() && (
                    <button
                      type="button"
                      onClick={handleSeedSamples}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-medium text-amber-300 transition-colors hover:bg-amber-400/20 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>연습용 예시 4명 채우기</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {entries.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1320] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {hideLobbyNames ? `참가자 #${idx + 1}` : item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                          키워드 {item.keywords.length}개 준비됨
                        </p>
                      </div>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                  <span className="text-xs text-slate-500">
                    키워드는 게임이 시작될 때만 공개됩니다.
                  </span>

                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>목록 비우기</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-rose-300">정말 모두 삭제할까요?</span>
                      <button
                        type="button"
                        onClick={handleClearEntries}
                        className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500"
                      >
                        삭제
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700"
                      >
                        취소
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Right: Quiz Settings & Start (5 cols) */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#121C2E] p-6 lg:col-span-5">
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-white">퀴즈 진행 설정</h2>

              {/* Time limit */}
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  문제당 제한 시간
                </label>
                <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#0B1320] p-1">
                  {[
                    { label: '15초', value: 15 },
                    { label: '30초', value: 30 },
                    { label: '60초', value: 60 },
                    { label: '무제한', value: 0 },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({ ...s, secondsPerRound: opt.value }))
                      }
                      className={`rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        settings.secondsPerRound === opt.value
                          ? 'bg-slate-800 text-amber-400'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Keyword reveal mode */}
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  키워드 공개 방식
                </label>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0B1320] p-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((s) => ({ ...s, revealMode: 'sequential' }))
                    }
                    className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.revealMode === 'sequential'
                        ? 'bg-slate-800 text-amber-400'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    하나씩 힌트 공개
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, revealMode: 'all' }))}
                    className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.revealMode === 'all'
                        ? 'bg-slate-800 text-amber-400'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    전체 동시 공개
                  </button>
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-3 border-t border-slate-800 pt-5">
                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({ ...s, shuffleOrder: !s.shuffleOrder }))
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#0B1320] px-4 py-3 text-left transition-colors hover:border-slate-700"
                >
                  <div className="flex items-center gap-2.5">
                    <Shuffle className="h-4 w-4 text-slate-400" />
                    <span className="text-sm text-slate-200">출제 순서 무작위 섞기</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      settings.shuffleOrder ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    {settings.shuffleOrder ? '켜짐' : '꺼짐'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({
                      ...s,
                      showRosterChoices: !s.showRosterChoices,
                    }))
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#0B1320] px-4 py-3 text-left transition-colors hover:border-slate-700"
                >
                  <div className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 text-slate-400" />
                    <span className="text-sm text-slate-200">화면에 참가자 보기 버튼 표시</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      settings.showRosterChoices ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    {settings.showRosterChoices ? '켜짐' : '꺼짐'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#0B1320] px-4 py-3 text-left transition-colors hover:border-slate-700"
                >
                  <div className="flex items-center gap-2.5">
                    {settings.soundEnabled ? (
                      <Volume2 className="h-4 w-4 text-slate-400" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-slate-500" />
                    )}
                    <span className="text-sm text-slate-200">타이머 · 정답 효과음</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      settings.soundEnabled ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    {settings.soundEnabled ? '켜짐' : '꺼짐'}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartGame}
              disabled={entries.length === 0}
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-4 text-base font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {entries.length > 0
                  ? `스피드 퀴즈 시작 (${entries.length}문제)`
                  : '참가자를 먼저 모아주세요'}
              </span>
            </button>
          </section>
        </div>
      </div>
    );
  }

  // ==================== SUMMARY VIEW ====================
  if (phase === 'SUMMARY') {
    const solvedCount = outcomes.filter((o) => o.status === 'correct').length;
    const avgTime =
      solvedCount > 0
        ? (
            outcomes
              .filter((o) => o.status === 'correct')
              .reduce((acc, o) => acc + o.elapsedSeconds, 0) / solvedCount
          ).toFixed(1)
        : '0.0';

    const rankedScorers = Object.entries(scores)
      .filter(([, pts]) => pts > 0)
      .sort((a, b) => b[1] - a[1]);

    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-800 bg-[#121C2E] p-8">
          <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-amber-400">스피드 퀴즈 종료</p>
              <h1 className="mt-1 text-3xl font-bold text-white">전체 결과 리포트</h1>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleStartGame}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                <span>순서 섞어 다시 하기</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('LOBBY')}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                대기실로 돌아가기
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B1320] p-5">
              <p className="text-xs text-slate-400">정답 적중률</p>
              <p className="mt-1 font-display text-3xl font-bold text-white tabular-nums">
                {solvedCount} / {outcomes.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1320] p-5">
              <p className="text-xs text-slate-400">평균 정답 시간</p>
              <p className="mt-1 font-display text-3xl font-bold text-amber-400 tabular-nums">
                {avgTime}초
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1320] p-5">
              <p className="text-xs text-slate-400">최다 정답자</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-400">
                {rankedScorers.length > 0
                  ? `${rankedScorers[0][0]} (${rankedScorers[0][1]}점)`
                  : '기록 없음'}
              </p>
            </div>
          </div>

          {rankedScorers.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span>맞춘 사람 순위</span>
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {rankedScorers.map(([player, pts], idx) => (
                  <div
                    key={player}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1320] px-4 py-3"
                  >
                    <span className="text-sm font-medium text-white">
                      {idx + 1}. {player}
                    </span>
                    <span className="font-mono text-sm font-bold text-amber-400 tabular-nums">
                      {pts}점
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8">
            <h2 className="mb-3 text-sm font-semibold text-slate-200">라운드별 기록</h2>
            <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#0B1320]">
              {outcomes.map((item, idx) => (
                <div
                  key={`${item.entry.id}-${idx}`}
                  className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2.5 text-sm">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-bold text-white">{item.entry.name}</span>
                      <span className="text-slate-600">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          item.status === 'correct'
                            ? 'text-emerald-400'
                            : item.status === 'timeout'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {item.status === 'correct'
                          ? '정답'
                          : item.status === 'timeout'
                            ? '시간 초과'
                            : '패스'}
                      </span>
                      {item.guessedBy && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="text-xs text-amber-300">
                            {item.guessedBy} 적중
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {item.entry.keywords.join(' / ')}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                    {item.elapsedSeconds}초 소요
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== PLAYING & ROUND_REVEAL VIEW ====================
  if (!currentEntry) return null;

  const isReveal = phase === 'ROUND_REVEAL';
  const totalSolvedSoFar = outcomes.filter((o) => o.status === 'correct').length;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Top Game HUD */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#121C2E] px-5 py-3.5">
        <div className="flex items-center gap-4 text-sm">
          <span className="font-display text-base font-bold text-white tabular-nums">
            문제 {String(currentIndex + 1).padStart(2, '0')} /{' '}
            {String(deck.length).padStart(2, '0')}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-xs text-slate-300 tabular-nums">
            정답 {totalSolvedSoFar}개
          </span>
        </div>

        {/* Timer */}
        <div className="flex items-center gap-3">
          {settings.secondsPerRound > 0 ? (
            <div
              className={`flex items-center gap-2 font-display text-2xl font-extrabold tabular-nums ${
                isReveal
                  ? 'text-slate-400'
                  : timeLeft <= 5
                    ? 'text-rose-400'
                    : timeLeft <= 10
                      ? 'text-amber-400'
                      : 'text-white'
              }`}
            >
              <Clock className="h-5 w-5" />
              <span>{String(timeLeft).padStart(2, '0')}초</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 font-display text-xl font-bold text-slate-200 tabular-nums">
              <Clock className="h-4 w-4 text-amber-400" />
              <span>{elapsedSeconds}초 경과</span>
            </div>
          )}

          {!isReveal && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? '재개' : '일시정지'}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1">
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {paused ? '재개' : '일시정지'}
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (timerRef.current) window.clearInterval(timerRef.current);
            setPhase('LOBBY');
          }}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap"
        >
          대기실로
        </button>
      </div>

      {/* Main Mystery Keyword Stage */}
      <div className="rounded-2xl border border-slate-800 bg-[#121C2E] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-amber-400">
              {isReveal ? '주인공 공개' : '이 키워드의 주인공은 누구일까요?'}
            </p>
            <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
              {isReveal ? (
                <span className="inline-flex items-center gap-2.5">
                  <span>정답: {currentEntry.name}</span>
                  <span className="text-slate-500">·</span>
                  <span
                    className={`text-sm font-semibold ${
                      lastOutcome?.status === 'correct'
                        ? 'text-emerald-400'
                        : lastOutcome?.status === 'timeout'
                          ? 'text-rose-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {lastOutcome?.status === 'correct'
                      ? `${lastOutcome.elapsedSeconds}초 만에 정답!`
                      : lastOutcome?.status === 'timeout'
                        ? '시간 초과'
                        : '패스됨'}
                  </span>
                </span>
              ) : (
                `힌트 키워드 ${currentEntry.keywords.length}개`
              )}
            </h2>
          </div>

          {!isReveal && revealedSlots < currentEntry.keywords.length && (
            <button
              type="button"
              onClick={handleRevealNextKeyword}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
            >
              <span>다음 키워드 공개 ({revealedSlots}/{currentEntry.keywords.length})</span>
            </button>
          )}
        </div>

        {/* Keyword Cards Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {currentEntry.keywords.map((kw, idx) => {
            const unlocked = isReveal || idx < revealedSlots;
            return (
              <button
                key={idx}
                type="button"
                disabled={unlocked}
                onClick={() => {
                  if (!unlocked && phase === 'PLAYING') {
                    setRevealedSlots((prev) => Math.max(prev, idx + 1));
                    soundFx.flip(settings.soundEnabled);
                  }
                }}
                className={`group flex min-h-[108px] flex-col justify-between rounded-xl p-5 text-left transition-all duration-150 ${
                  unlocked
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'border border-dashed border-slate-700 bg-[#0B1320] text-slate-400 hover:border-amber-400/60 hover:text-amber-300'
                }`}
              >
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    unlocked ? 'text-amber-600' : 'text-slate-500'
                  }`}
                >
                  KEY 0{idx + 1}
                </span>
                <p
                  className={`mt-2 text-lg font-bold leading-snug sm:text-xl ${
                    unlocked ? 'text-slate-950' : 'text-slate-500'
                  }`}
                >
                  {unlocked ? kw : '클릭하여 힌트 열기'}
                </p>
              </button>
            );
          })}
        </div>

        {/* Playing Mode Controls */}
        {!isReveal && (
          <div className="mt-8 border-t border-slate-800 pt-6">
            {settings.showRosterChoices && uniqueNames.length > 0 && (
              <div className="mb-6">
                <p className="mb-3 text-xs font-medium text-slate-400">
                  후보 이름 선택 (틀리면 제외되고 계속 진행됩니다)
                </p>
                <div className="flex flex-wrap gap-2">
                  {uniqueNames.map((candidate) => {
                    const isWrong = wrongGuesses.includes(candidate);
                    return (
                      <button
                        key={candidate}
                        type="button"
                        disabled={isWrong}
                        onClick={() => handleGuessCandidate(candidate)}
                        className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
                          isWrong
                            ? 'cursor-not-allowed border-rose-500/20 bg-rose-950/30 text-rose-400/50 line-through'
                            : 'border-slate-700 bg-[#0B1320] text-slate-100 hover:border-amber-400 hover:bg-slate-800'
                        }`}
                      >
                        {candidate}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                단축키: Space 키로 다음 키워드 공개
              </span>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => finishRound('passed')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>패스 (건너뛰기)</span>
                </button>
                <button
                  type="button"
                  onClick={() => finishRound('correct')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>정답 처리 및 공개</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Round Reveal Controls */}
        {isReveal && (
          <div className="mt-8 flex flex-col gap-5 border-t border-slate-800 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="mb-2 text-xs font-medium text-slate-400">
                맞춘 참가자 점수 기록 (선택 사항)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {uniqueNames.map((player) => {
                  const selected = lastOutcome?.guessedBy === player;
                  return (
                    <button
                      key={player}
                      type="button"
                      onClick={() => handleAssignGuesser(selected ? '' : player)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-amber-400 bg-amber-400 text-slate-950 font-bold'
                          : 'border-slate-700 bg-[#0B1320] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {player}
                      {scores[player] ? ` (${scores[player]})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-center">
              {lastOutcome?.status === 'timeout' && (
                <span className="inline-flex items-center gap-1 text-xs text-rose-400">
                  <XCircle className="h-4 w-4" />
                  시간 종료
                </span>
              )}
              <button
                type="button"
                onClick={handleNextRound}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                <span>
                  {currentIndex + 1 >= deck.length ? '최종 결과 보기' : '다음 문제'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
