import { useState } from "react";
import { useGameStore } from "../../store";
import { quests as questsApi } from "../../api";
import { X, Plus, Check } from "lucide-react";

export function QuestsPanel() {
  const [tab, setTab] = useState<"active" | "available">("active");
  const playerId = useGameStore((s) => s.playerId);
  const player = useGameStore((s) => s.player);
  const activeQuests = useGameStore((s) => s.activeQuests);
  const availableQuests = useGameStore((s) => s.availableQuests);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const setActiveQuests = useGameStore((s) => s.setActiveQuests);
  const setAvailableQuests = useGameStore((s) => s.setAvailableQuests);
  const addNotification = useGameStore((s) => s.addNotification);

  const handleAccept = async (questId: string) => {
    if (!playerId) return;
    try {
      await questsApi.accept(playerId, questId);
      addNotification("Quest accepted!", "success");
      const [active, available] = await Promise.all([
        questsApi.getPlayerQuests(playerId),
        questsApi.getAvailable(player?.level ?? 1),
      ]);
      setActiveQuests(active);
      setAvailableQuests(available);
    } catch (err) {
      addNotification(err instanceof Error ? err.message : "Failed", "error");
    }
  };

  const handleComplete = async (questId: string) => {
    if (!playerId) return;
    try {
      const result = await questsApi.complete(playerId, questId);
      addNotification(`Quest complete! +${(result as Record<string, unknown>).gold_reward || 0}g +${(result as Record<string, unknown>).experience_reward || 0}xp`, "success");
      const active = await questsApi.getPlayerQuests(playerId);
      setActiveQuests(active);
    } catch (err) {
      addNotification(err instanceof Error ? err.message : "Failed", "error");
    }
  };

  const handleGenerate = async () => {
    try {
      const quest = await questsApi.generate(player?.level ?? 1);
      addNotification(`New quest: ${quest.title}`, "info");
      const available = await questsApi.getAvailable(player?.level ?? 1);
      setAvailableQuests(available);
    } catch (err) {
      addNotification(err instanceof Error ? err.message : "Failed", "error");
    }
  };

  const questList = tab === "active" ? activeQuests : availableQuests;

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-slate-900/95 backdrop-blur-md border-l border-slate-700/50 z-30 flex flex-col pointer-events-auto animate-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
        <h2 className="text-lg font-bold text-white">Quests</h2>
        <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white transition">
          <X size={20} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-700/50">
        <button
          onClick={() => setTab("active")}
          className={`flex-1 py-2 text-sm font-medium transition ${tab === "active" ? "text-purple-400 border-b-2 border-purple-400" : "text-slate-400 hover:text-white"}`}
        >
          Active ({activeQuests.length})
        </button>
        <button
          onClick={() => setTab("available")}
          className={`flex-1 py-2 text-sm font-medium transition ${tab === "available" ? "text-purple-400 border-b-2 border-purple-400" : "text-slate-400 hover:text-white"}`}
        >
          Available ({availableQuests.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {questList.length === 0 ? (
          <div className="text-slate-400 text-center py-8">
            {tab === "active" ? "No active quests" : "No quests available"}
          </div>
        ) : (
          questList.map((q) => (
            <div key={q.id} className="bg-slate-800/60 rounded-lg p-3 border border-slate-700/50">
              <div className="flex justify-between items-start">
                <div className="text-sm font-medium text-white">{q.title}</div>
                <span className="text-xs text-amber-400">Lv.{q.min_level}</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{q.description}</p>
              <div className="flex gap-2 mt-2 text-xs">
                <span className="text-amber-300">+{q.reward_gold}g</span>
                <span className="text-blue-300">+{q.reward_experience}xp</span>
              </div>
              {/* Objectives */}
              {q.objectives && q.objectives.length > 0 && (
                <div className="mt-2 space-y-1">
                  {q.objectives.map((obj, i) => (
                    <div key={i} className="text-xs text-slate-300 flex items-center gap-1">
                      {obj.current >= obj.count ? (
                        <Check size={12} className="text-green-400" />
                      ) : (
                        <span className="w-3 h-3 rounded-full border border-slate-500 inline-block" />
                      )}
                      <span className="capitalize">{obj.type}</span>
                      {obj.target && <span>: {obj.target}</span>}
                      <span className="ml-auto text-slate-500">{obj.current}/{obj.count}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2">
                {tab === "available" ? (
                  <button
                    onClick={() => handleAccept(q.id)}
                    className="w-full py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs rounded transition flex items-center justify-center gap-1"
                  >
                    <Plus size={12} /> Accept Quest
                  </button>
                ) : (
                  <button
                    onClick={() => handleComplete(q.id)}
                    className="w-full py-1.5 bg-green-600 hover:bg-green-500 text-white text-xs rounded transition flex items-center justify-center gap-1"
                  >
                    <Check size={12} /> Complete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {tab === "available" && (
        <div className="p-4 border-t border-slate-700/50">
          <button
            onClick={handleGenerate}
            className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm rounded-lg transition"
          >
            Generate Dynamic Quest
          </button>
        </div>
      )}
    </div>
  );
}
