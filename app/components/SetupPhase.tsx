"use client";

import { useState, useRef, useEffect } from "react";
import { Player, SetupData, CustomWordEntry } from "@/lib/types";
import type { Translations } from "@/lib/i18n";
import { getThemedTexts } from "@/lib/i18n";
import { MAX_LOCAL_PLAYERS } from "@/lib/game";
import { CategorySelect, ImposterOptions } from "./GameSettings";
import FunModePicker from "./FunModePicker";
import LanguagePicker from "./LanguagePicker";
import { useLanguage } from "./LanguageProvider";
import { useRouter } from "next/navigation";

const EMOJIS = [
  "😀", "😎", "🤩", "🥳", "😈", "👻", "🤠", "🤓",
  "🐱", "🐸", "🦊", "🐼", "🦁", "🐯", "🦋", "🌟",
  "🔥", "⚡", "🎯", "🎮", "🚀", "💎", "🦄", "🎭",
];

const WORD_MASK_EMOJIS = [
  "🍕", "🦕", "🌮", "🍔", "🌈", "🎸", "🏄", "🧁",
  "🎯", "🌵", "🐙", "🦈", "🎭", "🌺", "🎪", "🍦",
  "🏆", "🎲", "🦋", "🌊", "🎨", "🧩", "🦜", "🍰",
  "🚂", "🌙", "⭐", "🔮", "🎀", "🍭", "🌶️", "🎃",
];

function MultiplayerPicker({
  label,
  onCreate,
  onJoin,
  t,
}: {
  label: string;
  onCreate: () => void;
  onJoin: (code: string) => void;
  t: Translations;
}) {
  const [open, setOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full bg-[var(--card)] text-[var(--foreground)] text-base font-semibold py-4 rounded-2xl border border-[var(--card-2)]"
      >
        {label}
      </button>
    );
  }

  if (joining) {
    return (
      <div className="w-full bg-[var(--card)] rounded-2xl p-4 flex flex-col gap-3 border border-[var(--card-2)]">
        <p className="text-sm font-semibold text-center">{t.joinRoom}</p>
        <input
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 3))}
          onKeyDown={(e) => e.key === "Enter" && code.length === 3 && onJoin(code)}
          placeholder="ABC"
          className="w-full text-center text-2xl font-black tracking-widest px-4 py-3 rounded-xl bg-[var(--card-2)] text-[var(--foreground)] placeholder:text-[var(--text-muted)] outline-none focus:ring-2 focus:ring-[var(--accent)] uppercase"
          maxLength={3}
        />
        <div className="flex gap-2">
          <button
            onClick={() => { setJoining(false); setCode(""); }}
            className="flex-1 py-3 rounded-xl bg-[var(--card-2)] text-[var(--text-muted)] text-sm font-medium"
          >
            {t.cancel}
          </button>
          <button
            onClick={() => onJoin(code)}
            disabled={code.length !== 3}
            className="flex-1 py-3 rounded-xl font-bold text-sm disabled:opacity-40 text-[var(--card)]"
            style={{ backgroundColor: "var(--accent)" }}
          >
            {t.join}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[var(--card)] rounded-2xl p-4 flex flex-col gap-3 border border-[var(--card-2)]">
      <p className="text-sm font-semibold text-center">{label}</p>
      <div className="flex gap-2">
        <button
          onClick={onCreate}
          className="flex-1 py-3 rounded-xl font-bold text-sm text-[var(--card)]"
          style={{ backgroundColor: "var(--accent)" }}
        >
          {t.createRoom}
        </button>
        <button
          onClick={() => setJoining(true)}
          className="flex-1 py-3 rounded-xl bg-[var(--card-2)] text-[var(--foreground)] font-semibold text-sm"
        >
          {t.joinRoom}
        </button>
      </div>
      <button
        onClick={() => setOpen(false)}
        className="text-xs text-[var(--text-muted)] text-center"
      >
        {t.cancel}
      </button>
    </div>
  );
}

type Props = {
  initialData: SetupData;
  onStart: (data: SetupData) => void;
  onCreateRoom?: (data: SetupData) => void;
  onJoinRoom?: (code: string) => void;
};

function parseNames(input: string, players: Player[]): string[] {
  const names = input
    .split(/[,;\n]/)
    .map((n) => n.trim().slice(0, 20).trim())
    .filter(Boolean);
  // In a list, skip duplicates and players who are already in
  const taken = new Set(players.map((p) => p.name.toLowerCase()));
  const result = names.length < 2 ? names : names.filter((n) => {
    const key = n.toLowerCase();
    if (taken.has(key)) return false;
    taken.add(key);
    return true;
  });
  return result.slice(0, MAX_LOCAL_PLAYERS - players.length);
}

export default function SetupPhase({ initialData, onStart, onCreateRoom, onJoinRoom }: Props) {
  const { t: baseT } = useLanguage();
  const [players, setPlayers] = useState<Player[]>(initialData.players);
  const [wordSource, setWordSource] = useState<"category" | "custom">(
    initialData.wordSource
  );
  const [category, setCategory] = useState(initialData.category);
  const [imposterCount, setImposterCount] = useState(initialData.imposterCount);
  const [showHint, setShowHint] = useState(initialData.showHint);
  const t = getThemedTexts(baseT, wordSource === "category" ? category : undefined);
  const [customWords, setCustomWords] = useState<CustomWordEntry[]>(
    initialData.customWords
  );
  const [customWordInput, setCustomWordInput] = useState("");
  const [addingAs, setAddingAs] = useState<string>("");

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState(EMOJIS[0]);
  const addFormRef = useRef<HTMLDivElement>(null);
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [hostName, setHostName] = useState("");
  const [hostEmoji, setHostEmoji] = useState(EMOJIS[0]);

  useEffect(() => {
    if (showAddForm) {
      setTimeout(() => {
        addFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 50);
    }
  }, [showAddForm]);

  // One name, or a pasted list separated by commas, semicolons or line breaks
  const newNames = parseNames(newName, players);

  function addPlayer() {
    if (newNames.length === 0) return;
    const used = new Set([...players.map((p) => p.emoji), newEmoji]);
    const free = EMOJIS.filter((e) => !used.has(e)).sort(() => Math.random() - 0.5);
    const added = newNames.map((name, i) => ({
      id: `${Date.now()}-${Math.random()}`,
      name,
      emoji: i === 0 ? newEmoji : free[i - 1] ?? EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
    }));
    setPlayers((prev) => [...prev, ...added]);
    setNewName("");
    setNewEmoji(EMOJIS[Math.floor(Math.random() * EMOJIS.length)]);
    setShowAddForm(false);
  }

  function removePlayer(id: string) {
    setPlayers((prev) => prev.filter((p) => p.id !== id));
  }

  function addCustomWord() {
    const word = customWordInput.trim();
    if (!word || customWords.some((e) => e.word === word)) return;
    // Pick a mask emoji not already in use
    const used = new Set(customWords.map((e) => e.maskEmoji));
    const available = WORD_MASK_EMOJIS.filter((e) => !used.has(e));
    const pool = available.length > 0 ? available : WORD_MASK_EMOJIS;
    const maskEmoji = pool[Math.floor(Math.random() * pool.length)];
    const entry: CustomWordEntry = {
      word,
      maskEmoji,
      addedBy: addingAs || undefined,
    };
    setCustomWords((prev) => [...prev, entry]);
    setCustomWordInput("");
  }

  function removeCustomWord(word: string) {
    setCustomWords((prev) => prev.filter((e) => e.word !== word));
  }

  const canStart =
    players.length >= 3 &&
    (wordSource === "category" || customWords.length >= 1);

  return (
    <div className="flex flex-col flex-1 p-4 gap-6 max-w-md mx-auto w-full">
      <div className="flex items-center justify-between pt-6">
        <h1 className={`${t.appName.length > 12 ? "text-2xl" : "text-3xl"} font-bold`}>{t.appName}</h1>
        <div className="flex gap-2">
          <LanguagePicker />
          <FunModePicker />
        </div>
      </div>

      {/* Players */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">
            {t.playersCount(players.length)}
          </h2>
          {players.length < MAX_LOCAL_PLAYERS && !showAddForm && (
            <button
              onPointerDown={(e) => { e.preventDefault(); setShowAddForm(true); }}
              className="text-[var(--card)] px-4 py-2 rounded-xl text-sm font-medium"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {t.addPlayer}
            </button>
          )}
        </div>

        {showAddForm && (
          <div ref={addFormRef} className="rounded-2xl p-4 mb-3 flex flex-col gap-3 bg-[var(--card)]">
            <textarea
              rows={newName.includes("\n") ? 5 : 1}
              placeholder={t.playerNamePlaceholder}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  addPlayer();
                }
              }}
              className="rounded-xl px-4 py-3 text-base w-full resize-none bg-[var(--card-2)] text-[var(--foreground)] placeholder-slate-400"
            />
            <p className="text-xs text-[var(--text-muted)]">{t.pasteNamesHint}</p>
            <div>
              <p className="text-xs mb-2 text-[var(--text-muted)]">{t.chooseEmoji}</p>
              <div className="grid grid-cols-8 gap-1">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => setNewEmoji(emoji)}
                    className="text-2xl p-1 rounded-lg"
                    style={{ backgroundColor: newEmoji === emoji ? 'var(--accent)' : 'var(--card-2)' }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowAddForm(false);
                  setNewName("");
                }}
                className="flex-1 py-3 rounded-xl font-medium bg-[var(--card-2)] text-[var(--foreground)]"
              >
                {t.cancel}
              </button>
              <button
                onClick={addPlayer}
                disabled={newNames.length === 0}
                className="flex-1 disabled:opacity-40 text-[var(--card)] py-3 rounded-xl font-medium"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {t.add} {newNames.length > 1 ? `(${newNames.length})` : newEmoji}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {players.map((p) => (
            <div
              key={p.id}
              className="rounded-xl px-4 py-3 flex items-center justify-between bg-[var(--card)]"
            >
              <span className="text-xl">{p.emoji}</span>
              <span className="flex-1 ml-3 font-medium">{p.name}</span>
              <button
                onClick={() => removePlayer(p.id)}
                className="text-[var(--text-muted)] active:text-red-400 text-lg px-1"
                aria-label={`Remove ${p.name}`}
              >
                ✕
              </button>
            </div>
          ))}
          {players.length === 0 && (
            <p className="text-[var(--text-muted)] text-sm text-center py-4">
              {t.atLeast3Players}
            </p>
          )}
          {players.length > 0 && players.length < 3 && (
            <p className="text-[var(--text-muted)] text-xs text-center">
              {t.morePlayersNeeded(3 - players.length)}
            </p>
          )}
        </div>
      </section>

      {/* Word source */}
      <section>
        <h2 className="text-lg font-semibold mb-3">{t.wordSource}</h2>
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setWordSource("category")}
            className={`flex-1 py-3 rounded-xl font-medium text-sm ${
              wordSource === "category"
                ? "text-[var(--card)]"
                : "bg-[var(--card)] text-[var(--text-muted)]"
            }`}
            style={wordSource === "category" ? { backgroundColor: 'var(--accent)' } : {}}
          >
            {t.categories}
          </button>
          <button
            onClick={() => setWordSource("custom")}
            className={`flex-1 py-3 rounded-xl font-medium text-sm ${
              wordSource === "custom"
                ? "text-[var(--card)]"
                : "bg-[var(--card)] text-[var(--text-muted)]"
            }`}
            style={wordSource === "custom" ? { backgroundColor: 'var(--accent)' } : {}}
          >
            {t.customWords}
          </button>
        </div>

        {wordSource === "category" && (
          <CategorySelect value={category} onChange={setCategory} />
        )}

        {wordSource === "custom" && (
          <div className="flex flex-col gap-3">
            {/* Who is adding? — only shown when players exist */}
            {players.length > 0 && (
              <div>
                <p className="text-xs text-[var(--text-muted)] mb-2">{t.whoIsAdding}</p>
                <div className="flex flex-wrap gap-2">
                  {players.map((p) => {
                    const isActive = addingAs === p.id || (!addingAs && p.id === players[0].id);
                    return (
                      <button
                        key={p.id}
                        onClick={() => setAddingAs(p.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium transition-all"
                        style={{
                          backgroundColor: isActive ? "var(--accent)" : "var(--card)",
                          color: isActive ? "var(--card)" : "var(--foreground)",
                        }}
                      >
                        <span>{p.emoji}</span>
                        <span>{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Word input */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder={t.addAWord}
                value={customWordInput}
                onChange={(e) => setCustomWordInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addCustomWord()}
                className="flex-1 min-w-0 rounded-xl px-4 py-3 text-base bg-[var(--card)] text-[var(--foreground)]"
                maxLength={30}
              />
              <button
                onClick={addCustomWord}
                disabled={!customWordInput.trim()}
                className="disabled:opacity-40 text-[var(--card)] px-5 py-3 rounded-xl font-medium"
                style={{ backgroundColor: "var(--accent)" }}
              >
                {t.add}
              </button>
            </div>

            {/* Added words — shown as masked emojis */}
            {customWords.length > 0 && (
              <>
                <p className="text-xs text-[var(--text-muted)]">{t.wordHiddenHint}</p>
                <div className="flex flex-wrap gap-2">
                  {customWords.map((entry) => (
                    <span
                      key={entry.word}
                      className="text-sm px-3 py-1 rounded-full flex items-center gap-2 bg-[var(--card)]"
                      title={entry.word}
                    >
                      <span className="text-xl">{entry.maskEmoji}</span>
                      <button
                        onClick={() => removeCustomWord(entry.word)}
                        className="text-[var(--text-muted)] active:text-red-400"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </>
            )}
            {customWords.length === 0 && (
              <p className="text-[var(--text-muted)] text-sm">{t.addAtLeast1Word}</p>
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">{t.settings}</h2>
        <ImposterOptions
          playerCount={players.length}
          imposterCount={imposterCount}
          showHint={showHint}
          onCount={setImposterCount}
          onHint={setShowHint}
          t={t}
        />
      </section>

      {/* Start buttons */}
      <div className="mt-auto pb-8 flex flex-col gap-3">
        <button
          onClick={() =>
            onStart({ players, wordSource, category, customWords, imposterCount, showHint })
          }
          disabled={!canStart}
          className="w-full disabled:opacity-40 disabled:cursor-not-allowed text-[var(--card)] text-lg font-bold py-5 rounded-2xl"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {t.startGame}
        </button>
        {onCreateRoom && onJoinRoom && (
          <>
            <MultiplayerPicker
              label={t.createOnlineRoom}
              onCreate={() => setHostModalOpen(true)}
              onJoin={onJoinRoom}
              t={t}
            />

            {hostModalOpen && (
              <div className="w-full bg-[var(--card)] rounded-2xl p-4 mt-2 border border-[var(--card-2)]">
                <p className="text-sm font-semibold mb-2">{t.createRoom}</p>
                <input
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder={t.playerNamePlaceholder}
                  className="w-full px-3 py-2 rounded-xl mb-3 bg-[var(--card-2)] text-[var(--foreground)]"
                  maxLength={20}
                />

                <div className="flex flex-wrap gap-2 mb-3">
                  {EMOJIS.map((e) => (
                    <button
                      key={e}
                      onClick={() => setHostEmoji(e)}
                      className={`text-2xl p-2 rounded-md ${hostEmoji === e ? "ring-2 ring-[var(--accent)] scale-105" : "opacity-70"}`}
                    >
                      {e}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setHostModalOpen(false)}
                    className="flex-1 py-3 rounded-xl bg-[var(--card-2)] text-[var(--text-muted)]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    onClick={() => {
                      setHostModalOpen(false);
                      // Call parent with host info as second arg; parent may accept it
                      // @ts-ignore allow optional host param
                      onCreateRoom?.({ players: [], wordSource, category, customWords, imposterCount, showHint }, { name: hostName || "Host", emoji: hostEmoji });
                    }}
                    className="flex-1 py-3 rounded-xl font-bold text-[var(--card)]"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {t.createRoom}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
