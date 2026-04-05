-- LifeCraft: The Living World Engine
-- Supabase Database Schema
-- Run this in Supabase SQL Editor to set up the database

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- PLAYER PROFILES
-- ============================================
CREATE TABLE IF NOT EXISTS players (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_id UUID UNIQUE NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100),
    avatar_url TEXT,
    level INTEGER DEFAULT 1,
    experience BIGINT DEFAULT 0,
    health INTEGER DEFAULT 100,
    max_health INTEGER DEFAULT 100,
    mana INTEGER DEFAULT 50,
    max_mana INTEGER DEFAULT 50,
    strength INTEGER DEFAULT 10,
    agility INTEGER DEFAULT 10,
    intelligence INTEGER DEFAULT 10,
    gold BIGINT DEFAULT 500,
    premium_currency INTEGER DEFAULT 0,
    guild_id UUID,
    current_mode VARCHAR(20) DEFAULT 'social',
    position_x FLOAT DEFAULT 0,
    position_y FLOAT DEFAULT 0,
    position_z FLOAT DEFAULT 0,
    last_login TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_online BOOLEAN DEFAULT FALSE,
    total_kills INTEGER DEFAULT 0,
    total_deaths INTEGER DEFAULT 0,
    total_wins INTEGER DEFAULT 0,
    playtime_seconds BIGINT DEFAULT 0
);

-- ============================================
-- INVENTORY SYSTEM
-- ============================================
CREATE TABLE IF NOT EXISTS item_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    item_type VARCHAR(30) NOT NULL, -- weapon, armor, consumable, material, building, cosmetic
    rarity VARCHAR(20) DEFAULT 'common', -- common, uncommon, rare, epic, legendary
    base_damage INTEGER DEFAULT 0,
    base_defense INTEGER DEFAULT 0,
    base_healing INTEGER DEFAULT 0,
    stack_limit INTEGER DEFAULT 1,
    buy_price INTEGER DEFAULT 0,
    sell_price INTEGER DEFAULT 0,
    icon_url TEXT,
    model_id VARCHAR(100),
    properties JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES item_definitions(id),
    quantity INTEGER DEFAULT 1,
    slot_index INTEGER,
    is_equipped BOOLEAN DEFAULT FALSE,
    durability INTEGER DEFAULT 100,
    enchantments JSONB DEFAULT '[]',
    acquired_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_inventory_player ON player_inventory(player_id);

-- ============================================
-- SKILLS & ABILITIES
-- ============================================
CREATE TABLE IF NOT EXISTS skill_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    skill_type VARCHAR(30) NOT NULL, -- combat, crafting, building, social
    max_level INTEGER DEFAULT 10,
    base_cooldown FLOAT DEFAULT 1.0,
    mana_cost INTEGER DEFAULT 0,
    damage_multiplier FLOAT DEFAULT 1.0,
    icon_url TEXT,
    properties JSONB DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS player_skills (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES skill_definitions(id),
    current_level INTEGER DEFAULT 1,
    experience BIGINT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    slot_index INTEGER,
    UNIQUE(player_id, skill_id)
);

-- ============================================
-- QUEST SYSTEM
-- ============================================
CREATE TABLE IF NOT EXISTS quests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(200) NOT NULL,
    description TEXT,
    quest_type VARCHAR(30) NOT NULL, -- main, side, daily, dynamic, event
    difficulty INTEGER DEFAULT 1,
    min_level INTEGER DEFAULT 1,
    reward_gold INTEGER DEFAULT 0,
    reward_experience INTEGER DEFAULT 0,
    reward_items JSONB DEFAULT '[]',
    objectives JSONB DEFAULT '[]',
    prerequisites JSONB DEFAULT '[]',
    is_ai_generated BOOLEAN DEFAULT FALSE,
    npc_giver_id UUID,
    time_limit_seconds INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_quests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    quest_id UUID NOT NULL REFERENCES quests(id),
    status VARCHAR(20) DEFAULT 'active', -- active, completed, failed, abandoned
    progress JSONB DEFAULT '{}',
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    UNIQUE(player_id, quest_id)
);

-- ============================================
-- GUILD / ALLIANCE SYSTEM
-- ============================================
CREATE TABLE IF NOT EXISTS guilds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    leader_id UUID NOT NULL REFERENCES players(id),
    level INTEGER DEFAULT 1,
    experience BIGINT DEFAULT 0,
    max_members INTEGER DEFAULT 50,
    treasury_gold BIGINT DEFAULT 0,
    emblem_url TEXT,
    is_recruiting BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS guild_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guild_id UUID NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    role VARCHAR(20) DEFAULT 'member', -- leader, officer, member
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(guild_id, player_id)
);

ALTER TABLE players ADD CONSTRAINT fk_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE SET NULL;

-- ============================================
-- CITY BUILDER / STRUCTURES
-- ============================================
CREATE TABLE IF NOT EXISTS building_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    building_type VARCHAR(30) NOT NULL, -- residential, commercial, military, resource, decoration
    max_level INTEGER DEFAULT 5,
    base_cost JSONB DEFAULT '{}',
    upgrade_costs JSONB DEFAULT '[]',
    production JSONB DEFAULT '{}',
    model_id VARCHAR(100),
    size_x INTEGER DEFAULT 1,
    size_z INTEGER DEFAULT 1,
    properties JSONB DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS player_buildings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    building_id UUID NOT NULL REFERENCES building_definitions(id),
    level INTEGER DEFAULT 1,
    position_x FLOAT NOT NULL,
    position_y FLOAT DEFAULT 0,
    position_z FLOAT NOT NULL,
    rotation FLOAT DEFAULT 0,
    health INTEGER DEFAULT 100,
    is_active BOOLEAN DEFAULT TRUE,
    production_started_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_buildings_player ON player_buildings(player_id);

-- ============================================
-- RESOURCES
-- ============================================
CREATE TABLE IF NOT EXISTS player_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    resource_type VARCHAR(30) NOT NULL, -- wood, stone, iron, food, crystal
    amount BIGINT DEFAULT 0,
    UNIQUE(player_id, resource_type)
);

-- ============================================
-- BATTLE ROYALE
-- ============================================
CREATE TABLE IF NOT EXISTS battle_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    status VARCHAR(20) DEFAULT 'waiting', -- waiting, active, finished
    max_players INTEGER DEFAULT 100,
    current_players INTEGER DEFAULT 0,
    map_id VARCHAR(50) DEFAULT 'default',
    safe_zone_radius FLOAT DEFAULT 500,
    safe_zone_center_x FLOAT DEFAULT 0,
    safe_zone_center_z FLOAT DEFAULT 0,
    winner_id UUID REFERENCES players(id),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS battle_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES battle_sessions(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES players(id),
    kills INTEGER DEFAULT 0,
    damage_dealt BIGINT DEFAULT 0,
    placement INTEGER,
    eliminated_at TIMESTAMPTZ,
    UNIQUE(session_id, player_id)
);

-- ============================================
-- MARKETPLACE / TRADING
-- ============================================
CREATE TABLE IF NOT EXISTS marketplace_listings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID NOT NULL REFERENCES players(id),
    item_id UUID NOT NULL REFERENCES item_definitions(id),
    quantity INTEGER DEFAULT 1,
    price_gold INTEGER NOT NULL,
    status VARCHAR(20) DEFAULT 'active', -- active, sold, cancelled, expired
    buyer_id UUID REFERENCES players(id),
    listed_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '7 days'),
    sold_at TIMESTAMPTZ
);

CREATE INDEX idx_marketplace_status ON marketplace_listings(status);

-- ============================================
-- CHAT / MESSAGES
-- ============================================
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID NOT NULL REFERENCES players(id),
    channel VARCHAR(30) NOT NULL, -- global, guild, party, whisper, trade
    recipient_id UUID REFERENCES players(id),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_chat_channel ON chat_messages(channel, created_at DESC);

-- ============================================
-- LEADERBOARDS
-- ============================================
CREATE TABLE IF NOT EXISTS leaderboard_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    category VARCHAR(30) NOT NULL, -- kills, wins, level, gold, buildings
    score BIGINT DEFAULT 0,
    season INTEGER DEFAULT 1,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(player_id, category, season)
);

CREATE INDEX idx_leaderboard ON leaderboard_entries(category, season, score DESC);

-- ============================================
-- NPC DATA
-- ============================================
CREATE TABLE IF NOT EXISTS npcs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    npc_type VARCHAR(30) NOT NULL, -- merchant, quest_giver, guard, wanderer, enemy
    personality JSONB DEFAULT '{}',
    dialogue_context TEXT,
    memory JSONB DEFAULT '[]',
    position_x FLOAT DEFAULT 0,
    position_y FLOAT DEFAULT 0,
    position_z FLOAT DEFAULT 0,
    health INTEGER DEFAULT 100,
    level INTEGER DEFAULT 1,
    loot_table JSONB DEFAULT '[]',
    is_hostile BOOLEAN DEFAULT FALSE,
    respawn_seconds INTEGER DEFAULT 300,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- WORLD EVENTS
-- ============================================
CREATE TABLE IF NOT EXISTS world_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(30) NOT NULL, -- weather, invasion, festival, boss_spawn, market_crash
    title VARCHAR(200),
    description TEXT,
    severity INTEGER DEFAULT 1,
    affected_area JSONB DEFAULT '{}',
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ends_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT TRUE,
    properties JSONB DEFAULT '{}'
);

-- ============================================
-- GAME STATE (persistent world)
-- ============================================
CREATE TABLE IF NOT EXISTS world_state (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(100) UNIQUE NOT NULL,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SEED DATA: Items
-- ============================================
INSERT INTO item_definitions (name, description, item_type, rarity, base_damage, buy_price, sell_price, model_id) VALUES
    ('Iron Sword', 'A sturdy iron sword', 'weapon', 'common', 15, 100, 50, 'sword_iron'),
    ('Steel Sword', 'A sharp steel blade', 'weapon', 'uncommon', 25, 300, 150, 'sword_steel'),
    ('Dragon Blade', 'Forged in dragonfire', 'weapon', 'legendary', 80, 5000, 2500, 'sword_dragon'),
    ('Wooden Shield', 'Basic wooden shield', 'armor', 'common', 0, 80, 40, 'shield_wood'),
    ('Iron Armor', 'Heavy iron plate armor', 'armor', 'common', 0, 200, 100, 'armor_iron'),
    ('Health Potion', 'Restores 50 HP', 'consumable', 'common', 0, 25, 12, 'potion_health'),
    ('Mana Potion', 'Restores 30 MP', 'consumable', 'common', 0, 30, 15, 'potion_mana'),
    ('Wood Planks', 'Building material', 'material', 'common', 0, 10, 5, 'material_wood'),
    ('Stone Blocks', 'Building material', 'material', 'common', 0, 15, 7, 'material_stone'),
    ('Assault Rifle', 'Rapid fire weapon', 'weapon', 'uncommon', 30, 500, 250, 'gun_ar'),
    ('Sniper Rifle', 'Long range precision', 'weapon', 'rare', 60, 800, 400, 'gun_sniper'),
    ('Shotgun', 'Close range devastation', 'weapon', 'uncommon', 45, 400, 200, 'gun_shotgun'),
    ('Crystal Gem', 'Rare crafting material', 'material', 'epic', 0, 1000, 500, 'material_crystal'),
    ('Town Hall Blueprint', 'Build a Town Hall', 'building', 'rare', 0, 2000, 1000, 'building_townhall'),
    ('Farm Blueprint', 'Build a Farm', 'building', 'common', 0, 500, 250, 'building_farm');

-- Seed Skills
INSERT INTO skill_definitions (name, description, skill_type, max_level, base_cooldown, mana_cost, damage_multiplier) VALUES
    ('Slash', 'Powerful melee attack', 'combat', 10, 1.5, 10, 1.5),
    ('Fireball', 'Launches a fireball', 'combat', 10, 3.0, 25, 2.5),
    ('Heal', 'Restore health', 'combat', 10, 5.0, 30, 0),
    ('Shield Bash', 'Stun and damage', 'combat', 5, 4.0, 15, 1.2),
    ('Snipe', 'Precise long range shot', 'combat', 10, 2.0, 20, 3.0),
    ('Harvest', 'Gather resources faster', 'crafting', 10, 0, 0, 0),
    ('Fortify', 'Strengthen buildings', 'building', 5, 0, 20, 0),
    ('Trade', 'Better marketplace prices', 'social', 10, 0, 0, 0);

-- Seed Buildings
INSERT INTO building_definitions (name, description, building_type, max_level, base_cost, model_id, size_x, size_z) VALUES
    ('Town Hall', 'Center of your settlement', 'residential', 5, '{"gold": 1000, "wood": 200, "stone": 200}', 'building_townhall', 3, 3),
    ('Farm', 'Produces food over time', 'resource', 5, '{"gold": 300, "wood": 100}', 'building_farm', 2, 2),
    ('Barracks', 'Train combat units', 'military', 5, '{"gold": 800, "wood": 150, "stone": 300}', 'building_barracks', 2, 3),
    ('Market', 'Trade with other players', 'commercial', 3, '{"gold": 500, "wood": 100, "stone": 100}', 'building_market', 2, 2),
    ('Watchtower', 'Defensive lookout', 'military', 3, '{"gold": 400, "stone": 200}', 'building_watchtower', 1, 1),
    ('Mine', 'Extracts stone and iron', 'resource', 5, '{"gold": 600, "wood": 200}', 'building_mine', 2, 2),
    ('Lumber Mill', 'Processes wood faster', 'resource', 5, '{"gold": 400, "wood": 50, "stone": 100}', 'building_lumber', 2, 2),
    ('Wall', 'Defensive wall segment', 'military', 3, '{"stone": 50}', 'building_wall', 1, 1),
    ('Fountain', 'Decorative fountain', 'decoration', 1, '{"gold": 200, "stone": 50}', 'building_fountain', 1, 1);

-- Seed Quests
INSERT INTO quests (title, description, quest_type, difficulty, min_level, reward_gold, reward_experience, objectives) VALUES
    ('Welcome to LifeCraft', 'Learn the basics of survival in this world', 'main', 1, 1, 100, 50, '[{"type": "talk", "target": "Elder Sage", "count": 1}]'),
    ('First Blood', 'Defeat 5 enemies in combat', 'main', 2, 1, 200, 100, '[{"type": "kill", "target": "enemy", "count": 5}]'),
    ('Resource Gatherer', 'Collect 50 wood and 30 stone', 'side', 1, 1, 150, 75, '[{"type": "gather", "target": "wood", "count": 50}, {"type": "gather", "target": "stone", "count": 30}]'),
    ('Builder''s Dream', 'Construct your first building', 'main', 2, 3, 500, 200, '[{"type": "build", "target": "any", "count": 1}]'),
    ('Market Master', 'Complete 3 trades on the marketplace', 'side', 3, 5, 300, 150, '[{"type": "trade", "count": 3}]'),
    ('Battle Royale Champion', 'Win a Battle Royale match', 'main', 5, 5, 2000, 1000, '[{"type": "win_br", "count": 1}]'),
    ('Guild Founder', 'Create or join a guild', 'side', 2, 3, 200, 100, '[{"type": "join_guild", "count": 1}]'),
    ('Dragon Slayer', 'Defeat the Ancient Dragon', 'main', 10, 15, 10000, 5000, '[{"type": "kill", "target": "ancient_dragon", "count": 1}]');

-- Seed NPCs
INSERT INTO npcs (name, npc_type, personality, dialogue_context, position_x, position_z, health, level, is_hostile) VALUES
    ('Elder Sage', 'quest_giver', '{"trait": "wise", "mood": "calm", "backstory": "Ancient keeper of knowledge"}', 'A wise elder who guides new players. Speaks with gravitas and warmth.', 5, 10, 200, 10, FALSE),
    ('Blacksmith Kara', 'merchant', '{"trait": "gruff", "mood": "busy", "backstory": "Former soldier turned craftsman"}', 'A no-nonsense blacksmith. Short sentences, focused on work.', -15, 5, 150, 8, FALSE),
    ('Scout Finn', 'quest_giver', '{"trait": "adventurous", "mood": "excited", "backstory": "Young explorer mapping the world"}', 'An enthusiastic scout always looking for adventure partners.', 20, -10, 80, 5, FALSE),
    ('Merchant Lyla', 'merchant', '{"trait": "shrewd", "mood": "friendly", "backstory": "Traveling merchant from distant lands"}', 'A clever trader who always has a deal to offer.', 0, 15, 100, 6, FALSE),
    ('Guard Captain Rex', 'guard', '{"trait": "stern", "mood": "alert", "backstory": "Decorated war veteran protecting the town"}', 'A serious guard captain. Formal speech, duty-focused.', -5, 0, 300, 15, FALSE),
    ('Shadow Wolf', 'enemy', '{}', '', 50, 50, 60, 3, TRUE),
    ('Forest Troll', 'enemy', '{}', '', 80, -40, 150, 7, TRUE),
    ('Ancient Dragon', 'enemy', '{}', '', 200, 200, 1000, 20, TRUE);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_resources ENABLE ROW LEVEL SECURITY;

-- Players can read all profiles but only update their own
CREATE POLICY "Players can view all profiles" ON players FOR SELECT USING (true);
CREATE POLICY "Players can update own profile" ON players FOR UPDATE USING (auth.uid() = auth_id);

-- Inventory policies
CREATE POLICY "Players can view own inventory" ON player_inventory FOR SELECT USING (
    player_id IN (SELECT id FROM players WHERE auth_id = auth.uid())
);
CREATE POLICY "Players can manage own inventory" ON player_inventory FOR ALL USING (
    player_id IN (SELECT id FROM players WHERE auth_id = auth.uid())
);

-- Enable realtime for key tables
ALTER PUBLICATION supabase_realtime ADD TABLE players;
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE battle_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE world_events;
ALTER PUBLICATION supabase_realtime ADD TABLE marketplace_listings;

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to update player position
CREATE OR REPLACE FUNCTION update_player_position(
    p_player_id UUID,
    p_x FLOAT,
    p_y FLOAT,
    p_z FLOAT
) RETURNS VOID AS $$
BEGIN
    UPDATE players SET position_x = p_x, position_y = p_y, position_z = p_z, updated_at = NOW()
    WHERE id = p_player_id;
END;
$$ LANGUAGE plpgsql;

-- Function to award experience and handle leveling
CREATE OR REPLACE FUNCTION award_experience(
    p_player_id UUID,
    p_amount BIGINT
) RETURNS JSONB AS $$
DECLARE
    v_player players%ROWTYPE;
    v_new_exp BIGINT;
    v_new_level INTEGER;
    v_leveled_up BOOLEAN := FALSE;
BEGIN
    SELECT * INTO v_player FROM players WHERE id = p_player_id;
    v_new_exp := v_player.experience + p_amount;
    v_new_level := v_player.level;
    
    -- Level up every 100 * current_level XP
    WHILE v_new_exp >= (v_new_level * 100) LOOP
        v_new_exp := v_new_exp - (v_new_level * 100);
        v_new_level := v_new_level + 1;
        v_leveled_up := TRUE;
    END LOOP;
    
    UPDATE players SET
        experience = v_new_exp,
        level = v_new_level,
        max_health = 100 + (v_new_level * 10),
        max_mana = 50 + (v_new_level * 5),
        updated_at = NOW()
    WHERE id = p_player_id;
    
    RETURN jsonb_build_object(
        'level', v_new_level,
        'experience', v_new_exp,
        'leveled_up', v_leveled_up
    );
END;
$$ LANGUAGE plpgsql;
