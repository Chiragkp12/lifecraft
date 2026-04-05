"""AI systems for NPC behavior, quest generation, and adaptive difficulty."""
import random
import math
import time
from typing import Optional


# --- NPC Personality & Memory ---
class NPCMemory:
    """Stores NPC memories of player interactions."""
    def __init__(self, max_memories: int = 50):
        self.memories: list[dict] = []
        self.max_memories = max_memories

    def add(self, memory: dict):
        memory["timestamp"] = time.time()
        self.memories.append(memory)
        if len(self.memories) > self.max_memories:
            self.memories.pop(0)

    def get_about_player(self, player_id: str) -> list[dict]:
        return [m for m in self.memories if m.get("player_id") == player_id]

    def get_recent(self, count: int = 10) -> list[dict]:
        return self.memories[-count:]


class NPCBehavior:
    """AI-driven NPC behavior system."""

    PERSONALITY_TEMPLATES = {
        "wise": {
            "greetings": [
                "Greetings, traveler. The world has much to teach those who listen.",
                "Ah, another soul seeking guidance. What brings you here?",
                "The stars spoke of your arrival. Welcome.",
            ],
            "quest_intro": [
                "I sense great potential in you. Perhaps you could help with a matter...",
                "There is a task that requires someone of your caliber.",
                "The ancient scrolls speak of a challenge meant for one such as you.",
            ],
            "farewell": [
                "May wisdom guide your path.",
                "Remember, knowledge is the greatest weapon.",
                "Go forth with purpose, young one.",
            ],
        },
        "gruff": {
            "greetings": [
                "What do you want? I'm busy.",
                "Make it quick. I've got work to do.",
                "Hmph. Another adventurer looking for trouble.",
            ],
            "quest_intro": [
                "Look, I need something done. You up for it or not?",
                "Got a job. Pays well. Interested?",
                "No one else has the guts for this task.",
            ],
            "farewell": [
                "Now get out of here. I've got metal to forge.",
                "Don't come back empty-handed.",
                "Hmph. We'll see if you're as tough as you look.",
            ],
        },
        "adventurous": {
            "greetings": [
                "Hey there, fellow explorer! What an amazing day for adventure!",
                "You look like someone who knows their way around a dungeon!",
                "I just discovered the most incredible thing! Oh, hi!",
            ],
            "quest_intro": [
                "I found something incredible out there! Want to check it out together?",
                "There's a legendary treasure waiting to be discovered!",
                "I've mapped a route to something extraordinary. Join me!",
            ],
            "farewell": [
                "Race you to the next adventure!",
                "Can't wait to hear about your discoveries!",
                "The world is so vast and beautiful. Enjoy every moment!",
            ],
        },
        "shrewd": {
            "greetings": [
                "Ah, a customer! I've been expecting someone with fine taste.",
                "Welcome, welcome! I have wares from every corner of the world.",
                "Looking to make a deal? You've come to the right place.",
            ],
            "quest_intro": [
                "I have a business proposition that benefits us both...",
                "There's an opportunity for someone clever enough to seize it.",
                "I'll cut you in on a lucrative deal. Interested?",
            ],
            "farewell": [
                "Pleasure doing business with you!",
                "Come back when your pockets are heavier!",
                "Remember, in trade, trust is the most valuable currency.",
            ],
        },
        "stern": {
            "greetings": [
                "State your business, citizen.",
                "This area is under my protection. Identify yourself.",
                "Move along unless you have official business.",
            ],
            "quest_intro": [
                "There's been a security threat. I need capable hands.",
                "Duty calls, and I cannot leave my post. Will you serve?",
                "The defense of this settlement requires immediate action.",
            ],
            "farewell": [
                "Stay vigilant out there.",
                "Report any suspicious activity immediately.",
                "May your blade stay sharp and your shield strong.",
            ],
        },
    }

    @classmethod
    def generate_dialogue(
        cls,
        personality_trait: str,
        context: str,
        player_name: str = "Adventurer",
        player_level: int = 1,
        interaction_history: Optional[list] = None,
    ) -> str:
        """Generate contextual NPC dialogue."""
        templates = cls.PERSONALITY_TEMPLATES.get(
            personality_trait, cls.PERSONALITY_TEMPLATES["wise"]
        )

        if context == "greeting":
            base = random.choice(templates["greetings"])
            if interaction_history and len(interaction_history) > 0:
                base = f"Ah, {player_name}! Good to see you again. " + base
            elif player_level > 10:
                base = f"A warrior of great renown! " + base
            return base

        elif context == "quest":
            return random.choice(templates["quest_intro"])

        elif context == "farewell":
            return random.choice(templates["farewell"])

        elif context == "trade":
            return f"Let me show you what I have available, {player_name}."

        return random.choice(templates["greetings"])


# --- Quest Generation ---
class QuestGenerator:
    """Generates dynamic quests based on player state and world conditions."""

    QUEST_TEMPLATES = [
        {
            "title_template": "The {adjective} {noun}",
            "desc_template": "A {adjective} {noun} has been spotted near {location}. Deal with the threat.",
            "type": "combat",
            "objectives": [{"type": "kill", "target": "{enemy}", "count": "{count}"}],
        },
        {
            "title_template": "Gathering {resource}",
            "desc_template": "The settlement needs {count} units of {resource}. Gather them from the wilderness.",
            "type": "gather",
            "objectives": [{"type": "gather", "target": "{resource}", "count": "{count}"}],
        },
        {
            "title_template": "Explore the {location}",
            "desc_template": "Rumors speak of hidden treasures in the {location}. Investigate and report back.",
            "type": "explore",
            "objectives": [{"type": "reach", "target": "{location}", "count": 1}],
        },
        {
            "title_template": "Defend {location}",
            "desc_template": "Enemies are converging on {location}! Defeat {count} attackers to save the settlement.",
            "type": "defend",
            "objectives": [{"type": "kill", "target": "invader", "count": "{count}"}],
        },
        {
            "title_template": "The Merchant's Request",
            "desc_template": "A merchant needs {count} {item} delivered to {location}.",
            "type": "delivery",
            "objectives": [{"type": "deliver", "target": "{item}", "count": "{count}"}],
        },
        {
            "title_template": "Build a {building}",
            "desc_template": "The settlement requires a new {building}. Construct it to expand our civilization.",
            "type": "build",
            "objectives": [{"type": "build", "target": "{building}", "count": 1}],
        },
    ]

    ADJECTIVES = ["menacing", "ancient", "corrupted", "mysterious", "wild", "savage", "enchanted", "forgotten"]
    NOUNS = ["beast", "spirit", "guardian", "creature", "wraith", "golem", "serpent", "dragon"]
    LOCATIONS = ["Dark Forest", "Crystal Caverns", "Misty Mountains", "Scorched Plains", "Sunken Ruins", "Frozen Peak", "Shadow Valley"]
    ENEMIES = ["Shadow Wolf", "Forest Troll", "Dark Knight", "Bandit", "Skeleton", "Giant Spider", "Fire Elemental"]
    RESOURCES = ["wood", "stone", "iron", "crystal", "food", "herbs"]
    ITEMS = ["Health Potion", "Iron Ore", "Rare Herbs", "Ancient Scroll", "Enchanted Gem"]
    BUILDINGS = ["Watchtower", "Farm", "Market", "Barracks", "Mine"]

    @classmethod
    def generate(cls, player_level: int = 1, player_mode: str = "rpg", world_weather: str = "clear") -> dict:
        """Generate a quest appropriate for the player's level and context."""
        template = random.choice(cls.QUEST_TEMPLATES)

        # Scale difficulty based on player level
        difficulty = min(10, max(1, player_level // 2 + random.randint(0, 2)))
        base_count = max(1, difficulty * 2)

        adjective = random.choice(cls.ADJECTIVES)
        noun = random.choice(cls.NOUNS)
        location = random.choice(cls.LOCATIONS)
        enemy = random.choice(cls.ENEMIES)
        resource = random.choice(cls.RESOURCES)
        item = random.choice(cls.ITEMS)
        building = random.choice(cls.BUILDINGS)
        count = random.randint(max(1, base_count - 2), base_count + 3)

        # Build title and description
        title = template["title_template"].format(
            adjective=adjective, noun=noun, resource=resource,
            location=location, building=building
        )
        description = template["desc_template"].format(
            adjective=adjective, noun=noun, location=location,
            count=count, resource=resource, enemy=enemy,
            item=item, building=building
        )

        # Build objectives
        objectives = []
        for obj in template["objectives"]:
            objectives.append({
                "type": obj["type"],
                "target": obj["target"].format(
                    enemy=enemy, resource=resource, location=location,
                    item=item, building=building
                ),
                "count": int(str(obj["count"]).format(count=count)) if isinstance(obj["count"], str) else obj["count"],
                "current": 0,
            })

        # Scale rewards
        base_gold = 50 * difficulty
        base_xp = 30 * difficulty

        # Weather bonus
        if world_weather in ("storm", "snow"):
            base_gold = int(base_gold * 1.5)
            base_xp = int(base_xp * 1.3)
            description += " (Weather bonus: increased rewards!)"

        return {
            "title": title,
            "description": description,
            "quest_type": "dynamic",
            "difficulty": difficulty,
            "min_level": max(1, player_level - 2),
            "reward_gold": base_gold + random.randint(0, 50),
            "reward_experience": base_xp + random.randint(0, 30),
            "objectives": objectives,
            "is_ai_generated": True,
        }


# --- Adaptive Difficulty ---
class AdaptiveDifficulty:
    """Adjusts game difficulty based on player performance."""

    def __init__(self):
        self.player_stats: dict[str, dict] = {}

    def record_event(self, player_id: str, event_type: str, success: bool):
        """Record a player event for difficulty analysis."""
        if player_id not in self.player_stats:
            self.player_stats[player_id] = {
                "combat_wins": 0,
                "combat_losses": 0,
                "deaths": 0,
                "quests_completed": 0,
                "quests_failed": 0,
                "avg_time_alive_br": 0,
                "total_damage_dealt": 0,
                "total_damage_taken": 0,
            }

        stats = self.player_stats[player_id]
        if event_type == "combat":
            if success:
                stats["combat_wins"] += 1
            else:
                stats["combat_losses"] += 1
        elif event_type == "death":
            stats["deaths"] += 1
        elif event_type == "quest":
            if success:
                stats["quests_completed"] += 1
            else:
                stats["quests_failed"] += 1

    def get_difficulty_modifier(self, player_id: str) -> float:
        """Get difficulty modifier (0.5 = easier, 1.0 = normal, 1.5 = harder)."""
        if player_id not in self.player_stats:
            return 1.0

        stats = self.player_stats[player_id]
        total_combats = stats["combat_wins"] + stats["combat_losses"]
        if total_combats == 0:
            return 1.0

        win_rate = stats["combat_wins"] / total_combats

        # Adjust based on performance
        if win_rate > 0.8:
            return 1.3  # Player is dominating, make it harder
        elif win_rate > 0.6:
            return 1.1  # Slightly harder
        elif win_rate < 0.3:
            return 0.7  # Player struggling, make it easier
        elif win_rate < 0.4:
            return 0.85  # Slightly easier

        return 1.0

    def scale_enemy_stats(self, player_id: str, base_health: int, base_damage: int) -> tuple[int, int]:
        """Scale enemy stats based on player difficulty."""
        mod = self.get_difficulty_modifier(player_id)
        return int(base_health * mod), int(base_damage * mod)


# --- NPC AI Behavior Tree ---
class NPCAIController:
    """Controls NPC behavior using simple behavior trees."""

    class State:
        IDLE = "idle"
        PATROL = "patrol"
        CHASE = "chase"
        ATTACK = "attack"
        FLEE = "flee"
        TALK = "talk"
        TRADE = "trade"
        RETURN = "return"

    def __init__(self, npc_id: str, npc_type: str, home_x: float = 0, home_z: float = 0):
        self.npc_id = npc_id
        self.npc_type = npc_type
        self.state = self.State.IDLE
        self.x = home_x
        self.z = home_z
        self.home_x = home_x
        self.home_z = home_z
        self.health = 100
        self.max_health = 100
        self.target_id: Optional[str] = None
        self.patrol_points: list[tuple[float, float]] = []
        self.patrol_index = 0
        self.detection_range = 30.0
        self.attack_range = 5.0
        self.flee_threshold = 0.2  # Flee at 20% HP
        self.damage = 10
        self.speed = 3.0
        self.last_attack_time = 0.0
        self.attack_cooldown = 2.0
        self.memory = NPCMemory()

        # Generate patrol points around home
        for i in range(4):
            angle = (i / 4) * 2 * math.pi
            px = home_x + math.cos(angle) * 20
            pz = home_z + math.sin(angle) * 20
            self.patrol_points.append((px, pz))

    def update(self, dt: float, nearby_players: list[dict]) -> list[dict]:
        """Update NPC AI, return events."""
        events = []

        if self.npc_type == "enemy":
            events.extend(self._update_enemy(dt, nearby_players))
        elif self.npc_type in ("merchant", "quest_giver", "guard"):
            events.extend(self._update_friendly(dt, nearby_players))

        return events

    def _update_enemy(self, dt: float, nearby_players: list[dict]) -> list[dict]:
        events = []

        # Check health for flee
        if self.health / self.max_health < self.flee_threshold:
            self.state = self.State.FLEE
            dx = self.home_x - self.x
            dz = self.home_z - self.z
            dist = math.sqrt(dx * dx + dz * dz) or 1
            self.x += (dx / dist) * self.speed * dt
            self.z += (dz / dist) * self.speed * dt
            return events

        # Find nearest player
        nearest = None
        nearest_dist = float("inf")
        for p in nearby_players:
            dx = p["x"] - self.x
            dz = p["z"] - self.z
            d = math.sqrt(dx * dx + dz * dz)
            if d < nearest_dist:
                nearest = p
                nearest_dist = d

        if nearest and nearest_dist < self.detection_range:
            if nearest_dist < self.attack_range:
                self.state = self.State.ATTACK
                self.target_id = nearest["player_id"]
                now = time.time()
                if now - self.last_attack_time >= self.attack_cooldown:
                    self.last_attack_time = now
                    events.append({
                        "type": "npc_attack",
                        "npc_id": self.npc_id,
                        "target_id": nearest["player_id"],
                        "damage": self.damage,
                    })
            else:
                self.state = self.State.CHASE
                dx = nearest["x"] - self.x
                dz = nearest["z"] - self.z
                dist = math.sqrt(dx * dx + dz * dz) or 1
                self.x += (dx / dist) * self.speed * dt
                self.z += (dz / dist) * self.speed * dt
        else:
            # Patrol
            self.state = self.State.PATROL
            if self.patrol_points:
                tx, tz = self.patrol_points[self.patrol_index]
                dx = tx - self.x
                dz = tz - self.z
                dist = math.sqrt(dx * dx + dz * dz)
                if dist < 1:
                    self.patrol_index = (self.patrol_index + 1) % len(self.patrol_points)
                else:
                    self.x += (dx / dist) * self.speed * 0.5 * dt
                    self.z += (dz / dist) * self.speed * 0.5 * dt

        return events

    def _update_friendly(self, dt: float, nearby_players: list[dict]) -> list[dict]:
        """Friendly NPCs stay near home and face players."""
        dx = self.home_x - self.x
        dz = self.home_z - self.z
        dist = math.sqrt(dx * dx + dz * dz)
        if dist > 2:
            self.x += (dx / dist) * self.speed * 0.3 * dt
            self.z += (dz / dist) * self.speed * 0.3 * dt
        self.state = self.State.IDLE
        return []

    def to_dict(self) -> dict:
        return {
            "npc_id": self.npc_id,
            "npc_type": self.npc_type,
            "state": self.state,
            "x": round(self.x, 2),
            "z": round(self.z, 2),
            "health": self.health,
            "max_health": self.max_health,
            "target_id": self.target_id,
        }


# Global instances
quest_generator = QuestGenerator()
adaptive_difficulty = AdaptiveDifficulty()
