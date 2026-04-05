import { useGameStore } from "../../store";
import { X, LogOut } from "lucide-react";
import { gameSocket } from "../../api";

export function SettingsPanel() {
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const logout = useGameStore((s) => s.logout);
  const player = useGameStore((s) => s.player);

  const handleLogout = () => {
    gameSocket.disconnect();
    logout();
  };

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-slate-900/95 backdrop-blur-md border-l border-slate-700/50 z-30 flex flex-col pointer-events-auto animate-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
        <h2 className="text-lg font-bold text-white">Settings</h2>
        <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Player Info */}
        {player && (
          <div className="bg-slate-800/60 rounded-lg p-4 border border-slate-700/50">
            <h3 className="text-sm font-semibold text-purple-300 mb-3">Player Info</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-400">Username</span><span className="text-white">{player.username}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Level</span><span className="text-white">{player.level}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Total Kills</span><span className="text-white">{player.total_kills}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Total Deaths</span><span className="text-white">{player.total_deaths}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Wins</span><span className="text-white">{player.total_wins}</span></div>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="bg-slate-800/60 rounded-lg p-4 border border-slate-700/50">
          <h3 className="text-sm font-semibold text-purple-300 mb-3">Controls</h3>
          <div className="space-y-1 text-xs text-slate-400">
            <div className="flex justify-between"><span>Move</span><span className="text-white">W A S D / Arrows</span></div>
            <div className="flex justify-between"><span>Strafe</span><span className="text-white">Q / E</span></div>
            <div className="flex justify-between"><span>Sprint</span><span className="text-white">Shift</span></div>
            <div className="flex justify-between"><span>Inventory</span><span className="text-white">I</span></div>
            <div className="flex justify-between"><span>Quests</span><span className="text-white">J</span></div>
            <div className="flex justify-between"><span>Build</span><span className="text-white">B</span></div>
            <div className="flex justify-between"><span>Map</span><span className="text-white">M</span></div>
            <div className="flex justify-between"><span>Chat</span><span className="text-white">T</span></div>
          </div>
        </div>

        {/* About */}
        <div className="bg-slate-800/60 rounded-lg p-4 border border-slate-700/50">
          <h3 className="text-sm font-semibold text-purple-300 mb-2">About</h3>
          <p className="text-xs text-slate-400">LifeCraft: The Living World Engine v1.0</p>
          <p className="text-xs text-slate-500 mt-1">Multi-genre fusion game with Battle Royale, RPG, City Builder, and Social modes.</p>
        </div>
      </div>

      <div className="p-4 border-t border-slate-700/50">
        <button
          onClick={handleLogout}
          className="w-full py-2.5 bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-300 rounded-lg text-sm transition flex items-center justify-center gap-2"
        >
          <LogOut size={16} /> Logout
        </button>
      </div>
    </div>
  );
}
