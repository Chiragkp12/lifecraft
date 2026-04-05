import { create } from "zustand";
import type { PlayerData, InventoryItem, Quest, Building, BuildingType, NPCData, WorldData, ChatMsg } from "./api";

export type GameMode = "social" | "rpg" | "city_builder" | "battle_royale";
export type UIPanel = "none" | "inventory" | "quests" | "buildings" | "map" | "chat" | "leaderboard" | "settings" | "marketplace" | "npc_dialogue";

interface GameState {
  // Auth
  playerId: string | null;
  username: string | null;
  isLoggedIn: boolean;

  // Player data
  player: PlayerData | null;
  inventory: InventoryItem[];
  playerResources: Record<string, number>;

  // Game mode
  gameMode: GameMode;
  activePanel: UIPanel;

  // World
  worldData: WorldData | null;
  npcs: NPCData[];
  otherPlayers: Record<string, { x: number; y: number; z: number; rotation_y: number; health: number; username: string; mode: string; is_alive: boolean }>;

  // Quests
  availableQuests: Quest[];
  activeQuests: Quest[];

  // Buildings
  buildingTypes: BuildingType[];
  playerBuildings: Building[];
  buildMode: boolean;
  selectedBuildingType: string | null;

  // Chat
  chatMessages: ChatMsg[];
  chatChannel: string;

  // UI
  notifications: { id: string; message: string; type: "info" | "success" | "warning" | "error" }[];
  npcDialogue: { npcId: string; dialogue: string; npcType: string } | null;
  combatLog: string[];

  // Battle Royale
  battleSessionId: string | null;
  battleState: { safe_zone_radius: number; player_count: number; alive_count: number; phase: number } | null;

  // Connected
  wsConnected: boolean;

  // Actions
  setAuth: (playerId: string, username: string) => void;
  logout: () => void;
  setPlayer: (player: PlayerData) => void;
  setInventory: (items: InventoryItem[]) => void;
  setResources: (res: Record<string, number>) => void;
  setGameMode: (mode: GameMode) => void;
  setActivePanel: (panel: UIPanel) => void;
  setWorldData: (data: WorldData) => void;
  setNPCs: (npcs: NPCData[]) => void;
  setOtherPlayers: (players: Record<string, { x: number; y: number; z: number; rotation_y: number; health: number; username: string; mode: string; is_alive: boolean }>) => void;
  setAvailableQuests: (quests: Quest[]) => void;
  setActiveQuests: (quests: Quest[]) => void;
  setBuildingTypes: (types: BuildingType[]) => void;
  setPlayerBuildings: (buildings: Building[]) => void;
  setBuildMode: (on: boolean) => void;
  setSelectedBuildingType: (id: string | null) => void;
  addChatMessage: (msg: ChatMsg) => void;
  setChatChannel: (ch: string) => void;
  addNotification: (message: string, type?: "info" | "success" | "warning" | "error") => void;
  removeNotification: (id: string) => void;
  setNPCDialogue: (d: { npcId: string; dialogue: string; npcType: string } | null) => void;
  addCombatLog: (msg: string) => void;
  setBattleSession: (id: string | null) => void;
  setBattleState: (state: { safe_zone_radius: number; player_count: number; alive_count: number; phase: number } | null) => void;
  setWSConnected: (c: boolean) => void;
}

let notifId = 0;

export const useGameStore = create<GameState>((set) => ({
  playerId: null,
  username: null,
  isLoggedIn: false,
  player: null,
  inventory: [],
  playerResources: {},
  gameMode: "social",
  activePanel: "none",
  worldData: null,
  npcs: [],
  otherPlayers: {},
  availableQuests: [],
  activeQuests: [],
  buildingTypes: [],
  playerBuildings: [],
  buildMode: false,
  selectedBuildingType: null,
  chatMessages: [],
  chatChannel: "global",
  notifications: [],
  npcDialogue: null,
  combatLog: [],
  battleSessionId: null,
  battleState: null,
  wsConnected: false,

  setAuth: (playerId, username) => set({ playerId, username, isLoggedIn: true }),
  logout: () => set({ playerId: null, username: null, isLoggedIn: false, player: null }),
  setPlayer: (player) => set({ player }),
  setInventory: (inventory) => set({ inventory }),
  setResources: (playerResources) => set({ playerResources }),
  setGameMode: (gameMode) => set({ gameMode }),
  setActivePanel: (activePanel) => set({ activePanel }),
  setWorldData: (worldData) => set({ worldData }),
  setNPCs: (npcs) => set({ npcs }),
  setOtherPlayers: (otherPlayers) => set({ otherPlayers }),
  setAvailableQuests: (availableQuests) => set({ availableQuests }),
  setActiveQuests: (activeQuests) => set({ activeQuests }),
  setBuildingTypes: (buildingTypes) => set({ buildingTypes }),
  setPlayerBuildings: (playerBuildings) => set({ playerBuildings }),
  setBuildMode: (buildMode) => set({ buildMode }),
  setSelectedBuildingType: (selectedBuildingType) => set({ selectedBuildingType }),
  addChatMessage: (msg) =>
    set((s) => ({ chatMessages: [...s.chatMessages.slice(-99), msg] })),
  setChatChannel: (chatChannel) => set({ chatChannel }),
  addNotification: (message, type = "info") => {
    const id = `n${++notifId}`;
    set((s) => ({ notifications: [...s.notifications, { id, message, type }] }));
    setTimeout(() => {
      set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }));
    }, 4000);
  },
  removeNotification: (id) =>
    set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
  setNPCDialogue: (npcDialogue) => set({ npcDialogue, activePanel: npcDialogue ? "npc_dialogue" : "none" }),
  addCombatLog: (msg) =>
    set((s) => ({ combatLog: [...s.combatLog.slice(-49), msg] })),
  setBattleSession: (battleSessionId) => set({ battleSessionId }),
  setBattleState: (battleState) => set({ battleState }),
  setWSConnected: (wsConnected) => set({ wsConnected }),
}));
