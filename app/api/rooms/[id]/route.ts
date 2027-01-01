import { NextRequest, NextResponse } from "next/server";
import { getRoom, updateRoom, addWordSecret, removeWordSecret, getWordSecrets, getUsedWords, addUsedWord, getRecent, setRecent, addRoundLog, closeRoundLog } from "@/lib/roomStore";
import { getWordCategories, pickWord } from "@/data/words";
import { addRecent, clampImposters, countImposters, pickImposters } from "@/lib/game";
import type { Locale } from "@/lib/i18n";
import type { RoomPlayer } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

// GET /api/rooms/[id] — poll for current room state
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const room = await getRoom(id.toUpperCase());
    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
    return NextResponse.json({ room });
  } catch (err: any) {
    console.error(`/api/rooms/${(await params).id} GET error:`, err?.stack ?? err?.message ?? err);
    return NextResponse.json({ error: err?.message ?? "Internal server error" }, { status: 500 });
  }
}

// PATCH /api/rooms/[id] — update room (join, settings, start, ready, vote, ...)
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { action } = body as { action: string };

    const room = await updateRoom(id.toUpperCase(), (room) => {
    switch (action) {
      // ── Join ───────────────────────────────────────────────────────────────
      case "join": {
        const { player } = body as { player: RoomPlayer };
        if (room.phase !== "lobby") return room; // late join not allowed
        const exists = room.players.some((p) => p.id === player.id);
        if (!exists) room.players.push({ ...player, isHost: false, ready: false });
        return room;
      }

      // ── Leave ──────────────────────────────────────────────────────────────
      case "leave": {
        const { playerId } = body as { playerId: string };
        room.players = room.players.filter((p) => p.id !== playerId);
        return room;
      }

      // ── Remove player (host only, lobby only) ─────────────────────────────
      case "removePlayer": {
        const { playerId, targetId } = body as { playerId: string; targetId: string };
        if (room.hostId !== playerId || targetId === room.hostId) return room;
        if (room.phase !== "lobby") return room;
        room.players = room.players.filter((p) => p.id !== targetId);
        // Their secret words go with them
        for (const e of room.customWords.filter((w) => w.addedBy === targetId)) {
          removeWordSecret(room.id, targetId, e.maskEmoji);
        }
        room.customWords = room.customWords.filter((w) => w.addedBy !== targetId);
        return room;
      }

      // ── Settings (host only, between rounds) ──────────────────────────────
      case "settings": {
        const { playerId, category, imposterCount, showHint } = body as {
          playerId: string;
          category?: string;
          imposterCount?: number;
          showHint?: boolean;
        };
        if (room.hostId !== playerId) return room;
        if (room.phase !== "lobby" && room.phase !== "result") return room;
        if (category !== undefined) {
          const known = getWordCategories((room.locale ?? "en") as Locale).some((c) => c.key === category);
          if (known) room.category = category;
          else if (category === "all") room.category = undefined;
        }
        if (imposterCount !== undefined) {
          room.imposterCount = clampImposters(imposterCount, room.players.length);
        }
        if (typeof showHint === "boolean") room.showHint = showHint;
        return room;
      }

      // ── Back to lobby (host only; also rescues a round when someone drops out)
      case "toLobby": {
        const { playerId } = body as { playerId: string };
        if (room.hostId !== playerId) return room;
        closeRoundLog(room.id, "cancelled"); // no-op if the round was played to the end
        room.phase = "lobby";
        room.word = undefined;
        room.hint = undefined;
        room.imposterIds = undefined;
        room.votes = {};
        room.players = room.players.map((p) => ({ ...p, ready: false }));
        return room;
      }

      // ── Start ──────────────────────────────────────────────────────────────
      case "start": {
        const { playerId } = body as { playerId: string };
        if (room.hostId !== playerId) return room;
        if (room.players.length < 3) return room;
        if (room.phase !== "lobby" && room.phase !== "result") return room;

        const locale = (room.locale ?? "en") as Locale;
        const secrets = getWordSecrets(room.id);

        let word: string;
        let hint: string | undefined;
        let wordAddedBy: string | undefined;
        if (secrets.length > 0) {
          const entry = secrets[Math.floor(Math.random() * secrets.length)];
          word = entry.word;
          wordAddedBy = entry.addedBy;
          // Only the played word goes, the others stay for the next rounds
          removeWordSecret(room.id, entry.addedBy, entry.maskEmoji);
          room.customWords = room.customWords.filter(
            (e) => !(e.addedBy === entry.addedBy && e.maskEmoji === entry.maskEmoji)
          );
        } else {
          ({ word, hint } = pickWord(room.category, locale, getUsedWords(room.id)));
        }

        addUsedWord(room.id, word);
        room.word = word;
        room.hint = hint;
        const imposterIds = pickImposters(room.players, room.imposterCount, wordAddedBy, getRecent(room.id));
        room.imposterIds = imposterIds;
        room.imposterTally = countImposters(room.imposterTally, imposterIds);
        setRecent(room.id, addRecent(getRecent(room.id), imposterIds));

        // Reset per-round transient state
        room.phase = "reveal";
        room.round += 1;
        room.votes = {};
        room.players = room.players.map((p) => ({ ...p, ready: false }));

        const isImposter = (p: RoomPlayer) => imposterIds.includes(p.id);
        addRoundLog(room.id, {
          round: room.round,
          startedAt: Date.now(),
          status: "running",
          playerCount: room.players.length,
          imposters: room.players.filter(isImposter).map((p) => p.name),
          word,
          customWord: wordAddedBy !== undefined,
        });
        // Server console: seats only, no names or words
        const seats = room.players.flatMap((p, i) => (isImposter(p) ? [i + 1] : []));
        console.log(`[round] room=${room.id} round=${room.round} players=${room.players.length} seats=${seats} custom=${wordAddedBy !== undefined}`);
        return room;
      }

      // ── Add custom word (lobby only) ────────────────────────────────────
      case "addWord": {
        const { playerId, word, maskEmoji } = body as {
          playerId: string;
          word: string;
          maskEmoji: string;
        };
        if (room.phase !== "lobby") return room;
        if (!word?.trim() || !maskEmoji) return room;
        // Prevent duplicate mask emojis from the same player
        const alreadyUsed = room.customWords.some(
          (e) => e.addedBy === playerId && e.maskEmoji === maskEmoji
        );
        if (alreadyUsed) return room;
        addWordSecret(room.id, { word: word.trim(), maskEmoji, addedBy: playerId });
        room.customWords = [...(room.customWords ?? []), { maskEmoji, addedBy: playerId }];
        return room;
      }

      // ── Remove custom word (lobby only, own words only) ─────────────────
      case "removeWord": {
        const { playerId, maskEmoji } = body as { playerId: string; maskEmoji: string };
        if (room.phase !== "lobby") return room;
        room.customWords = (room.customWords ?? []).filter(
          (e) => !(e.addedBy === playerId && e.maskEmoji === maskEmoji)
        );
        removeWordSecret(room.id, playerId, maskEmoji);
        return room;
      }

      // ── Ready (done reading reveal card) ──────────────────────────────────
      case "ready": {
        const { playerId } = body as { playerId: string };
        if (room.phase !== "reveal") return room;
        room.players = room.players.map((p) =>
          p.id === playerId ? { ...p, ready: true } : p
        );
        // Advance to vote when everyone is ready
        if (room.players.every((p) => p.ready)) {
          room.phase = "vote";
        }
        return room;
      }

      // ── Vote ───────────────────────────────────────────────────────────────
      case "vote": {
        const { voterId, targetId } = body as { voterId: string; targetId: string };
        const inRoom = (pid: string) => room.players.some((p) => p.id === pid);
        if (room.phase !== "vote" || !inRoom(voterId) || !inRoom(targetId)) return room;
        room.votes[voterId] = targetId;
        // Advance to result when everyone has voted
        if (Object.keys(room.votes).length >= room.players.length) {
          room.phase = "result";
          closeRoundLog(room.id, "played");
        }
        return room;
      }

      default:
        return room;
    }
  });

    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
    return NextResponse.json({ room });
  } catch (err: any) {
    console.error(`/api/rooms/${(await params).id} PATCH error:`, err?.stack ?? err?.message ?? err);
    return NextResponse.json({ error: err?.message ?? "Internal server error" }, { status: 500 });
  }
}
