import { useGameStore, type GameMode, type UIPanel } from "../store";
import { Heart, Shield, Zap, Coins, Building2, ScrollText, Map, MessageSquare, Trophy, Settings, ShoppingBag, Sun, Moon, CloudRain, CloudSnow, Cloud, CloudFog, CloudLightning, Users } from "lucide-react";

const modeLabels: Record<GameMode, { label: string; color: string }> = {
  social: { label: "Social", color: "bg-green-600" },
  rpg: { label: "RPG", color: "bg-purple-600" },
  city_builder: { label: "City Builder", color: "bg-amber-600" },
  battle_royale: { label: "Battle Royale", color: "bg-red-600" },
};

const weatherIcons: Record<string, typeof Sun> = {
  clear: Sun,
  cloudy: Cloud,
  rain: CloudRain,
  storm: CloudLightning,
  fog: CloudFog,
  snow: CloudSnow,
};

export function GameHUD() {
  const player = useGameStore((s) => s.player);
  const gameMode = useGameStore((s) => s.gameMode);
  const activePanel = useGameStore((s) => s.activePanel);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const setGameMode = useGameStore((s) => s.setGameMode);
  const worldData = useGameStore((s) => s.worldData);
  const notifications = useGameStore((s) => s.notifications);
  const combatLog = useGameStore((s) => s.combatLog);
  const wsConnected = useGameStore((s) => s.wsConnected);
  const playerResources = useGameStore((s) => s.playerResources);
  const battleState = useGameStore((s) => s.battleState);

  if (!player) return null;

  const healthPct = (player.health / player.max_health) * 100;
  const manaPct = (player.mana / player.max_mana) * 100;
  const xpPct = (player.experience / (player.level * 100)) * 100;

  const WeatherIcon = weatherIcons[worldData?.weather || "clear"] || Sun;
  const timeOfDay = worldData?.time_of_day ?? 12;
  const isNight = timeOfDay < 6 || timeOfDay >= 20;

  const togglePanel = (panel: UIPanel) => {
    setActivePanel(activePanel === panel ? "none" : panel);
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-20" style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 flex items-start justify-between p-3 pointer-events-auto">
        {/* Player stats */}
        <div className="bg-slate-900/85 backdrop-blur-sm rounded-xl p-3 border border-slate-700/50 min-w-64">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
              {player.level}
            </div>
            <div>
              <div className="text-white font-semibold text-sm">{player.username}</div>
              <div className="text-xs text-slate-400">Level {player.level}</div>
            </div>
            <div className={`ml-auto px-2 py-0.5 rounded text-xs text-white ${modeLabels[gameMode].color}`}>
              {modeLabels[gameMode].label}
            </div>
          </div>

          {/* Health */}
          <div className="flex items-center gap-2 mb-1">
            <Heart size={14} className="text-red-400 shrink-0" />
            <div className="flex-1 h-3 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all duration-300 rounded-full" style={{ width: `${healthPct}%` }} />
            </div>
            <span className="text-xs text-slate-300 w-16 text-right">{player.health}/{player.max_health}</span>
          </div>

          {/* Mana */}
          <div className="flex items-center gap-2 mb-1">
            <Zap size={14} className="text-blue-400 shrink-0" />
            <div className="flex-1 h-3 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-300 rounded-full" style={{ width: `${manaPct}%` }} />
            </div>
            <span className="text-xs text-slate-300 w-16 text-right">{player.mana}/{player.max_mana}</span>
          </div>

          {/* XP */}
          <div className="flex items-center gap-2">
            <Shield size={14} className="text-amber-400 shrink-0" />
            <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-500 rounded-full" style={{ width: `${xpPct}%` }} />
            </div>
            <span className="text-xs text-slate-400 w-16 text-right">{player.experience} XP</span>
          </div>

          {/* Gold & Stats */}
          <div className="flex items-center gap-3 mt-2 text-xs">
            <span className="flex items-center gap-1 text-amber-300"><Coins size={12} /> {player.gold}</span>
            <span className="text-slate-500">|</span>
            <span className="text-red-300">STR {player.strength}</span>
            <span className="text-green-300">AGI {player.agility}</span>
            <span className="text-blue-300">INT {player.intelligence}</span>
          </div>
        </div>

        {/* World info */}
        <div className="bg-slate-900/85 backdrop-blur-sm rounded-xl p-3 border border-slate-700/50">
          <div className="flex items-center gap-3 text-sm">
            {isNight ? <Moon size={16} className="text-indigo-300" /> : <Sun size={16} className="text-amber-300" />}
            <span className="text-slate-300">{Math.floor(timeOfDay)}:{String(Math.floor((timeOfDay % 1) * 60)).padStart(2, "0")}</span>
            <span className="text-slate-600">|</span>
            <WeatherIcon size={16} className="text-slate-300" />
            <span className="text-slate-300 capitalize">{worldData?.weather || "clear"}</span>
            <span className="text-slate-600">|</span>
            <Users size={14} className="text-green-400" />
            <span className="text-green-300">{worldData?.online_players ?? 0}</span>
          </div>
          {wsConnected && <div className="text-xs text-green-400 mt-1 text-right">Connected</div>}
          {!wsConnected && <div className="text-xs text-red-400 mt-1 text-right">Disconnected</div>}
        </div>
      </div>

      {/* Resources bar (City Builder mode) */}
      {gameMode === "city_builder" && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-slate-900/85 backdrop-blur-sm rounded-lg px-4 py-2 border border-slate-700/50 flex gap-4 text-xs pointer-events-auto">
          {Object.entries(playerResources).map(([key, val]) => (
            <div key={key} className="flex items-center gap-1">
              <span className="text-amber-300 capitalize">{key}:</span>
              <span className="text-white font-medium">{val}</span>
            </div>
          ))}
        </div>
      )}

      {/* Battle Royale overlay */}
      {gameMode === "battle_royale" && battleState && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-red-900/80 backdrop-blur-sm rounded-lg px-6 py-3 border border-red-500/50 text-center pointer-events-auto">
          <div className="text-red-200 text-sm font-bold">BATTLE ROYALE - Phase {battleState.phase}</div>
          <div className="text-white text-xs mt-1">
            Alive: {battleState.alive_count}/{battleState.player_count} | Zone: {Math.round(battleState.safe_zone_radius)}m
          </div>
        </div>
      )}

      {/* Bottom toolbar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-auto">
        {[
          { panel: "inventory" as UIPanel, icon: ShoppingBag, label: "Inventory", key: "I" },
          { panel: "quests" as UIPanel, icon: ScrollText, label: "Quests", key: "J" },
          { panel: "buildings" as UIPanel, icon: Building2, label: "Build", key: "B" },
          { panel: "map" as UIPanel, icon: Map, label: "Map", key: "M" },
          { panel: "chat" as UIPanel, icon: MessageSquare, label: "Chat", key: "T" },
          { panel: "marketplace" as UIPanel, icon: Coins, label: "Market", key: "P" },
          { panel: "leaderboard" as UIPanel, icon: Trophy, label: "Ranks", key: "L" },
          { panel: "settings" as UIPanel, icon: Settings, label: "Settings", key: "," },
        ].map(({ panel, icon: Icon, label, key }) => (
          <button
            key={panel}
            onClick={() => togglePanel(panel)}
            className={`flex flex-col items-center px-3 py-2 rounded-lg transition-all ${
              activePanel === panel
                ? "bg-purple-600 text-white shadow-lg shadow-purple-900/50"
                : "bg-slate-800/80 text-slate-400 hover:bg-slate-700/80 hover:text-white"
            } border border-slate-600/30`}
            title={`${label} (${key})`}
          >
            <Icon size={18} />
            <span className="text-xs mt-0.5">{label}</span>
          </button>
        ))}
      </div>

      {/* Mode switcher */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-1 pointer-events-auto">
        {(Object.entries(modeLabels) as [GameMode, { label: string; color: string }][]).map(([mode, { label, color }]) => (
          <button
            key={mode}
            onClick={() => setGameMode(mode)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              gameMode === mode
                ? `${color} text-white shadow-lg`
                : "bg-slate-800/70 text-slate-400 hover:text-white border border-slate-600/30"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Notifications */}
      <div className="absolute top-24 right-4 flex flex-col gap-2 pointer-events-auto max-w-72">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`px-4 py-2 rounded-lg text-sm animate-in slide-in-from-right border ${
              n.type === "success" ? "bg-green-900/80 border-green-500/50 text-green-200" :
              n.type === "error" ? "bg-red-900/80 border-red-500/50 text-red-200" :
              n.type === "warning" ? "bg-amber-900/80 border-amber-500/50 text-amber-200" :
              "bg-slate-800/80 border-slate-600/50 text-slate-200"
            }`}
          >
            {n.message}
          </div>
        ))}
      </div>

      {/* Combat log */}
      {combatLog.length > 0 && (
        <div className="absolute bottom-24 left-4 bg-slate-900/70 rounded-lg p-2 max-w-80 max-h-32 overflow-y-auto pointer-events-auto border border-slate-700/30">
          {combatLog.slice(-5).map((msg, i) => (
            <div key={i} className="text-xs text-slate-300 py-0.5">{msg}</div>
          ))}
        </div>
      )}

      {/* Controls help */}
      <div className="absolute bottom-4 left-4 text-xs text-slate-500 pointer-events-none">
        <div>WASD / Arrows: Move | Shift: Sprint</div>
        <div>Click NPC: Interact | I: Inventory | B: Build</div>
      </div>
    </div>
  );
}
