import type { Room, RoomPlayer } from "./types";
import type { RecentImposters } from "./game";

const ROOM_TTL = 60 * 60 * 2; // 2 hours

type Entry = {
  room: Room;
  expiresAt: number;
};

const store = new Map<string, Entry>();

// ── Private word-secrets sidecar ──────────────────────────────────────────
// Word texts are NEVER included in the Room object that gets sent to clients.
// They live here only, server-side, until the game starts.
type WordSecret = { word: string; maskEmoji: string; addedBy: string };
const secretStore = new Map<string, WordSecret[]>();

export function addWordSecret(roomId: string, entry: WordSecret): void {
  const list = secretStore.get(roomId) ?? [];
  list.push(entry);
  secretStore.set(roomId, list);
}

export function removeWordSecret(roomId: string, addedBy: string, maskEmoji: string): void {
  const list = secretStore.get(roomId) ?? [];
  secretStore.set(roomId, list.filter(
    (e) => !(e.addedBy === addedBy && e.maskEmoji === maskEmoji)
  ));
}

export function getWordSecrets(roomId: string): WordSecret[] {
  return secretStore.get(roomId) ?? [];
}


// Words already played per room, so rounds don't repeat them
const usedWordStore = new Map<string, string[]>();

export function getUsedWords(roomId: string): string[] {
  return usedWordStore.get(roomId) ?? [];
}

export function addUsedWord(roomId: string, word: string): void {
  // Re-adding moves the word to the end (= most recent)
  usedWordStore.set(roomId, [...getUsedWords(roomId).filter((w) => w !== word), word]);
}

// Imposters of the last rounds per room, used to balance the draw
const recentStore = new Map<string, RecentImposters>();

export function getRecent(roomId: string): RecentImposters {
  return recentStore.get(roomId) ?? [];
}

export function setRecent(roomId: string, recent: RecentImposters): void {
  recentStore.set(roomId, recent);
}

// Round log per room, shown at /api/rooms/[id]/log
export type RoundLog = {
  round: number;
  startedAt: number;
  status: "running" | "played" | "cancelled";
  playerCount: number;
  imposters: string[];
  word: string;
  customWord: boolean;
};
const logStore = new Map<string, RoundLog[]>();

export function getRoundLog(roomId: string): RoundLog[] {
  return logStore.get(roomId) ?? [];
}

export function addRoundLog(roomId: string, entry: RoundLog): void {
  logStore.set(roomId, [...getRoundLog(roomId), entry]);
}

export function closeRoundLog(roomId: string, status: "played" | "cancelled"): void {
  const last = getRoundLog(roomId).at(-1);
  if (last?.status === "running") last.status = status;
}

function deleteRoom(key: string) {
  store.delete(key);
  secretStore.delete(key);
  usedWordStore.delete(key);
  recentStore.delete(key);
  logStore.delete(key);
}

function roomKey(id: string) {
  return id;
}

function cleanup() {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.expiresAt <= now) deleteRoom(key);
  }
}

setInterval(cleanup, 60_000).unref?.();

export async function getRoom(id: string): Promise<Room | null> {
  const entry = store.get(roomKey(id));
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    deleteRoom(roomKey(id));
    return null;
  }
  return entry.room;
}

export async function saveRoom(room: Room): Promise<void> {
  const expiresAt = Date.now() + ROOM_TTL * 1000;
  store.set(roomKey(room.id), { room, expiresAt });
}

export async function createRoom(hostPlayer: RoomPlayer, locale: string): Promise<Room> {
  const id = generateCode();
  const room: Room = {
    id,
    hostId: hostPlayer.id,
    players: [hostPlayer],
    phase: "lobby",
    round: 0,
    votes: {},
    customWords: [],
    imposterCount: 1,
    imposterTally: {},
    showHint: false,
    locale,
    createdAt: Date.now(),
  };
  await saveRoom(room);
  return room;
}

export async function updateRoom(
  id: string,
  updater: (room: Room) => Room
): Promise<Room | null> {
  const room = await getRoom(id);
  if (!room) return null;
  const updated = updater(room);
  await saveRoom(updated);
  return updated;
}

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 3 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}
