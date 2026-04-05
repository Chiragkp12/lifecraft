# LifeCraft: The Living World Engine

A multi-genre fusion game combining **Battle Royale**, **RPG Quest System**, **City Builder**, and **Social Virtual World** modes into a single seamless experience. Built with Three.js (WebGL) for the frontend and FastAPI for the backend.

## Features

### Game Modes
- **Battle Royale**: 50-100 player sessions with shrinking safe zones, weapons, and real-time combat
- **RPG**: AI-generated quests, character leveling, skills, inventory, and intelligent NPCs
- **City Builder**: Resource gathering, structure building, upgrades, and economy simulation
- **Social World**: Player avatars, text chat, guilds, marketplace, and leaderboards

### AI Systems
- NPC behavior trees with patrol, chase, and attack states
- Dynamic quest generation based on player level and world state
- Adaptive difficulty that scales based on player performance
- NPC personality templates (wise, gruff, adventurous, shrewd, stern)

### World Systems
- Dynamic weather (clear, cloudy, rain, storm, fog, snow) with smooth transitions
- Day-night cycle with realistic sky color changes
- Persistent world state with real-time updates
- Event system for random and triggered world events

### Multiplayer
- Real-time WebSocket networking
- Position sync, chat, and game state broadcasting
- Matchmaking for Battle Royale sessions
- 20 TPS server tick rate

### Economy
- In-game currency (gold + premium)
- Player trading via marketplace
- Resource production from buildings
- Item drops from combat

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite |
| 3D Engine | Three.js (WebGL) |
| State Management | Zustand |
| UI Styling | Tailwind CSS |
| Icons | Lucide React |
| Backend | FastAPI (Python) |
| Real-time | WebSocket |
| Database Schema | Supabase (PostgreSQL) |

## Project Structure

```
lifecraft/
├── lifecraft-client/          # Frontend (React + Three.js)
│   ├── src/
│   │   ├── engine/            # Three.js game engine
│   │   │   └── GameEngine.ts  # Core 3D engine (terrain, player, camera, weather)
│   │   ├── components/
│   │   │   ├── GameWorld.tsx   # Main game orchestrator
│   │   │   ├── GameHUD.tsx     # Heads-up display
│   │   │   ├── LoginScreen.tsx # Authentication UI
│   │   │   └── panels/        # UI panels (inventory, quests, map, etc.)
│   │   ├── api.ts             # API client + WebSocket
│   │   ├── store.ts           # Zustand state management
│   │   └── App.tsx            # Root component
│   └── .env                   # Environment config
├── lifecraft-server/          # Backend (FastAPI)
│   ├── app/
│   │   ├── main.py            # API routes + WebSocket + game loop
│   │   ├── models.py          # Pydantic models
│   │   ├── game_state.py      # World state + battle royale
│   │   ├── ai_system.py       # NPC AI + quest generation
│   │   └── config.py          # Settings
│   └── tests/
│       └── test_api.py        # 31 API tests
└── supabase/
    └── schema.sql             # Full database schema with RLS policies
```

## Setup Instructions

### Prerequisites
- Python 3.11+
- Node.js 18+
- Poetry (Python package manager)

### Backend Setup

```bash
cd lifecraft-server

# Install dependencies
poetry install

# Run the development server
poetry run fastapi dev app/main.py
```

The backend will start at `http://localhost:8000`.

### Frontend Setup

```bash
cd lifecraft-client

# Install dependencies
npm install

# Run the development server
npm run dev
```

The frontend will start at `http://localhost:5173`.

### Running Tests

```bash
cd lifecraft-server
poetry run pytest tests/ -v
```

## Game Controls

| Key | Action |
|-----|--------|
| W/A/S/D | Move player |
| Mouse | Look around |
| I | Inventory |
| J | Quests |
| B | Buildings |
| M | Map |
| T | Chat |
| L | Leaderboard |
| P | Marketplace |
| Escape | Settings / Close panel |
| Left Click | Interact / Attack NPC |

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new player
- `POST /api/auth/login` - Login

### Player
- `GET /api/player/{id}` - Get player profile
- `PUT /api/player/{id}/position` - Update position
- `PUT /api/player/{id}/mode` - Switch game mode

### Inventory & Resources
- `GET /api/player/{id}/inventory` - Get inventory
- `GET /api/items` - Get all item definitions
- `GET /api/player/{id}/resources` - Get resources
- `POST /api/player/{id}/gather` - Gather resources

### Quests
- `GET /api/quests` - Available quests
- `POST /api/player/{id}/quests/{qid}/accept` - Accept quest
- `POST /api/quests/generate` - Generate dynamic quest

### Buildings
- `GET /api/buildings/types` - Building types
- `POST /api/player/{id}/buildings` - Place building
- `POST /api/player/{id}/buildings/{bid}/upgrade` - Upgrade

### Combat
- `POST /api/combat/attack` - Attack NPC

### Battle Royale
- `POST /api/battle/create` - Create session
- `POST /api/battle/{sid}/join/{pid}` - Join session

### Social
- `GET /api/chat/{channel}` - Get chat history
- `POST /api/chat` - Send message
- `GET /api/marketplace` - Browse marketplace
- `GET /api/leaderboard/{category}` - View leaderboard

### World
- `GET /api/world` - World state
- `GET /api/world/weather` - Weather info
- `GET /api/npcs` - NPC list

### WebSocket
- `WS /ws/{player_id}` - Real-time multiplayer connection

## Deployment

### Backend (Fly.io)

The backend can be deployed to Fly.io with a persistent volume for data storage:

```bash
cd lifecraft-server
# Deploy with persistent SQLite storage
fly deploy --volume
```

### Frontend

Build and deploy the frontend:

```bash
cd lifecraft-client
# Update .env with deployed backend URL
echo "VITE_API_URL=https://your-backend.fly.dev" > .env

# Build
npm run build

# Deploy the dist/ folder to your hosting provider
```

## Supabase Schema

The `supabase/schema.sql` file contains the complete database schema including:
- Player profiles with stats, inventory, and progression
- Quest system with objectives and rewards
- Building system with types and production
- Battle Royale session management
- Guild system with roles and permissions
- Marketplace with listings
- Chat system with channels
- World events and weather
- Row Level Security (RLS) policies

## Architecture

```
Browser (Three.js + React)
    │
    ├── REST API ──── FastAPI Server
    │                     │
    └── WebSocket ────────┤
                          │
                    Game Loop (20 TPS)
                          │
                    ├── World State
                    ├── NPC AI (Behavior Trees)
                    ├── Quest Generator
                    ├── Adaptive Difficulty
                    └── Battle Royale Manager
```

## License

MIT
