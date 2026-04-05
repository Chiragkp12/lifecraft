import { useState, useEffect } from "react";
import { useGameStore } from "../../store";
import { leaderboard as leaderboardApi } from "../../api";
import { X, Trophy } from "lucide-react";

const categories = [
  { key: "kills", label: "Kills" },
  { key: "wins", label: "Wins" },
  { key: "level", label: "Level" },
  { key: "gold", label: "Gold" },
];

export function LeaderboardPanel() {
  const [category, setCategory] = useState("kills");
  const [entries, setEntries] = useState<{ rank: number; player_id: string; username: string; score: number }[]>([]);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const playerId = useGameStore((s) => s.playerId);

  useEffect(() => {
    leaderboardApi.get(category).then(setEntries).catch(() => {});
  }, [category]);

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-slate-900/95 backdrop-blur-md border-l border-slate-700/50 z-30 flex flex-col pointer-events-auto animate-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><Trophy size={20} className="text-amber-400" /> Leaderboard</h2>
        <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white">
          <X size={20} />
        </button>
      </div>

      <div className="flex border-b border-slate-700/50">
        {categories.map((c) => (
          <button
            key={c.key}
            onClick={() => setCategory(c.key)}
            className={`flex-1 py-2 text-xs font-medium transition ${
              category === c.key ? "text-amber-400 border-b-2 border-amber-400" : "text-slate-400 hover:text-white"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {entries.length === 0 ? (
          <div className="text-slate-400 text-center py-8">No entries yet</div>
        ) : (
          <div className="space-y-1">
            {entries.map((e) => (
              <div
                key={e.player_id}
                className={`flex items-center gap-3 p-2 rounded-lg ${
                  e.player_id === playerId ? "bg-purple-900/30 border border-purple-500/30" : "hover:bg-slate-800/50"
                }`}
              >
                <span className={`w-8 text-center font-bold ${
                  e.rank === 1 ? "text-amber-400" : e.rank === 2 ? "text-slate-300" : e.rank === 3 ? "text-amber-600" : "text-slate-500"
                }`}>
                  #{e.rank}
                </span>
                <span className="flex-1 text-sm text-white">{e.username}</span>
                <span className="text-sm font-medium text-amber-300">{e.score.toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
