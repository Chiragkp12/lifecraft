"""In-memory game state manager for real-time gameplay."""
import time
import math
import random
from typing import Optional


class PlayerState:
    """Real-time state for a connected player."""
    def __init__(self, player_id: str, username: str):
        self.player_id = player_id
        self.username = username
        self.x = 0.0
        self.y = 0.0
        self.z = 0.0
        self.rotation_y = 0.0
        self.health = 100
        self.max_health = 100
        self.mana = 50
        self.max_mana = 50
        self.level = 1
        self.mode = "social"
        self.is_alive = True
        self.equipped_weapon: Optional[str] = None
        self.battle_session_id: Optional[str] = None
        self.last_update = time.time()

    def to_dict(self) -> dict:
        return {
            "player_id": self.player_id,
            "username": self.username,
            "x": self.x,
            "y": self.y,
            "z": self.z,
            "rotation_y": self.rotation_y,
            "health": self.health,
            "max_health": self.max_health,
            "mana": self.mana,
            "level": self.level,
            "mode": self.mode,
            "is_alive": self.is_alive,
        }


class BattleRoyaleState:
    """State for a battle royale session."""
    def __init__(self, session_id: str, max_players: int = 100):
        self.session_id = session_id
        self.status = "waiting"
        self.max_players = max_players
        self.players: dict[str, PlayerState] = {}
        self.safe_zone_radius = 500.0
        self.safe_zone_center_x = 0.0
        self.safe_zone_center_z = 0.0
        self.shrink_rate = 0.5  # units per second
        self.min_radius = 20.0
        self.started_at: Optional[float] = None
        self.phase = 0
        self.phase_duration = 60.0  # seconds per phase

    def add_player(self, player: PlayerState) -> bool:
        if len(self.players) >= self.max_players:
            return False
        player.battle_session_id = self.session_id
        player.mode = "battle_royale"
        player.health = 100
        player.is_alive = True
        # Random spawn position within safe zone
        angle = random.uniform(0, 2 * math.pi)
        dist = random.uniform(0, self.safe_zone_radius * 0.8)
        player.x = self.safe_zone_center_x + math.cos(angle) * dist
        player.z = self.safe_zone_center_z + math.sin(angle) * dist
        player.y = 50.0  # Drop from sky
        self.players[player.player_id] = player
        return True

    def remove_player(self, player_id: str):
        self.players.pop(player_id, None)

    def start(self):
        self.status = "active"
        self.started_at = time.time()
        self.phase = 1

    def update(self) -> list[dict]:
        """Update battle state, return events."""
        if self.status != "active":
            return []
        events = []
        elapsed = time.time() - (self.started_at or time.time())

        # Shrink safe zone every phase
        new_phase = int(elapsed / self.phase_duration) + 1
        if new_phase > self.phase:
            self.phase = new_phase
            old_radius = self.safe_zone_radius
            self.safe_zone_radius = max(
                self.min_radius,
                500.0 - (self.phase * 50.0)
            )
            events.append({
                "type": "zone_shrink",
                "phase": self.phase,
                "radius": self.safe_zone_radius,
                "center_x": self.safe_zone_center_x,
                "center_z": self.safe_zone_center_z,
            })

        # Check players outside zone
        for pid, p in self.players.items():
            if not p.is_alive:
                continue
            dx = p.x - self.safe_zone_center_x
            dz = p.z - self.safe_zone_center_z
            dist = math.sqrt(dx * dx + dz * dz)
            if dist > self.safe_zone_radius:
                damage = int((dist - self.safe_zone_radius) * 0.1) + 1
                p.health = max(0, p.health - damage)
                if p.health <= 0:
                    p.is_alive = False
                    events.append({
                        "type": "elimination",
                        "player_id": pid,
                        "cause": "zone_damage",
                    })

        # Check win condition
        alive = [p for p in self.players.values() if p.is_alive]
        if len(alive) <= 1 and len(self.players) > 1:
            self.status = "finished"
            winner = alive[0] if alive else None
            events.append({
                "type": "game_over",
                "winner_id": winner.player_id if winner else None,
                "winner_name": winner.username if winner else None,
            })

        return events

    def to_dict(self) -> dict:
        return {
            "session_id": self.session_id,
            "status": self.status,
            "player_count": len(self.players),
            "alive_count": sum(1 for p in self.players.values() if p.is_alive),
            "safe_zone_radius": self.safe_zone_radius,
            "safe_zone_center_x": self.safe_zone_center_x,
            "safe_zone_center_z": self.safe_zone_center_z,
            "phase": self.phase,
        }


class WorldStateManager:
    """Manages the persistent world state."""
    def __init__(self):
        self.time_of_day = 12.0  # Noon
        self.time_speed = 1.0  # 1 game hour = 1 real minute
        self.weather = "clear"
        self.weather_intensity = 0.0
        self.weather_timer = 0.0
        self.weather_duration = 300.0  # seconds
        self.players: dict[str, PlayerState] = {}
        self.battle_sessions: dict[str, BattleRoyaleState] = {}
        self.active_events: list[dict] = []
        self.last_update = time.time()

    def update(self, dt: float):
        """Update world state each tick."""
        # Advance time of day
        self.time_of_day += (dt * self.time_speed) / 60.0
        if self.time_of_day >= 24.0:
            self.time_of_day -= 24.0

        # Weather transitions
        self.weather_timer += dt
        if self.weather_timer >= self.weather_duration:
            self.weather_timer = 0
            self._transition_weather()

        # Update battle sessions
        for session in list(self.battle_sessions.values()):
            if session.status == "active":
                session.update()
            elif session.status == "finished":
                # Clean up after 30 seconds
                if time.time() - (session.started_at or 0) > 300:
                    del self.battle_sessions[session.session_id]

    def _transition_weather(self):
        """Randomly transition weather."""
        weathers = ["clear", "cloudy", "rain", "storm", "fog", "snow"]
        weights = [0.35, 0.25, 0.15, 0.05, 0.1, 0.1]
        self.weather = random.choices(weathers, weights=weights, k=1)[0]
        self.weather_intensity = random.uniform(0.2, 1.0)
        self.weather_duration = random.uniform(120, 600)

    def get_state(self) -> dict:
        return {
            "time_of_day": round(self.time_of_day, 2),
            "weather": self.weather,
            "weather_intensity": round(self.weather_intensity, 2),
            "online_players": len(self.players),
            "active_battles": len([s for s in self.battle_sessions.values() if s.status == "active"]),
            "active_events": self.active_events,
        }

    def add_player(self, player: PlayerState):
        self.players[player.player_id] = player

    def remove_player(self, player_id: str):
        self.players.pop(player_id, None)
        # Also remove from battle sessions
        for session in self.battle_sessions.values():
            session.remove_player(player_id)

    def create_battle_session(self, max_players: int = 100) -> BattleRoyaleState:
        import uuid
        session_id = str(uuid.uuid4())
        session = BattleRoyaleState(session_id, max_players)
        self.battle_sessions[session_id] = session
        return session


# Global singleton
world_state = WorldStateManager()
