"""Pydantic models for the game API."""
from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum
import uuid


# --- Enums ---
class GameMode(str, Enum):
    BATTLE_ROYALE = "battle_royale"
    RPG = "rpg"
    CITY_BUILDER = "city_builder"
    SOCIAL = "social"


class ItemType(str, Enum):
    WEAPON = "weapon"
    ARMOR = "armor"
    CONSUMABLE = "consumable"
    MATERIAL = "material"
    BUILDING = "building"
    COSMETIC = "cosmetic"


class Rarity(str, Enum):
    COMMON = "common"
    UNCOMMON = "uncommon"
    RARE = "rare"
    EPIC = "epic"
    LEGENDARY = "legendary"


class WeatherType(str, Enum):
    CLEAR = "clear"
    CLOUDY = "cloudy"
    RAIN = "rain"
    STORM = "storm"
    FOG = "fog"
    SNOW = "snow"


# --- Auth ---
class AuthRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: str
    password: str = Field(..., min_length=6)


class AuthLogin(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    player_id: str
    username: str


# --- Player ---
class PlayerProfile(BaseModel):
    id: str
    username: str
    display_name: Optional[str] = None
    level: int = 1
    experience: int = 0
    health: int = 100
    max_health: int = 100
    mana: int = 50
    max_mana: int = 50
    strength: int = 10
    agility: int = 10
    intelligence: int = 10
    gold: int = 500
    current_mode: str = "social"
    position_x: float = 0
    position_y: float = 0
    position_z: float = 0
    is_online: bool = False
    total_kills: int = 0
    total_deaths: int = 0
    total_wins: int = 0


class PlayerPosition(BaseModel):
    x: float
    y: float
    z: float
    rotation_y: float = 0


# --- Inventory ---
class InventoryItem(BaseModel):
    id: str
    item_id: str
    name: str
    item_type: str
    rarity: str
    quantity: int = 1
    is_equipped: bool = False
    durability: int = 100
    base_damage: int = 0
    base_defense: int = 0


# --- Quest ---
class QuestInfo(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    quest_type: str
    difficulty: int = 1
    reward_gold: int = 0
    reward_experience: int = 0
    objectives: list = []
    status: Optional[str] = None
    progress: Optional[dict] = None


# --- Building ---
class BuildingPlacement(BaseModel):
    building_type_id: str
    position_x: float
    position_z: float
    rotation: float = 0


class BuildingInfo(BaseModel):
    id: str
    name: str
    building_type: str
    level: int = 1
    position_x: float
    position_y: float = 0
    position_z: float
    rotation: float = 0
    health: int = 100
    is_active: bool = True


# --- Battle Royale ---
class BattleSession(BaseModel):
    id: str
    status: str = "waiting"
    max_players: int = 100
    current_players: int = 0
    safe_zone_radius: float = 500
    safe_zone_center_x: float = 0
    safe_zone_center_z: float = 0


class BattleAction(BaseModel):
    action_type: str  # shoot, melee, use_ability, move
    target_id: Optional[str] = None
    position: Optional[PlayerPosition] = None
    ability_id: Optional[str] = None
    damage: Optional[int] = None


# --- Chat ---
class ChatMessage(BaseModel):
    channel: str = "global"
    content: str = Field(..., max_length=500)
    recipient_id: Optional[str] = None


# --- Marketplace ---
class MarketListing(BaseModel):
    item_id: str
    quantity: int = 1
    price_gold: int


# --- World ---
class WorldState(BaseModel):
    time_of_day: float = 12.0  # 0-24 hours
    weather: WeatherType = WeatherType.CLEAR
    weather_intensity: float = 0.0
    active_events: list = []
    online_players: int = 0


# --- WebSocket Messages ---
class WSMessage(BaseModel):
    type: str
    data: dict = {}
    sender_id: Optional[str] = None
    timestamp: Optional[float] = None


# --- Leaderboard ---
class LeaderboardEntry(BaseModel):
    rank: int
    player_id: str
    username: str
    score: int
    category: str


# --- NPC ---
class NPCInfo(BaseModel):
    id: str
    name: str
    npc_type: str
    position_x: float = 0
    position_y: float = 0
    position_z: float = 0
    health: int = 100
    level: int = 1
    is_hostile: bool = False
    dialogue: Optional[str] = None
