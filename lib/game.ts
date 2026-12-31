import { SetupData, LocalGameData } from "./types";
import type { Locale } from "./i18n";
import { pickWord } from "../data/words";

export const MAX_LOCAL_PLAYERS = 24;

/** Imposters must stay a minority: strictly fewer than half of the players. */
export function maxImposters(playerCount: number): number {
  return Math.max(1, Math.floor((playerCount - 1) / 2));
}

export function clampImposters(count: unknown, playerCount: number): number {
  const n = Math.floor(Number(count));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), maxImposters(playerCount)) : 1;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Draws the imposters. The author of a custom word already knows it, so they are never drawn. */
export function pickImposters(
  players: { id: string }[],
  count: number,
  wordAddedBy?: string,
): string[] {
  const pool = players.filter((p) => p.id !== wordAddedBy);
  return shuffle(pool).slice(0, clampImposters(count, players.length)).map((p) => p.id);
}

/** Counts votes per target. A tie for first place means nobody is accused. */
export function evaluateVotes(votes: Record<string, string>, imposterIds: string[]) {
  const tally: Record<string, number> = {};
  for (const targetId of Object.values(votes)) {
    tally[targetId] = (tally[targetId] ?? 0) + 1;
  }
  const max = Math.max(0, ...Object.values(tally));
  const top = Object.keys(tally).filter((id) => tally[id] === max);
  return {
    tally,
    tie: top.length > 1,
    caught: top.length === 1 && imposterIds.includes(top[0]),
  };
}

export function startGame(
  setup: SetupData,
  locale: Locale = "en",
  usedWords: string[] = [],
): LocalGameData {
  let word: string;
  let hint: string | undefined;
  let wordAddedBy: string | undefined;

  if (setup.wordSource === "custom" && setup.customWords.length > 0) {
    const entry = setup.customWords[Math.floor(Math.random() * setup.customWords.length)];
    word = entry.word;
    wordAddedBy = entry.addedBy;
  } else {
    ({ word, hint } = pickWord(setup.category, locale, usedWords));
  }

  return {
    word,
    hint,
    imposterIds: pickImposters(setup.players, setup.imposterCount, wordAddedBy),
    revealOrder: shuffle(setup.players),
    currentRevealIndex: 0,
    votes: {},
    currentVoterIndex: 0,
  };
}
