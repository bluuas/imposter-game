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

/**
 * Imposters of the last rounds, oldest first. Every time a player was imposter
 * within these rounds lowers their chance by 40 points, down to 20% at least:
 * 100%, 60%, 20%, 20%. Never zero, so nobody can be ruled out, and forgotten
 * after three rounds, so "you never were imposter" is no argument.
 */
export type RecentImposters = string[][];
const MEMORY_ROUNDS = 3;
const PENALTY = 0.4;
const MIN_WEIGHT = 0.2;

export function addRecent(recent: RecentImposters, imposterIds: string[]): RecentImposters {
  return [...recent, imposterIds].slice(-MEMORY_ROUNDS);
}

function drawWeight(id: string, recent: RecentImposters): number {
  const times = recent.filter((ids) => ids.includes(id)).length;
  return Math.max(MIN_WEIGHT, 1 - PENALTY * times);
}

export function countImposters(tally: Record<string, number>, imposterIds: string[]): Record<string, number> {
  const next = { ...tally };
  for (const id of imposterIds) next[id] = (next[id] ?? 0) + 1;
  return next;
}

/** Draws the imposters. The author of a custom word already knows it, so they are never drawn. */
export function pickImposters(
  players: { id: string }[],
  count: number,
  wordAddedBy?: string,
  recent: RecentImposters = [],
): string[] {
  const pool = players
    .filter((p) => p.id !== wordAddedBy)
    .map((p) => ({ id: p.id, weight: drawWeight(p.id, recent) }));
  const drawn: string[] = [];
  const wanted = clampImposters(count, players.length);
  while (drawn.length < wanted && pool.length > 0) {
    let r = Math.random() * pool.reduce((sum, p) => sum + p.weight, 0);
    let i = 0;
    while (i < pool.length - 1 && (r -= pool[i].weight) >= 0) i++;
    drawn.push(pool.splice(i, 1)[0].id);
  }
  return drawn;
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
  recent: RecentImposters = [],
): LocalGameData {
  let word: string;
  let hint: string | undefined;
  let wordAddedBy: string | undefined;

  if (setup.wordSource === "custom" && setup.customWords.length > 0) {
    // Unplayed words first; once all are played, anything but the last one
    const fresh = setup.customWords.filter((e) => !usedWords.includes(e.word));
    const others = setup.customWords.filter((e) => e.word !== usedWords.at(-1));
    const pool = [fresh, others, setup.customWords].find((p) => p.length > 0)!;
    const entry = pool[Math.floor(Math.random() * pool.length)];
    word = entry.word;
    wordAddedBy = entry.addedBy;
  } else {
    ({ word, hint } = pickWord(setup.category, locale, usedWords));
  }

  return {
    word,
    hint,
    imposterIds: pickImposters(setup.players, setup.imposterCount, wordAddedBy, recent),
    revealOrder: shuffle(setup.players),
    currentRevealIndex: 0,
    votes: {},
    currentVoterIndex: 0,
  };
}
