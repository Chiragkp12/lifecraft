const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
const WS_URL = API_URL.replace("http", "ws");

export interface PlayerData {
  id: string;
  username: string;
  display_name: string;
  level: number;
  experience: number;
  health: number;
  max_health: number;
  mana: number;
  max_mana: number;
  strength: number;
  agility: number;
  intelligence: number;
  gold: number;
  current_mode: string;
  position_x: number;
  position_y: number;
  position_z: number;
  is_online: boolean;
  total_kills: number;
  total_deaths: number;
  total_wins: number;
}

export interface InventoryItem {
  id: string;
  item_id: string;
  name: string;
  item_type: string;
  rarity: string;
  quantity: number;
  is_equipped: boolean;
  durability: number;
  base_damage: number;
  base_defense: number;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  quest_type: string;
  difficulty: number;
  min_level: number;
  reward_gold: number;
  reward_experience: number;
  objectives: { type: string; target?: string; count: number; current: number }[];
}

export interface BuildingType {
  id: string;
  name: string;
  building_type: string;
  max_level: number;
  cost_gold: number;
  cost_wood: number;
  cost_stone: number;
  size_x: number;
  size_z: number;
  production: Record<string, number>;
}

export interface Building {
  id: string;
  building_type_id: string;
  name: string;
  building_type: string;
  level: number;
  position_x: number;
  position_y: number;
  position_z: number;
  rotation: number;
  health: number;
  is_active: boolean;
}

export interface NPCData {
  npc_id: string;
  npc_type: string;
  state: string;
  x: number;
  z: number;
  health: number;
  max_health: number;
  target_id: string | null;
}

export interface WorldData {
  time_of_day: number;
  weather: string;
  weather_intensity: number;
  online_players: number;
  active_battles: number;
  active_events: unknown[];
  npcs?: NPCData[];
}

export interface ChatMsg {
  id: string;
  sender_id: string;
  sender_name: string;
  channel: string;
  content: string;
  timestamp: number;
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API error");
  }
  return res.json();
}

export const auth = {
  register: (username: string, email: string, password: string) =>
    api<{ access_token: string; player_id: string; username: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    }),
  login: (email: string, password: string) =>
    api<{ access_token: string; player_id: string; username: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
};

export const player = {
  get: (id: string) => api<PlayerData>(`/api/player/${id}`),
  getOnline: () => api<PlayerData[]>("/api/players/online"),
  updatePosition: (id: string, x: number, y: number, z: number, ry: number) =>
    api(`/api/player/${id}/position`, {
      method: "PUT",
      body: JSON.stringify({ x, y, z, rotation_y: ry }),
    }),
  switchMode: (id: string, mode: string) =>
    api(`/api/player/${id}/mode?mode=${mode}`, { method: "PUT" }),
};

export const inventory = {
  get: (playerId: string) => api<InventoryItem[]>(`/api/player/${playerId}/inventory`),
  useItem: (playerId: string, itemEntryId: string) =>
    api(`/api/player/${playerId}/inventory/use/${itemEntryId}`, { method: "POST" }),
  getAllItems: () => api<Record<string, unknown>[]>("/api/items"),
};

export const resources = {
  get: (playerId: string) => api<Record<string, number>>(`/api/player/${playerId}/resources`),
  gather: (playerId: string, type: string, amount: number) =>
    api(`/api/player/${playerId}/gather?resource_type=${type}&amount=${amount}`, { method: "POST" }),
};

export const quests = {
  getAvailable: (level: number) => api<Quest[]>(`/api/quests?player_level=${level}`),
  getPlayerQuests: (playerId: string) => api<Quest[]>(`/api/player/${playerId}/quests`),
  accept: (playerId: string, questId: string) =>
    api(`/api/player/${playerId}/quests/${questId}/accept`, { method: "POST" }),
  complete: (playerId: string, questId: string) =>
    api(`/api/player/${playerId}/quests/${questId}/complete`, { method: "POST" }),
  generate: (level: number) =>
    api<Quest>(`/api/quests/generate?player_level=${level}`, { method: "POST" }),
};

export const buildings = {
  getTypes: () => api<BuildingType[]>("/api/buildings/types"),
  getPlayerBuildings: (playerId: string) => api<Building[]>(`/api/player/${playerId}/buildings`),
  place: (playerId: string, buildingTypeId: string, x: number, z: number, rotation: number) =>
    api<Building>(`/api/player/${playerId}/buildings`, {
      method: "POST",
      body: JSON.stringify({ building_type_id: buildingTypeId, position_x: x, position_z: z, rotation }),
    }),
  upgrade: (playerId: string, buildingId: string) =>
    api(`/api/player/${playerId}/buildings/${buildingId}/upgrade`, { method: "POST" }),
};

export const battle = {
  create: (maxPlayers: number) =>
    api(`/api/battle/create?max_players=${maxPlayers}`, { method: "POST" }),
  getSessions: () => api<unknown[]>("/api/battle/sessions"),
  join: (sessionId: string, playerId: string) =>
    api(`/api/battle/${sessionId}/join/${playerId}`, { method: "POST" }),
  action: (sessionId: string, playerId: string, actionType: string, targetId?: string) =>
    api(`/api/battle/${sessionId}/action?player_id=${playerId}`, {
      method: "POST",
      body: JSON.stringify({ action_type: actionType, target_id: targetId }),
    }),
};

export const combat = {
  attack: (playerId: string, npcId: string) =>
    api<{
      damage_dealt: number;
      npc_health: number;
      npc_max_health: number;
      defeated?: boolean;
      rewards?: { experience: number; gold: number; loot: string[] };
      damage_received?: number;
      player_health?: number;
      player_died?: boolean;
      message?: string;
    }>(`/api/combat/attack?player_id=${playerId}&target_npc_id=${npcId}`, { method: "POST" }),
};

export const npcs = {
  getAll: () => api<NPCData[]>("/api/npcs"),
  talk: (npcId: string, playerId: string) =>
    api<{ npc_id: string; dialogue: string; npc_type: string }>(
      `/api/npcs/${npcId}/talk?player_id=${playerId}`,
      { method: "POST" },
    ),
  trade: (npcId: string, playerId: string, action: string, itemId: string) =>
    api(`/api/npcs/${npcId}/trade?player_id=${playerId}&action=${action}&item_id=${itemId}`, {
      method: "POST",
    }),
};

export const marketplace = {
  get: () => api<unknown[]>("/api/marketplace"),
  list: (playerId: string, itemId: string, quantity: number, priceGold: number) =>
    api(`/api/marketplace/list?player_id=${playerId}`, {
      method: "POST",
      body: JSON.stringify({ item_id: itemId, quantity, price_gold: priceGold }),
    }),
  buy: (listingId: string, buyerId: string) =>
    api(`/api/marketplace/${listingId}/buy?buyer_id=${buyerId}`, { method: "POST" }),
};

export const chat = {
  get: (channel: string) => api<ChatMsg[]>(`/api/chat/${channel}`),
  send: (playerId: string, channel: string, content: string) =>
    api(`/api/chat?player_id=${playerId}`, {
      method: "POST",
      body: JSON.stringify({ channel, content }),
    }),
};

export const world = {
  getState: () => api<WorldData>("/api/world"),
  getWeather: () => api<{ weather: string; intensity: number; time_of_day: number }>("/api/world/weather"),
};

export const leaderboard = {
  get: (category: string) =>
    api<{ rank: number; player_id: string; username: string; score: number }[]>(
      `/api/leaderboard/${category}`,
    ),
};

// WebSocket Manager
export class GameSocket {
  private ws: WebSocket | null = null;
  private handlers: Map<string, ((data: unknown) => void)[]> = new Map();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private playerId: string = "";

  connect(playerId: string) {
    this.playerId = playerId;
    this.ws = new WebSocket(`${WS_URL}/ws/${playerId}`);

    this.ws.onopen = () => {
      this.emit("ws_connected", {});
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.emit(msg.type, msg.data || msg);
      } catch {
        // ignore
      }
    };

    this.ws.onclose = () => {
      this.emit("ws_disconnected", {});
      this.reconnectTimer = setTimeout(() => this.connect(this.playerId), 3000);
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }

  send(type: string, data: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, data }));
    }
  }

  on(event: string, handler: (data: unknown) => void) {
    if (!this.handlers.has(event)) this.handlers.set(event, []);
    this.handlers.get(event)!.push(handler);
  }

  off(event: string, handler: (data: unknown) => void) {
    const handlers = this.handlers.get(event);
    if (handlers) {
      const idx = handlers.indexOf(handler);
      if (idx >= 0) handlers.splice(idx, 1);
    }
  }

  private emit(event: string, data: unknown) {
    this.handlers.get(event)?.forEach((h) => h(data));
  }
}

export const gameSocket = new GameSocket();
