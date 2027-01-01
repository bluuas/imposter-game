"use client";

import { Player, LocalGameData } from "@/lib/types";
import { evaluateVotes } from "@/lib/game";
import { getThemedTexts } from "@/lib/i18n";
import { useLanguage } from "./LanguageProvider";

type Props = {
  players: Player[];
  gameData: LocalGameData;
  imposterTally: Record<string, number>;
  category?: string;
  onPlayAgain: () => void;
};

export default function ResultPhase({ players, gameData, imposterTally, category, onPlayAgain }: Props) {
  const { word, imposterIds, votes } = gameData;
  const imposters = players.filter((p) => imposterIds.includes(p.id));

  const { tally, tie, caught: imposterCaught } = evaluateVotes(votes, imposterIds);
  const maxVotes = Math.max(1, ...Object.values(tally));
  const { t: baseT } = useLanguage();
  const t = getThemedTexts(baseT, category);

  const sortedPlayers = [...players].sort(
    (a, b) => (tally[b.id] ?? 0) - (tally[a.id] ?? 0)
  );

  return (
    <div className="flex flex-col min-h-dvh p-6 max-w-md mx-auto w-full items-center">
      <h1 className="text-2xl font-bold text-center pt-6 mb-6">{t.results}</h1>

      {/* Outcome */}
      <div
        className={`w-full rounded-3xl p-6 text-center mb-6 ${
          imposterCaught
            ? "bg-emerald-950 border border-emerald-700"
            : "bg-red-950 border border-red-700"
        }`}
      >
        <p className="text-5xl mb-2">{imposterCaught ? "🎉" : "😈"}</p>
        <p className="text-2xl font-bold">
          {imposterCaught ? t.imposterCaught : t.imposterWins}
        </p>
        <p className="text-slate-300 mt-1 text-sm">
          {imposterCaught ? t.groupWorkedItOut : tie ? t.voteTie : t.blendedIn}
        </p>
      </div>

      {/* Secret word */}
      <div className="w-full rounded-2xl p-4 text-center mb-4 bg-[var(--card)]">
        <p className="text-[var(--text-muted)] text-sm">{t.secretWordWas}</p>
        <p className="text-2xl font-bold mt-1">{word}</p>
      </div>

      {/* Imposter identity */}
      <div className="w-full rounded-2xl p-4 flex flex-col gap-2 mb-6 bg-[var(--card)]">
        <p className="text-[var(--text-muted)] text-xs">
          {imposters.length > 1 ? t.theImpostersWere : t.theImposterWas}
        </p>
        {imposters.map((p) => (
          <div key={p.id} className="flex items-center gap-4">
            <span className="text-4xl">{p.emoji}</span>
            <p className="text-xl font-bold">{p.name}</p>
            <span className="ml-auto text-red-400 font-bold text-sm">🕵️ {t.imposter}</span>
          </div>
        ))}
      </div>

      {/* Vote breakdown */}
      <div className="w-full flex flex-col gap-2 mb-8">
        <p className="text-[var(--text-muted)] text-sm font-medium mb-1">{t.votes} <span className="text-xs font-normal">({t.imposterTallyHint})</span></p>
        {sortedPlayers.map((p) => (
          <div key={p.id} className="flex items-center gap-3">
            <span className="text-xl">{p.emoji}</span>
            <span className="flex-1 text-sm">
              {p.name}
              {imposterTally[p.id] > 0 && (
                <span className={`ml-2 text-xs ${imposterIds.includes(p.id) ? "text-red-400 font-bold" : "text-[var(--text-muted)]"}`}>
                  🕵️ {imposterTally[p.id]}×
                </span>
              )}
            </span>
            <div className="flex items-center gap-2">
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  backgroundColor: 'var(--accent)',
                  width: `${((tally[p.id] ?? 0) / maxVotes) * 80}px`,
                  minWidth: "4px",
                }}
              />
              <span className="text-sm w-4 text-right text-[var(--text-muted)]">
                {tally[p.id] ?? 0}
              </span>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={onPlayAgain}
        className="w-full text-[var(--card)] text-lg font-bold py-5 rounded-2xl"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        {t.playAgain}
      </button>
    </div>
  );
}
