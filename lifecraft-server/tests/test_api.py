"""Backend API tests for LifeCraft server."""

import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app, _seed_data, players_db, inventory_db, quests_db, player_quests_db, buildings_db, resources_db, marketplace_db, chat_history, leaderboard_db, npc_controllers, ITEMS, BUILDINGS_DEF, ws_connections


@pytest.fixture(autouse=True)
def _reset_state():
    """Clear all in-memory state and re-seed before each test."""
    players_db.clear()
    inventory_db.clear()
    quests_db.clear()
    player_quests_db.clear()
    buildings_db.clear()
    resources_db.clear()
    marketplace_db.clear()
    chat_history.clear()
    leaderboard_db.clear()
    npc_controllers.clear()
    ITEMS.clear()
    BUILDINGS_DEF.clear()
    ws_connections.clear()
    _seed_data()
    yield


@pytest.fixture
def client():
    return TestClient(app, raise_server_exceptions=False)


@pytest.fixture
def registered_player(client: TestClient):
    """Register a test player and return player data."""
    unique = uuid.uuid4().hex[:6]
    res = client.post(
        "/api/auth/register",
        json={"username": f"TestHero_{unique}", "email": f"test_{unique}@lifecraft.game", "password": "password123"},
    )
    assert res.status_code == 200
    data = res.json()
    assert "player_id" in data
    assert "access_token" in data
    return data


# ---- Auth ----

class TestAuth:
    def test_register(self, client: TestClient):
        res = client.post(
            "/api/auth/register",
            json={"username": "NewPlayer", "email": "new@lifecraft.game", "password": "secret123"},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["username"] == "NewPlayer"
        assert "player_id" in data
        assert "access_token" in data

    def test_register_duplicate_email(self, client: TestClient):
        client.post(
            "/api/auth/register",
            json={"username": "First", "email": "dup@lifecraft.game", "password": "password"},
        )
        res = client.post(
            "/api/auth/register",
            json={"username": "Second", "email": "dup@lifecraft.game", "password": "password"},
        )
        assert res.status_code == 400

    def test_login(self, client: TestClient):
        client.post(
            "/api/auth/register",
            json={"username": "LoginUser", "email": "login@lifecraft.game", "password": "mypassword"},
        )
        res = client.post(
            "/api/auth/login",
            json={"email": "login@lifecraft.game", "password": "mypassword"},
        )
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert data["username"] == "LoginUser"

    def test_login_nonexistent_email(self, client: TestClient):
        res = client.post(
            "/api/auth/login",
            json={"email": "noone@lifecraft.game", "password": "anything"},
        )
        assert res.status_code == 401


# ---- Player ----

class TestPlayer:
    def test_get_player(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        res = client.get(f"/api/player/{pid}")
        assert res.status_code == 200
        data = res.json()
        assert data["username"].startswith("TestHero_")
        assert data["level"] == 1
        assert data["health"] == 100

    def test_get_nonexistent_player(self, client: TestClient):
        res = client.get("/api/player/nonexistent-id")
        assert res.status_code == 404

    def test_update_position(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        res = client.put(
            f"/api/player/{pid}/position",
            json={"x": 10.5, "y": 0, "z": -20.3, "rotation_y": 1.57},
        )
        assert res.status_code == 200
        # Verify position was updated
        player = client.get(f"/api/player/{pid}").json()
        assert player["position_x"] == 10.5
        assert player["position_z"] == -20.3

    def test_switch_mode(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        res = client.put(f"/api/player/{pid}/mode?mode=battle_royale")
        assert res.status_code == 200
        player = client.get(f"/api/player/{pid}").json()
        assert player["current_mode"] == "battle_royale"


# ---- Inventory ----

class TestInventory:
    def test_get_inventory(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        res = client.get(f"/api/player/{pid}/inventory")
        assert res.status_code == 200
        items = res.json()
        # New player gets starter items
        assert len(items) >= 2

    def test_get_all_items(self, client: TestClient):
        res = client.get("/api/items")
        assert res.status_code == 200
        items = res.json()
        assert len(items) > 0


# ---- Resources ----

class TestResources:
    def test_get_resources(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        res = client.get(f"/api/player/{pid}/resources")
        assert res.status_code == 200
        resources = res.json()
        assert "wood" in resources
        assert "stone" in resources

    def test_gather_resource(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        res = client.post(f"/api/player/{pid}/gather?resource_type=wood&amount=10")
        assert res.status_code == 200
        resources = client.get(f"/api/player/{pid}/resources").json()
        assert resources["wood"] >= 10


# ---- Quests ----

class TestQuests:
    def test_get_available_quests(self, client: TestClient):
        res = client.get("/api/quests?player_level=1")
        assert res.status_code == 200
        quests = res.json()
        assert len(quests) > 0

    def test_accept_quest(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        quests = client.get("/api/quests?player_level=1").json()
        quest_id = quests[0]["id"]
        res = client.post(f"/api/player/{pid}/quests/{quest_id}/accept")
        assert res.status_code == 200

    def test_get_player_quests(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        quests = client.get("/api/quests?player_level=1").json()
        client.post(f"/api/player/{pid}/quests/{quests[0]['id']}/accept")
        res = client.get(f"/api/player/{pid}/quests")
        assert res.status_code == 200
        assert len(res.json()) >= 1

    def test_generate_dynamic_quest(self, client: TestClient):
        res = client.post("/api/quests/generate?player_level=5")
        assert res.status_code == 200
        quest = res.json()
        assert "title" in quest
        assert "description" in quest


# ---- Buildings ----

class TestBuildings:
    def test_get_building_types(self, client: TestClient):
        res = client.get("/api/buildings/types")
        assert res.status_code == 200
        types = res.json()
        assert len(types) > 0

    def test_place_building(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        types = client.get("/api/buildings/types").json()
        # Pick a building the player can afford (starts with 500 gold, 100 wood, 50 stone)
        affordable = [t for t in types if t.get("cost_gold", 0) <= 500 and t.get("cost_wood", 0) <= 100 and t.get("cost_stone", 0) <= 50]
        bt_id = affordable[0]["id"]
        res = client.post(
            f"/api/player/{pid}/buildings",
            json={"building_type_id": bt_id, "position_x": 50, "position_z": 50, "rotation": 0},
        )
        assert res.status_code == 200
        building = res.json()
        assert "id" in building
        assert building["level"] == 1

    def test_get_player_buildings(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        types = client.get("/api/buildings/types").json()
        affordable = [t for t in types if t.get("cost_gold", 0) <= 500 and t.get("cost_wood", 0) <= 100 and t.get("cost_stone", 0) <= 50]
        client.post(
            f"/api/player/{pid}/buildings",
            json={"building_type_id": affordable[0]["id"], "position_x": 30, "position_z": 30, "rotation": 0},
        )
        res = client.get(f"/api/player/{pid}/buildings")
        assert res.status_code == 200
        assert len(res.json()) >= 1


# ---- NPCs ----

class TestNPCs:
    def test_get_npcs(self, client: TestClient):
        res = client.get("/api/npcs")
        assert res.status_code == 200
        npcs = res.json()
        assert len(npcs) > 0

    def test_talk_to_npc(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        npcs = client.get("/api/npcs").json()
        friendly = [n for n in npcs if n.get("npc_type") != "enemy"]
        if friendly:
            npc_id = friendly[0]["npc_id"]
            res = client.post(f"/api/npcs/{npc_id}/talk?player_id={pid}")
            assert res.status_code == 200
            data = res.json()
            assert "dialogue" in data


# ---- Combat ----

class TestCombat:
    def test_attack_npc(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        npcs = client.get("/api/npcs").json()
        enemies = [n for n in npcs if n.get("npc_type") == "enemy"]
        if enemies:
            npc_id = enemies[0]["npc_id"]
            res = client.post(f"/api/combat/attack?player_id={pid}&target_npc_id={npc_id}")
            assert res.status_code == 200
            data = res.json()
            assert "damage_dealt" in data
            assert "npc_health" in data


# ---- World ----

class TestWorld:
    def test_get_world_state(self, client: TestClient):
        res = client.get("/api/world")
        assert res.status_code == 200
        data = res.json()
        assert "time_of_day" in data
        assert "weather" in data

    def test_get_weather(self, client: TestClient):
        res = client.get("/api/world/weather")
        assert res.status_code == 200
        data = res.json()
        assert "weather" in data
        assert "time_of_day" in data


# ---- Chat ----

class TestChat:
    def test_send_chat(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        res = client.post(
            f"/api/chat?player_id={pid}",
            json={"channel": "global", "content": "Hello world!"},
        )
        assert res.status_code == 200

    def test_get_chat(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        client.post(
            f"/api/chat?player_id={pid}",
            json={"channel": "global", "content": "Test message"},
        )
        res = client.get("/api/chat/global")
        assert res.status_code == 200
        messages = res.json()
        assert len(messages) >= 1


# ---- Leaderboard ----

class TestLeaderboard:
    def test_get_leaderboard(self, client: TestClient, registered_player: dict):
        res = client.get("/api/leaderboard/kills")
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data, list)


# ---- Battle Royale ----

class TestBattleRoyale:
    def test_create_battle(self, client: TestClient):
        res = client.post("/api/battle/create?max_players=50")
        assert res.status_code == 200
        data = res.json()
        assert "session_id" in data

    def test_get_sessions(self, client: TestClient):
        client.post("/api/battle/create?max_players=50")
        res = client.get("/api/battle/sessions")
        assert res.status_code == 200
        sessions = res.json()
        assert len(sessions) >= 1

    def test_join_battle(self, client: TestClient, registered_player: dict):
        pid = registered_player["player_id"]
        session = client.post("/api/battle/create?max_players=50").json()
        sid = session["session_id"]
        res = client.post(f"/api/battle/{sid}/join/{pid}")
        assert res.status_code == 200


# ---- Marketplace ----

class TestMarketplace:
    def test_get_marketplace(self, client: TestClient):
        res = client.get("/api/marketplace")
        assert res.status_code == 200
        assert isinstance(res.json(), list)
