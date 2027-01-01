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
 * How much recent imposter duty a player carries. Each time counts 1 and fades
 * by 20% per round; the chance of being drawn is weighted with 0.35 ^ load.
 * Right after a turn that is about a third of the normal chance, never zero,
 * so nobody can be ruled out.
 */
export type ImposterLoad = Record<string, number>;
const LOAD_FADE = 0.8;
const LOAD_WEIGHT = 0.35;

export function updateLoad(load: ImposterLoad, imposterIds: string[]): ImposterLoad {
  const next: ImposterLoad = {};
  for (const id of new Set([...Object.keys(load), ...imposterIds])) {
    next[id] = (load[id] ?? 0) * LOAD_FADE + (imposterIds.includes(id) ? 1 : 0);
  }
  return next;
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
  load: ImposterLoad = {},
): string[] {
  const pool = players
    .filter((p) => p.id !== wordAddedBy)
    .map((p) => ({ id: p.id, weight: LOAD_WEIGHT ** (load[p.id] ?? 0) }));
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
  load: ImposterLoad = {},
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
    imposterIds: pickImposters(setup.players, setup.imposterCount, wordAddedBy, load),
    revealOrder: shuffle(setup.players),
    currentRevealIndex: 0,
    votes: {},
    currentVoterIndex: 0,
  };
}
