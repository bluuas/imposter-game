"use client";

import { getWordCategories } from "@/data/words";
import { clampImposters, maxImposters } from "@/lib/game";
import type { Translations } from "@/lib/i18n";
import { useLanguage } from "./LanguageProvider";

/** Category dropdown; "all" stands for every category. */
export function CategorySelect({ value, onChange }: {
  value: string;
  onChange: (category: string) => void;
}) {
  const { locale, t } = useLanguage();
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={t.category}
      className="w-full rounded-xl px-4 py-3 bg-[var(--card)] text-[var(--foreground)]"
    >
      <option value="all">{t.allCategories}</option>
      {getWordCategories(locale).map((c) => (
        <option key={c.key} value={c.key}>{c.name}</option>
      ))}
    </select>
  );
}

/** Number of imposters + hint switch, shared by single-device setup and room lobby. */
export function ImposterOptions({ playerCount, imposterCount, showHint, onCount, onHint, t }: {
  playerCount: number;
  imposterCount: number;
  showHint: boolean;
  onCount: (n: number) => void;
  onHint: (on: boolean) => void;
  t: Translations;
}) {
  const count = clampImposters(imposterCount, playerCount);
  const stepClass = "w-11 h-11 rounded-xl text-xl font-bold bg-[var(--card-2)] text-[var(--foreground)] disabled:opacity-40";

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-xl px-4 py-3 flex items-center gap-3 bg-[var(--card)]">
        <span className="flex-1 text-sm font-medium">{t.imposterCount}</span>
        <button onClick={() => onCount(count - 1)} disabled={count <= 1} className={stepClass} aria-label={`${t.imposterCount} −`}>−</button>
        <span className="w-6 text-center text-lg font-bold">{count}</span>
        <button onClick={() => onCount(count + 1)} disabled={count >= maxImposters(playerCount)} className={stepClass} aria-label={`${t.imposterCount} +`}>+</button>
      </div>
      <button
        role="switch"
        aria-checked={showHint}
        onClick={() => onHint(!showHint)}
        className="rounded-xl px-4 py-3 min-h-14 flex items-center gap-3 text-left bg-[var(--card)]"
      >
        <span className="flex-1">
          <span className="block text-sm font-medium">{t.showHint}</span>
          {showHint && <span className="block text-xs text-[var(--text-muted)]">{t.customNoHint}</span>}
        </span>
        <span
          className="w-12 h-7 p-1 rounded-full transition-colors"
          style={{ backgroundColor: showHint ? "var(--accent)" : "var(--card-2)" }}
        >
          <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${showHint ? "translate-x-5" : ""}`} />
        </span>
      </button>
    </div>
  );
}
