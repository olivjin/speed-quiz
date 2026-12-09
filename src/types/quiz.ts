export interface QuizEntry {
  id: string;
  timestamp: string;
  name: string;
  keywords: string[];
  session: string;
}

export type AppTab = 'host' | 'join' | 'guide';

export type GamePhase = 'LOBBY' | 'PLAYING' | 'ROUND_REVEAL' | 'SUMMARY';

export type KeywordRevealMode = 'sequential' | 'all';

export interface QuizSettings {
  secondsPerRound: number; // 0 = 무제한
  revealMode: KeywordRevealMode;
  shuffleOrder: boolean;
  soundEnabled: boolean;
  showRosterChoices: boolean;
}

export interface RoundOutcome {
  entry: QuizEntry;
  status: 'correct' | 'passed' | 'timeout';
  guessedBy?: string;
  elapsedSeconds: number;
  revealedCount: number;
}
