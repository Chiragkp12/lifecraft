import { useGameStore } from "../../store";
import { X, MessageCircle } from "lucide-react";

export function NPCDialoguePanel() {
  const npcDialogue = useGameStore((s) => s.npcDialogue);
  const setNPCDialogue = useGameStore((s) => s.setNPCDialogue);

  if (!npcDialogue) return null;

  const npcTypeLabel = {
    friendly: "Friendly NPC",
    merchant: "Merchant",
    quest_giver: "Quest Giver",
    guard: "Guard",
    enemy: "Enemy",
  }[npcDialogue.npcType] || npcDialogue.npcType;

  return (
    <div className="fixed bottom-32 left-1/2 -translate-x-1/2 w-[500px] bg-slate-900/95 backdrop-blur-md border border-slate-700/50 rounded-xl z-30 pointer-events-auto animate-in slide-in-from-bottom duration-200">
      <div className="flex items-center justify-between p-3 border-b border-slate-700/50">
        <div className="flex items-center gap-2">
          <MessageCircle size={16} className="text-purple-400" />
          <span className="text-sm font-bold text-white">{npcTypeLabel}</span>
        </div>
        <button onClick={() => setNPCDialogue(null)} className="text-slate-400 hover:text-white">
          <X size={16} />
        </button>
      </div>
      <div className="p-4">
        <p className="text-slate-200 text-sm leading-relaxed">{npcDialogue.dialogue}</p>
      </div>
      <div className="p-3 border-t border-slate-700/50 flex gap-2">
        <button
          onClick={() => setNPCDialogue(null)}
          className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition"
        >
          Close
        </button>
      </div>
    </div>
  );
}
