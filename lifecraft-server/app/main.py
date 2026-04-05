"""LifeCraft: The Living World Engine - Backend Server."""
import asyncio
import json
import math
import random
import time
import uuid
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.models import (
    AuthRegister, AuthLogin, TokenResponse, PlayerProfile, PlayerPosition,
    ChatMessage, MarketListing, BuildingPlacement, BattleAction, QuestInfo,
    WSMessage, LeaderboardEntry, NPCInfo, WorldState,
)
from app.game_state import world_state, PlayerState, BattleRoyaleState
from app.ai_system import (
    NPCBehavior, QuestGenerator, AdaptiveDifficulty,
    NPCAIController, quest_generator, adaptive_difficulty,
)


# ============================================
# In-memory stores (replace with Supabase in production)
# ============================================
players_db: dict[str, dict] = {}
inventory_db: dict[str, list[dict]] = {}
quests_db: list[dict] = []
player_quests_db: dict[str, list[dict]] = {}
buildings_db: dict[str, list[dict]] = {}
resources_db: dict[str, dict[str, int]] = {}
marketplace_db: list[dict] = []
chat_history: list[dict] = []
leaderboard_db: dict[str, list[dict]] = {}
npc_controllers: dict[str, NPCAIController] = {}

# WebSocket connections
ws_connections: dict[str, WebSocket] = {}

# Item definitions
ITEMS: dict[str, dict] = {}
BUILDINGS_DEF: dict[str, dict] = {}
SKILLS: dict[str, dict] = {}


def _seed_data():
    """Seed initial game data."""
    global ITEMS, BUILDINGS_DEF, SKILLS

    items_list = [
        {"id": "item_sword_iron", "name": "Iron Sword", "item_type": "weapon", "rarity": "common", "base_damage": 15, "buy_price": 100, "sell_price": 50},
        {"id": "item_sword_steel", "name": "Steel Sword", "item_type": "weapon", "rarity": "uncommon", "base_damage": 25, "buy_price": 300, "sell_price": 150},
        {"id": "item_sword_dragon", "name": "Dragon Blade", "item_type": "weapon", "rarity": "legendary", "base_damage": 80, "buy_price": 5000, "sell_price": 2500},
        {"id": "item_shield_wood", "name": "Wooden Shield", "item_type": "armor", "rarity": "common", "base_defense": 10, "buy_price": 80, "sell_price": 40},
        {"id": "item_armor_iron", "name": "Iron Armor", "item_type": "armor", "rarity": "common", "base_defense": 25, "buy_price": 200, "sell_price": 100},
        {"id": "item_potion_health", "name": "Health Potion", "item_type": "consumable", "rarity": "common", "base_healing": 50, "buy_price": 25, "sell_price": 12},
        {"id": "item_potion_mana", "name": "Mana Potion", "item_type": "consumable", "rarity": "common", "base_healing": 30, "buy_price": 30, "sell_price": 15},
        {"id": "item_wood", "name": "Wood Planks", "item_type": "material", "rarity": "common", "buy_price": 10, "sell_price": 5},
        {"id": "item_stone", "name": "Stone Blocks", "item_type": "material", "rarity": "common", "buy_price": 15, "sell_price": 7},
        {"id": "item_gun_ar", "name": "Assault Rifle", "item_type": "weapon", "rarity": "uncommon", "base_damage": 30, "buy_price": 500, "sell_price": 250},
        {"id": "item_gun_sniper", "name": "Sniper Rifle", "item_type": "weapon", "rarity": "rare", "base_damage": 60, "buy_price": 800, "sell_price": 400},
        {"id": "item_gun_shotgun", "name": "Shotgun", "item_type": "weapon", "rarity": "uncommon", "base_damage": 45, "buy_price": 400, "sell_price": 200},
        {"id": "item_crystal", "name": "Crystal Gem", "item_type": "material", "rarity": "epic", "buy_price": 1000, "sell_price": 500},
    ]
    for item in items_list:
        item.setdefault("base_damage", 0)
        item.setdefault("base_defense", 0)
        item.setdefault("base_healing", 0)
        ITEMS[item["id"]] = item

    buildings_list = [
        {"id": "bld_townhall", "name": "Town Hall", "building_type": "residential", "max_level": 5, "cost_gold": 1000, "cost_wood": 200, "cost_stone": 200, "size_x": 3, "size_z": 3},
        {"id": "bld_farm", "name": "Farm", "building_type": "resource", "max_level": 5, "cost_gold": 300, "cost_wood": 100, "cost_stone": 0, "size_x": 2, "size_z": 2, "production": {"food": 10}},
        {"id": "bld_barracks", "name": "Barracks", "building_type": "military", "max_level": 5, "cost_gold": 800, "cost_wood": 150, "cost_stone": 300, "size_x": 2, "size_z": 3},
        {"id": "bld_market", "name": "Market", "building_type": "commercial", "max_level": 3, "cost_gold": 500, "cost_wood": 100, "cost_stone": 100, "size_x": 2, "size_z": 2},
        {"id": "bld_watchtower", "name": "Watchtower", "building_type": "military", "max_level": 3, "cost_gold": 400, "cost_wood": 0, "cost_stone": 200, "size_x": 1, "size_z": 1},
        {"id": "bld_mine", "name": "Mine", "building_type": "resource", "max_level": 5, "cost_gold": 600, "cost_wood": 200, "cost_stone": 0, "size_x": 2, "size_z": 2, "production": {"stone": 8, "iron": 3}},
        {"id": "bld_lumber", "name": "Lumber Mill", "building_type": "resource", "max_level": 5, "cost_gold": 400, "cost_wood": 50, "cost_stone": 100, "size_x": 2, "size_z": 2, "production": {"wood": 12}},
        {"id": "bld_wall", "name": "Wall", "building_type": "military", "max_level": 3, "cost_gold": 0, "cost_wood": 0, "cost_stone": 50, "size_x": 1, "size_z": 1},
        {"id": "bld_fountain", "name": "Fountain", "building_type": "decoration", "max_level": 1, "cost_gold": 200, "cost_wood": 0, "cost_stone": 50, "size_x": 1, "size_z": 1},
    ]
    for b in buildings_list:
        b.setdefault("production", {})
        BUILDINGS_DEF[b["id"]] = b

    # Seed quests
    quests_db.extend([
        {"id": "q1", "title": "Welcome to LifeCraft", "description": "Learn the basics of survival. Talk to Elder Sage.", "quest_type": "main", "difficulty": 1, "min_level": 1, "reward_gold": 100, "reward_experience": 50, "objectives": [{"type": "talk", "target": "Elder Sage", "count": 1, "current": 0}]},
        {"id": "q2", "title": "First Blood", "description": "Defeat 5 enemies in combat.", "quest_type": "main", "difficulty": 2, "min_level": 1, "reward_gold": 200, "reward_experience": 100, "objectives": [{"type": "kill", "target": "enemy", "count": 5, "current": 0}]},
        {"id": "q3", "title": "Resource Gatherer", "description": "Collect 50 wood and 30 stone.", "quest_type": "side", "difficulty": 1, "min_level": 1, "reward_gold": 150, "reward_experience": 75, "objectives": [{"type": "gather", "target": "wood", "count": 50, "current": 0}, {"type": "gather", "target": "stone", "count": 30, "current": 0}]},
        {"id": "q4", "title": "Builder's Dream", "description": "Construct your first building.", "quest_type": "main", "difficulty": 2, "min_level": 3, "reward_gold": 500, "reward_experience": 200, "objectives": [{"type": "build", "target": "any", "count": 1, "current": 0}]},
        {"id": "q5", "title": "Battle Royale Champion", "description": "Win a Battle Royale match.", "quest_type": "main", "difficulty": 5, "min_level": 5, "reward_gold": 2000, "reward_experience": 1000, "objectives": [{"type": "win_br", "count": 1, "current": 0}]},
        {"id": "q6", "title": "Dragon Slayer", "description": "Defeat the Ancient Dragon.", "quest_type": "main", "difficulty": 10, "min_level": 15, "reward_gold": 10000, "reward_experience": 5000, "objectives": [{"type": "kill", "target": "ancient_dragon", "count": 1, "current": 0}]},
    ])

    # Seed NPC controllers
    npcs = [
        ("npc_elder", "quest_giver", 5, 10, "wise"),
        ("npc_blacksmith", "merchant", -15, 5, "gruff"),
        ("npc_scout", "quest_giver", 20, -10, "adventurous"),
        ("npc_merchant", "merchant", 0, 15, "shrewd"),
        ("npc_guard", "guard", -5, 0, "stern"),
        ("npc_wolf1", "enemy", 50, 50, None),
        ("npc_wolf2", "enemy", 55, 45, None),
        ("npc_troll", "enemy", 80, -40, None),
        ("npc_dragon", "enemy", 200, 200, None),
    ]
    for npc_id, npc_type, x, z, personality in npcs:
        ctrl = NPCAIController(npc_id, npc_type, x, z)
        if npc_type == "enemy":
            if "dragon" in npc_id:
                ctrl.health = 1000
                ctrl.max_health = 1000
                ctrl.damage = 50
                ctrl.detection_range = 50
            elif "troll" in npc_id:
                ctrl.health = 150
                ctrl.max_health = 150
                ctrl.damage = 20
                ctrl.detection_range = 35
            else:
                ctrl.health = 60
                ctrl.max_health = 60
                ctrl.damage = 8
        npc_controllers[npc_id] = ctrl


# ============================================
# App lifecycle
# ============================================
async def game_loop():
    """Main game loop running at ~20 TPS."""
    settings = get_settings()
    last_time = time.time()
    while True:
        now = time.time()
        dt = now - last_time
        last_time = now

        # Update world state
        world_state.update(dt)

        # Update NPC AI
        all_events = []
        player_positions = [
            {"player_id": p.player_id, "x": p.x, "z": p.z}
            for p in world_state.players.values()
        ]
        for npc in npc_controllers.values():
            events = npc.update(dt, player_positions)
            all_events.extend(events)

        # Process NPC attack events
        for event in all_events:
            if event["type"] == "npc_attack":
                target = world_state.players.get(event["target_id"])
                if target and target.is_alive:
                    target.health = max(0, target.health - event["damage"])
                    if target.health <= 0:
                        target.is_alive = False
                    await broadcast_to_player(event["target_id"], {
                        "type": "damage_received",
                        "from": event["npc_id"],
                        "damage": event["damage"],
                        "health": target.health,
                    })

        # Broadcast world state periodically (every ~1 second)
        if int(now) != int(now - dt):
            state = world_state.get_state()
            state["npcs"] = [npc.to_dict() for npc in npc_controllers.values()]
            await broadcast_all({"type": "world_update", "data": state})

            positions = {
                pid: {"x": p.x, "y": p.y, "z": p.z, "rotation_y": p.rotation_y,
                       "health": p.health, "username": p.username, "mode": p.mode, "is_alive": p.is_alive}
                for pid, p in world_state.players.items()
            }
            await broadcast_all({"type": "players_update", "data": positions})

        await asyncio.sleep(settings.tick_rate)


@asynccontextmanager
async def lifespan(app: FastAPI):
    _seed_data()
    task = asyncio.create_task(game_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(title="LifeCraft: The Living World Engine", version="1.0.0", lifespan=lifespan)

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)


# ============================================
# Helper functions
# ============================================
async def broadcast_all(message: dict):
    data = json.dumps(message)
    disconnected = []
    for pid, ws in ws_connections.items():
        try:
            await ws.send_text(data)
        except Exception:
            disconnected.append(pid)
    for pid in disconnected:
        ws_connections.pop(pid, None)
        world_state.remove_player(pid)


async def broadcast_to_player(player_id: str, message: dict):
    ws = ws_connections.get(player_id)
    if ws:
        try:
            await ws.send_text(json.dumps(message))
        except Exception:
            ws_connections.pop(player_id, None)


def _create_player(username: str, email: str) -> dict:
    player_id = str(uuid.uuid4())
    player = {
        "id": player_id, "username": username, "email": email,
        "display_name": username, "level": 1, "experience": 0,
        "health": 100, "max_health": 100, "mana": 50, "max_mana": 50,
        "strength": 10, "agility": 10, "intelligence": 10,
        "gold": 500, "premium_currency": 0, "current_mode": "social",
        "position_x": 0, "position_y": 0, "position_z": 0,
        "is_online": False, "total_kills": 0, "total_deaths": 0,
        "total_wins": 0, "created_at": time.time(),
    }
    players_db[player_id] = player
    inventory_db[player_id] = [
        {"id": str(uuid.uuid4()), "item_id": "item_sword_iron", "quantity": 1, "is_equipped": True, "durability": 100, "slot": 0},
        {"id": str(uuid.uuid4()), "item_id": "item_potion_health", "quantity": 5, "is_equipped": False, "durability": 100, "slot": 1},
    ]
    resources_db[player_id] = {"wood": 100, "stone": 50, "iron": 20, "food": 200, "crystal": 0}
    player_quests_db[player_id] = []
    buildings_db[player_id] = []
    return player


def _get_player_by_username(username: str) -> Optional[dict]:
    for p in players_db.values():
        if p["username"] == username:
            return p
    return None


def _get_player_by_email(email: str) -> Optional[dict]:
    for p in players_db.values():
        if p.get("email") == email:
            return p
    return None


def _award_xp(player_id: str, amount: int) -> dict:
    player = players_db.get(player_id)
    if not player:
        return {}
    player["experience"] += amount
    leveled = False
    while player["experience"] >= player["level"] * 100:
        player["experience"] -= player["level"] * 100
        player["level"] += 1
        player["max_health"] = 100 + player["level"] * 10
        player["max_mana"] = 50 + player["level"] * 5
        player["health"] = player["max_health"]
        player["mana"] = player["max_mana"]
        player["strength"] += 2
        player["agility"] += 2
        player["intelligence"] += 2
        leveled = True
    return {"level": player["level"], "experience": player["experience"], "leveled_up": leveled}


# ============================================
# REST API Routes
# ============================================
@app.get("/healthz")
async def healthz():
    return {"status": "ok", "game": "LifeCraft: The Living World Engine", "version": "1.0.0"}


@app.post("/api/auth/register", response_model=TokenResponse)
async def register(data: AuthRegister):
    if _get_player_by_username(data.username):
        raise HTTPException(400, "Username already taken")
    if _get_player_by_email(data.email):
        raise HTTPException(400, "Email already registered")
    player = _create_player(data.username, data.email)
    return TokenResponse(access_token=player["id"], player_id=player["id"], username=player["username"])


@app.post("/api/auth/login", response_model=TokenResponse)
async def login(data: AuthLogin):
    player = _get_player_by_email(data.email)
    if not player:
        raise HTTPException(401, "Invalid credentials")
    return TokenResponse(access_token=player["id"], player_id=player["id"], username=player["username"])


@app.get("/api/player/{player_id}")
async def get_player(player_id: str):
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    return {k: v for k, v in player.items() if k != "email"}


@app.get("/api/players/online")
async def get_online_players():
    return [
        {"id": p.player_id, "username": p.username, "x": p.x, "y": p.y, "z": p.z, "level": p.level, "mode": p.mode}
        for p in world_state.players.values()
    ]


@app.put("/api/player/{player_id}/position")
async def update_position(player_id: str, pos: PlayerPosition):
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    player["position_x"] = pos.x
    player["position_y"] = pos.y
    player["position_z"] = pos.z
    rt_player = world_state.players.get(player_id)
    if rt_player:
        rt_player.x = pos.x
        rt_player.y = pos.y
        rt_player.z = pos.z
        rt_player.rotation_y = pos.rotation_y
    return {"status": "ok"}


@app.put("/api/player/{player_id}/mode")
async def switch_mode(player_id: str, mode: str = Query(...)):
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    valid_modes = ["battle_royale", "rpg", "city_builder", "social"]
    if mode not in valid_modes:
        raise HTTPException(400, f"Invalid mode. Choose from: {valid_modes}")
    player["current_mode"] = mode
    rt_player = world_state.players.get(player_id)
    if rt_player:
        rt_player.mode = mode
    return {"status": "ok", "mode": mode}


@app.get("/api/player/{player_id}/inventory")
async def get_inventory(player_id: str):
    inv = inventory_db.get(player_id, [])
    result = []
    for entry in inv:
        item_def = ITEMS.get(entry["item_id"], {})
        result.append({
            **entry, "name": item_def.get("name", "Unknown"),
            "item_type": item_def.get("item_type", "unknown"),
            "rarity": item_def.get("rarity", "common"),
            "base_damage": item_def.get("base_damage", 0),
            "base_defense": item_def.get("base_defense", 0),
        })
    return result


@app.post("/api/player/{player_id}/inventory/use/{item_entry_id}")
async def use_item(player_id: str, item_entry_id: str):
    inv = inventory_db.get(player_id, [])
    entry = next((e for e in inv if e["id"] == item_entry_id), None)
    if not entry:
        raise HTTPException(404, "Item not in inventory")
    item_def = ITEMS.get(entry["item_id"], {})
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    if item_def.get("item_type") == "consumable":
        healing = item_def.get("base_healing", 0)
        if "health" in item_def.get("name", "").lower():
            player["health"] = min(player["max_health"], player["health"] + healing)
        else:
            player["mana"] = min(player["max_mana"], player["mana"] + healing)
        entry["quantity"] -= 1
        if entry["quantity"] <= 0:
            inv.remove(entry)
        return {"status": "ok", "health": player["health"], "mana": player["mana"]}
    elif item_def.get("item_type") in ("weapon", "armor"):
        for e in inv:
            if e.get("is_equipped") and ITEMS.get(e["item_id"], {}).get("item_type") == item_def["item_type"]:
                e["is_equipped"] = False
        entry["is_equipped"] = True
        return {"status": "ok", "equipped": entry["item_id"]}
    return {"status": "ok"}


@app.get("/api/items")
async def get_all_items():
    return list(ITEMS.values())


@app.get("/api/player/{player_id}/resources")
async def get_resources(player_id: str):
    return resources_db.get(player_id, {})


@app.post("/api/player/{player_id}/gather")
async def gather_resource(player_id: str, resource_type: str = Query(...), amount: int = Query(default=10)):
    res = resources_db.get(player_id)
    if res is None:
        raise HTTPException(404, "Player not found")
    if resource_type not in res:
        res[resource_type] = 0
    res[resource_type] += amount
    _award_xp(player_id, amount)
    return {"status": "ok", "resources": res}


@app.get("/api/quests")
async def get_available_quests(player_level: int = Query(default=1)):
    return [q for q in quests_db if q.get("min_level", 1) <= player_level]


@app.get("/api/player/{player_id}/quests")
async def get_player_quests(player_id: str):
    return player_quests_db.get(player_id, [])


@app.post("/api/player/{player_id}/quests/{quest_id}/accept")
async def accept_quest(player_id: str, quest_id: str):
    quest = next((q for q in quests_db if q["id"] == quest_id), None)
    if not quest:
        raise HTTPException(404, "Quest not found")
    pq = player_quests_db.get(player_id, [])
    if any(q["quest_id"] == quest_id for q in pq):
        raise HTTPException(400, "Quest already accepted")
    pq.append({
        "id": str(uuid.uuid4()), "quest_id": quest_id, "title": quest["title"],
        "status": "active", "progress": {obj.get("type", ""): 0 for obj in quest.get("objectives", [])},
        "started_at": time.time(),
    })
    player_quests_db[player_id] = pq
    return {"status": "ok", "quest": quest}


@app.post("/api/player/{player_id}/quests/{quest_id}/complete")
async def complete_quest(player_id: str, quest_id: str):
    pq = player_quests_db.get(player_id, [])
    entry = next((q for q in pq if q["quest_id"] == quest_id and q["status"] == "active"), None)
    if not entry:
        raise HTTPException(404, "Active quest not found")
    quest = next((q for q in quests_db if q["id"] == quest_id), None)
    if not quest:
        raise HTTPException(404, "Quest definition not found")
    entry["status"] = "completed"
    entry["completed_at"] = time.time()
    player = players_db.get(player_id)
    if player:
        player["gold"] += quest.get("reward_gold", 0)
        _award_xp(player_id, quest.get("reward_experience", 0))
    adaptive_difficulty.record_event(player_id, "quest", True)
    return {"status": "ok", "rewards": {"gold": quest.get("reward_gold", 0), "experience": quest.get("reward_experience", 0)}}


@app.post("/api/quests/generate")
async def generate_quest(player_level: int = Query(default=1)):
    quest = quest_generator.generate(player_level=player_level, world_weather=world_state.weather)
    quest["id"] = f"dyn_{uuid.uuid4().hex[:8]}"
    quests_db.append(quest)
    return quest


@app.get("/api/buildings/types")
async def get_building_types():
    return list(BUILDINGS_DEF.values())


@app.get("/api/player/{player_id}/buildings")
async def get_player_buildings(player_id: str):
    return buildings_db.get(player_id, [])


@app.post("/api/player/{player_id}/buildings")
async def place_building(player_id: str, placement: BuildingPlacement):
    bld_def = BUILDINGS_DEF.get(placement.building_type_id)
    if not bld_def:
        raise HTTPException(404, "Building type not found")
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    res = resources_db.get(player_id, {})
    if player["gold"] < bld_def.get("cost_gold", 0):
        raise HTTPException(400, "Not enough gold")
    if res.get("wood", 0) < bld_def.get("cost_wood", 0):
        raise HTTPException(400, "Not enough wood")
    if res.get("stone", 0) < bld_def.get("cost_stone", 0):
        raise HTTPException(400, "Not enough stone")
    player["gold"] -= bld_def.get("cost_gold", 0)
    res["wood"] = res.get("wood", 0) - bld_def.get("cost_wood", 0)
    res["stone"] = res.get("stone", 0) - bld_def.get("cost_stone", 0)
    building = {
        "id": str(uuid.uuid4()), "building_type_id": placement.building_type_id,
        "name": bld_def["name"], "building_type": bld_def["building_type"],
        "level": 1, "position_x": placement.position_x, "position_y": 0,
        "position_z": placement.position_z, "rotation": placement.rotation,
        "health": 100, "is_active": True, "production": bld_def.get("production", {}),
        "created_at": time.time(),
    }
    if player_id not in buildings_db:
        buildings_db[player_id] = []
    buildings_db[player_id].append(building)
    _award_xp(player_id, 50)
    return building


@app.post("/api/player/{player_id}/buildings/{building_id}/upgrade")
async def upgrade_building(player_id: str, building_id: str):
    blds = buildings_db.get(player_id, [])
    building = next((b for b in blds if b["id"] == building_id), None)
    if not building:
        raise HTTPException(404, "Building not found")
    bld_def = BUILDINGS_DEF.get(building["building_type_id"])
    if not bld_def:
        raise HTTPException(404, "Building definition not found")
    if building["level"] >= bld_def.get("max_level", 5):
        raise HTTPException(400, "Building already at max level")
    upgrade_cost = int(bld_def.get("cost_gold", 0) * (building["level"] + 1) * 0.5)
    player = players_db.get(player_id)
    if not player or player["gold"] < upgrade_cost:
        raise HTTPException(400, f"Need {upgrade_cost} gold to upgrade")
    player["gold"] -= upgrade_cost
    building["level"] += 1
    building["health"] = 100
    for key in building.get("production", {}):
        building["production"][key] = int(building["production"][key] * 1.3)
    _award_xp(player_id, 30 * building["level"])
    return building


@app.post("/api/battle/create")
async def create_battle(max_players: int = Query(default=100)):
    session = world_state.create_battle_session(max_players)
    return session.to_dict()


@app.get("/api/battle/sessions")
async def get_battle_sessions():
    return [s.to_dict() for s in world_state.battle_sessions.values()]


@app.post("/api/battle/{session_id}/join/{player_id}")
async def join_battle(session_id: str, player_id: str):
    session = world_state.battle_sessions.get(session_id)
    if not session:
        raise HTTPException(404, "Battle session not found")
    if session.status != "waiting":
        raise HTTPException(400, "Battle already started")
    player_data = players_db.get(player_id)
    if not player_data:
        raise HTTPException(404, "Player not found")
    rt_player = world_state.players.get(player_id)
    if not rt_player:
        rt_player = PlayerState(player_id, player_data["username"])
        world_state.add_player(rt_player)
    if not session.add_player(rt_player):
        raise HTTPException(400, "Battle is full")
    if len(session.players) >= 2:
        session.start()
        await broadcast_all({"type": "battle_started", "data": session.to_dict()})
    return session.to_dict()


@app.post("/api/battle/{session_id}/action")
async def battle_action(session_id: str, player_id: str = Query(...), action: BattleAction = None):
    session = world_state.battle_sessions.get(session_id)
    if not session:
        raise HTTPException(404, "Battle session not found")
    if session.status != "active":
        raise HTTPException(400, "Battle is not active")
    attacker = session.players.get(player_id)
    if not attacker or not attacker.is_alive:
        raise HTTPException(400, "Player not in battle or eliminated")
    result = {"status": "ok"}
    if action and action.action_type == "shoot" and action.target_id:
        target = session.players.get(action.target_id)
        if target and target.is_alive:
            damage = action.damage or random.randint(10, 30)
            target.health = max(0, target.health - damage)
            result["damage_dealt"] = damage
            result["target_health"] = target.health
            if target.health <= 0:
                target.is_alive = False
                attacker_data = players_db.get(player_id, {})
                attacker_data["total_kills"] = attacker_data.get("total_kills", 0) + 1
                target_data = players_db.get(action.target_id, {})
                target_data["total_deaths"] = target_data.get("total_deaths", 0) + 1
                result["eliminated"] = action.target_id
                await broadcast_all({"type": "elimination", "data": {"killer": player_id, "victim": action.target_id}})
                adaptive_difficulty.record_event(player_id, "combat", True)
                adaptive_difficulty.record_event(action.target_id, "combat", False)
    return result


@app.get("/api/marketplace")
async def get_marketplace():
    return [m for m in marketplace_db if m["status"] == "active"]


@app.post("/api/marketplace/list")
async def create_listing(player_id: str = Query(...), listing: MarketListing = None):
    if not listing:
        raise HTTPException(400, "Listing data required")
    inv = inventory_db.get(player_id, [])
    entry = next((e for e in inv if e["item_id"] == listing.item_id and e["quantity"] >= listing.quantity), None)
    if not entry:
        raise HTTPException(400, "Item not in inventory or insufficient quantity")
    entry["quantity"] -= listing.quantity
    if entry["quantity"] <= 0:
        inv.remove(entry)
    item_def = ITEMS.get(listing.item_id, {})
    market_entry = {
        "id": str(uuid.uuid4()), "seller_id": player_id, "item_id": listing.item_id,
        "item_name": item_def.get("name", "Unknown"), "rarity": item_def.get("rarity", "common"),
        "quantity": listing.quantity, "price_gold": listing.price_gold,
        "status": "active", "listed_at": time.time(),
    }
    marketplace_db.append(market_entry)
    return market_entry


@app.post("/api/marketplace/{listing_id}/buy")
async def buy_listing(listing_id: str, buyer_id: str = Query(...)):
    listing = next((m for m in marketplace_db if m["id"] == listing_id and m["status"] == "active"), None)
    if not listing:
        raise HTTPException(404, "Listing not found")
    buyer = players_db.get(buyer_id)
    if not buyer:
        raise HTTPException(404, "Buyer not found")
    if buyer["gold"] < listing["price_gold"]:
        raise HTTPException(400, "Not enough gold")
    if listing["seller_id"] == buyer_id:
        raise HTTPException(400, "Cannot buy your own listing")
    buyer["gold"] -= listing["price_gold"]
    seller = players_db.get(listing["seller_id"])
    if seller:
        seller["gold"] += listing["price_gold"]
    if buyer_id not in inventory_db:
        inventory_db[buyer_id] = []
    inventory_db[buyer_id].append({
        "id": str(uuid.uuid4()), "item_id": listing["item_id"], "quantity": listing["quantity"],
        "is_equipped": False, "durability": 100, "slot": len(inventory_db[buyer_id]),
    })
    listing["status"] = "sold"
    listing["buyer_id"] = buyer_id
    return {"status": "ok", "item": listing["item_name"]}


@app.get("/api/chat/{channel}")
async def get_chat(channel: str, limit: int = Query(default=50)):
    msgs = [m for m in chat_history if m["channel"] == channel]
    return msgs[-limit:]


@app.post("/api/chat")
async def send_chat(player_id: str = Query(...), msg: ChatMessage = None):
    if not msg:
        raise HTTPException(400, "Message required")
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    chat_msg = {
        "id": str(uuid.uuid4()), "sender_id": player_id, "sender_name": player["username"],
        "channel": msg.channel, "content": msg.content, "timestamp": time.time(),
    }
    chat_history.append(chat_msg)
    if len(chat_history) > 1000:
        chat_history.pop(0)
    await broadcast_all({"type": "chat_message", "data": chat_msg})
    return chat_msg


@app.get("/api/npcs")
async def get_npcs():
    return [npc.to_dict() for npc in npc_controllers.values()]


@app.post("/api/npcs/{npc_id}/talk")
async def talk_to_npc(npc_id: str, player_id: str = Query(...)):
    npc = npc_controllers.get(npc_id)
    if not npc:
        raise HTTPException(404, "NPC not found")
    if npc.npc_type == "enemy":
        raise HTTPException(400, "Cannot talk to hostile NPCs")
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    personality_map = {"npc_elder": "wise", "npc_blacksmith": "gruff", "npc_scout": "adventurous", "npc_merchant": "shrewd", "npc_guard": "stern"}
    personality = personality_map.get(npc_id, "wise")
    history = npc.memory.get_about_player(player_id)
    dialogue = NPCBehavior.generate_dialogue(
        personality_trait=personality, context="greeting",
        player_name=player["username"], player_level=player["level"],
        interaction_history=history,
    )
    npc.memory.add({"player_id": player_id, "type": "talk", "response": dialogue})
    return {"npc_id": npc_id, "dialogue": dialogue, "npc_type": npc.npc_type}


@app.post("/api/npcs/{npc_id}/trade")
async def trade_with_npc(npc_id: str, player_id: str = Query(...), action: str = Query(...), item_id: str = Query(...)):
    npc = npc_controllers.get(npc_id)
    if not npc or npc.npc_type != "merchant":
        raise HTTPException(400, "NPC is not a merchant")
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    item = ITEMS.get(item_id)
    if not item:
        raise HTTPException(404, "Item not found")
    if action == "buy":
        if player["gold"] < item["buy_price"]:
            raise HTTPException(400, "Not enough gold")
        player["gold"] -= item["buy_price"]
        if player_id not in inventory_db:
            inventory_db[player_id] = []
        existing = next((e for e in inventory_db[player_id] if e["item_id"] == item_id and not e["is_equipped"]), None)
        if existing:
            existing["quantity"] += 1
        else:
            inventory_db[player_id].append({
                "id": str(uuid.uuid4()), "item_id": item_id, "quantity": 1,
                "is_equipped": False, "durability": 100, "slot": len(inventory_db[player_id]),
            })
        return {"status": "ok", "gold": player["gold"], "message": f"Bought {item['name']}"}
    elif action == "sell":
        inv = inventory_db.get(player_id, [])
        entry = next((e for e in inv if e["item_id"] == item_id and not e["is_equipped"]), None)
        if not entry:
            raise HTTPException(400, "Item not in inventory")
        entry["quantity"] -= 1
        if entry["quantity"] <= 0:
            inv.remove(entry)
        player["gold"] += item["sell_price"]
        return {"status": "ok", "gold": player["gold"], "message": f"Sold {item['name']}"}
    raise HTTPException(400, "Invalid action (buy/sell)")


@app.get("/api/leaderboard/{category}")
async def get_leaderboard(category: str, limit: int = Query(default=20)):
    valid = ["kills", "wins", "level", "gold"]
    if category not in valid:
        raise HTTPException(400, f"Invalid category. Choose from: {valid}")
    field_map = {"kills": "total_kills", "wins": "total_wins", "level": "level", "gold": "gold"}
    field = field_map[category]
    sorted_players = sorted(players_db.values(), key=lambda p: p.get(field, 0), reverse=True)[:limit]
    return [
        {"rank": i + 1, "player_id": p["id"], "username": p["username"], "score": p.get(field, 0), "category": category}
        for i, p in enumerate(sorted_players)
    ]


@app.get("/api/world")
async def get_world_state():
    return world_state.get_state()


@app.get("/api/world/weather")
async def get_weather():
    return {"weather": world_state.weather, "intensity": world_state.weather_intensity, "time_of_day": world_state.time_of_day}


@app.post("/api/combat/attack")
async def rpg_attack(player_id: str = Query(...), target_npc_id: str = Query(...)):
    player = players_db.get(player_id)
    if not player:
        raise HTTPException(404, "Player not found")
    npc = npc_controllers.get(target_npc_id)
    if not npc:
        raise HTTPException(404, "NPC not found")
    if not npc.npc_type == "enemy":
        raise HTTPException(400, "Cannot attack friendly NPCs")
    inv = inventory_db.get(player_id, [])
    weapon = next((ITEMS.get(e["item_id"]) for e in inv if e.get("is_equipped") and ITEMS.get(e["item_id"], {}).get("item_type") == "weapon"), None)
    base_dmg = weapon.get("base_damage", 10) if weapon else 10
    damage = base_dmg + player.get("strength", 10) // 2 + random.randint(0, 5)
    npc.health -= damage
    result = {"damage_dealt": damage, "npc_health": max(0, npc.health), "npc_max_health": npc.max_health}
    if npc.health <= 0:
        xp_gain = npc.max_health * 2
        gold_gain = random.randint(10, 50) * (npc.max_health // 50 + 1)
        xp_result = _award_xp(player_id, xp_gain)
        player["gold"] += gold_gain
        player["total_kills"] += 1
        adaptive_difficulty.record_event(player_id, "combat", True)
        loot = []
        if random.random() < 0.3:
            loot_items = list(ITEMS.values())
            dropped = random.choice(loot_items)
            if player_id not in inventory_db:
                inventory_db[player_id] = []
            inventory_db[player_id].append({
                "id": str(uuid.uuid4()), "item_id": dropped["id"], "quantity": 1,
                "is_equipped": False, "durability": 100, "slot": len(inventory_db[player_id]),
            })
            loot.append(dropped["name"])
        result["defeated"] = True
        result["rewards"] = {"experience": xp_gain, "gold": gold_gain, "loot": loot}
        result["level_info"] = xp_result
        npc.health = npc.max_health
        npc.x = npc.home_x + random.uniform(-5, 5)
        npc.z = npc.home_z + random.uniform(-5, 5)
    else:
        npc_dmg = adaptive_difficulty.scale_enemy_stats(player_id, 0, npc.damage)[1]
        if npc_dmg == 0:
            npc_dmg = npc.damage
        player["health"] = max(0, player["health"] - npc_dmg)
        result["damage_received"] = npc_dmg
        result["player_health"] = player["health"]
        if player["health"] <= 0:
            player["total_deaths"] += 1
            player["health"] = player["max_health"]
            adaptive_difficulty.record_event(player_id, "death", False)
            result["player_died"] = True
            result["message"] = "You have been defeated! Respawning..."
    return result


# ============================================
# WebSocket for Real-time Multiplayer
# ============================================
@app.websocket("/ws/{player_id}")
async def websocket_endpoint(websocket: WebSocket, player_id: str):
    await websocket.accept()
    player_data = players_db.get(player_id)
    if not player_data:
        await websocket.close(code=4001, reason="Player not found")
        return
    ws_connections[player_id] = websocket
    player_data["is_online"] = True
    rt_player = PlayerState(player_id, player_data["username"])
    rt_player.x = player_data.get("position_x", 0)
    rt_player.y = player_data.get("position_y", 0)
    rt_player.z = player_data.get("position_z", 0)
    rt_player.health = player_data.get("health", 100)
    rt_player.max_health = player_data.get("max_health", 100)
    rt_player.level = player_data.get("level", 1)
    rt_player.mode = player_data.get("current_mode", "social")
    world_state.add_player(rt_player)
    await websocket.send_text(json.dumps({
        "type": "connected",
        "data": {
            "player_id": player_id,
            "world_state": world_state.get_state(),
            "npcs": [npc.to_dict() for npc in npc_controllers.values()],
            "online_players": [p.to_dict() for p in world_state.players.values()],
        }
    }))
    await broadcast_all({"type": "player_joined", "data": {"player_id": player_id, "username": player_data["username"]}})
    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)
            msg_type = msg.get("type", "")
            if msg_type == "position":
                data = msg.get("data", {})
                rt_player.x = data.get("x", rt_player.x)
                rt_player.y = data.get("y", rt_player.y)
                rt_player.z = data.get("z", rt_player.z)
                rt_player.rotation_y = data.get("rotation_y", rt_player.rotation_y)
                player_data["position_x"] = rt_player.x
                player_data["position_y"] = rt_player.y
                player_data["position_z"] = rt_player.z
            elif msg_type == "chat":
                content = msg.get("data", {}).get("content", "")
                channel = msg.get("data", {}).get("channel", "global")
                chat_msg = {
                    "id": str(uuid.uuid4()), "sender_id": player_id, "sender_name": player_data["username"],
                    "channel": channel, "content": content, "timestamp": time.time(),
                }
                chat_history.append(chat_msg)
                await broadcast_all({"type": "chat_message", "data": chat_msg})
            elif msg_type == "ping":
                await websocket.send_text(json.dumps({"type": "pong", "data": {"server_time": time.time()}}))
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        ws_connections.pop(player_id, None)
        world_state.remove_player(player_id)
        player_data["is_online"] = False
        await broadcast_all({"type": "player_left", "data": {"player_id": player_id, "username": player_data["username"]}})
