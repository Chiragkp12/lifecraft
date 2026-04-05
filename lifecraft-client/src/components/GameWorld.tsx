import { useEffect, useRef, useCallback } from "react";
import { GameEngine } from "../engine/GameEngine";
import { useGameStore } from "../store";
import {
  player as playerApi,
  inventory as inventoryApi,
  resources as resourcesApi,
  quests as questsApi,
  buildings as buildingsApi,
  npcs as npcsApi,
  combat as combatApi,
  world as worldApi,
  gameSocket,
  type NPCData,
  type ChatMsg,
} from "../api";

export function GameWorld() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const positionTimerRef = useRef<ReturnType<typeof setInterval>>();
  const dataTimerRef = useRef<ReturnType<typeof setInterval>>();

  const playerId = useGameStore((s) => s.playerId);
  const setPlayer = useGameStore((s) => s.setPlayer);
  const setInventory = useGameStore((s) => s.setInventory);
  const setResources = useGameStore((s) => s.setResources);
  const setAvailableQuests = useGameStore((s) => s.setAvailableQuests);
  const setActiveQuests = useGameStore((s) => s.setActiveQuests);
  const setBuildingTypes = useGameStore((s) => s.setBuildingTypes);
  const setPlayerBuildings = useGameStore((s) => s.setPlayerBuildings);
  const setWorldData = useGameStore((s) => s.setWorldData);
  const setNPCs = useGameStore((s) => s.setNPCs);
  const setOtherPlayers = useGameStore((s) => s.setOtherPlayers);
  const addChatMessage = useGameStore((s) => s.addChatMessage);
  const addNotification = useGameStore((s) => s.addNotification);
  const addCombatLog = useGameStore((s) => s.addCombatLog);
  const setWSConnected = useGameStore((s) => s.setWSConnected);
  const setNPCDialogue = useGameStore((s) => s.setNPCDialogue);
  const buildMode = useGameStore((s) => s.buildMode);
  const setBuildMode = useGameStore((s) => s.setBuildMode);
  const setSelectedBuildingType = useGameStore((s) => s.setSelectedBuildingType);
  const gameMode = useGameStore((s) => s.gameMode);

  // Load initial data
  const loadGameData = useCallback(async () => {
    if (!playerId) return;
    try {
      const [playerData, inv, res, buildTypes, playerBldgs, worldData] = await Promise.all([
        playerApi.get(playerId),
        inventoryApi.get(playerId),
        resourcesApi.get(playerId),
        buildingsApi.getTypes(),
        buildingsApi.getPlayerBuildings(playerId),
        worldApi.getState(),
      ]);
      setPlayer(playerData);
      setInventory(inv);
      setResources(res);
      setBuildingTypes(buildTypes);
      setPlayerBuildings(playerBldgs);
      setWorldData(worldData);

      // Quests
      const [available, active] = await Promise.all([
        questsApi.getAvailable(playerData.level),
        questsApi.getPlayerQuests(playerId),
      ]);
      setAvailableQuests(available);
      setActiveQuests(active);
    } catch (err) {
      console.error("Failed to load game data:", err);
    }
  }, [playerId, setPlayer, setInventory, setResources, setBuildingTypes, setPlayerBuildings, setWorldData, setAvailableQuests, setActiveQuests]);

  // Initialize engine
  useEffect(() => {
    if (!containerRef.current || !playerId) return;

    const engine = new GameEngine();
    engineRef.current = engine;

    engine.init(containerRef.current, () => {
      // Per-frame update — nothing heavy here
    });

    // Load data
    loadGameData();

    // Connect WebSocket
    gameSocket.connect(playerId);

    // WS handlers
    const onConnected = () => {
      setWSConnected(true);
      addNotification("Connected to server", "success");
    };
    const onDisconnected = () => {
      setWSConnected(false);
    };

    const onWorldUpdate = (data: unknown) => {
      const d = data as { time_of_day: number; weather: string; weather_intensity: number; online_players: number; active_battles: number; active_events: unknown[]; npcs?: NPCData[] };
      setWorldData(d);
      engine.setTimeOfDay(d.time_of_day);
      engine.setWeather(d.weather, d.weather_intensity);

      if (d.npcs) {
        setNPCs(d.npcs);
        // Update NPC positions in engine
        d.npcs.forEach((npc) => {
          const existing = engine.getEntity(`npc_${npc.npc_id}`);
          if (existing) {
            existing.mesh.position.set(npc.x, engine.getTerrainHeight(npc.x, npc.z), npc.z);
            // Update health bar
            const bar = existing.mesh.getObjectByName("healthBar");
            if (bar) {
              const pct = npc.health / npc.max_health;
              bar.scale.x = Math.max(pct, 0.01);
            }
          } else {
            const mesh = engine.createNPCMesh(npc.npc_type === "enemy" ? "enemy" : "quest_giver");
            mesh.position.set(npc.x, engine.getTerrainHeight(npc.x, npc.z), npc.z);
            engine.addEntity(`npc_${npc.npc_id}`, mesh);
          }
        });
      }
    };

    const onPlayersUpdate = (data: unknown) => {
      const players = data as Record<string, { x: number; y: number; z: number; rotation_y: number; health: number; username: string; mode: string; is_alive: boolean }>;
      // Filter out self
      const others: typeof players = {};
      Object.entries(players).forEach(([pid, p]) => {
        if (pid !== playerId) {
          others[pid] = p;
          // Update or create mesh
          const existing = engine.getEntity(`player_${pid}`);
          if (existing) {
            existing.mesh.position.set(p.x, engine.getTerrainHeight(p.x, p.z), p.z);
            existing.mesh.rotation.y = p.rotation_y;
          } else {
            const mesh = engine.createOtherPlayerMesh(p.username);
            mesh.position.set(p.x, engine.getTerrainHeight(p.x, p.z), p.z);
            engine.addEntity(`player_${pid}`, mesh);
          }
        }
      });
      setOtherPlayers(others);
    };

    const onChatMessage = (data: unknown) => {
      addChatMessage(data as ChatMsg);
    };

    const onPlayerJoined = (data: unknown) => {
      const d = data as { player_id: string; username: string };
      addNotification(`${d.username} joined the world`, "info");
    };

    const onPlayerLeft = (data: unknown) => {
      const d = data as { player_id: string; username: string };
      addNotification(`${d.username} left the world`, "info");
      engine.removeEntity(`player_${d.player_id}`);
    };

    const onDamageReceived = (data: unknown) => {
      const d = data as { from: string; damage: number; health: number };
      addCombatLog(`Took ${d.damage} damage from ${d.from}`);
      addNotification(`-${d.damage} HP`, "warning");
    };

    gameSocket.on("ws_connected", onConnected);
    gameSocket.on("ws_disconnected", onDisconnected);
    gameSocket.on("world_update", onWorldUpdate);
    gameSocket.on("players_update", onPlayersUpdate);
    gameSocket.on("chat_message", onChatMessage);
    gameSocket.on("player_joined", onPlayerJoined);
    gameSocket.on("player_left", onPlayerLeft);
    gameSocket.on("damage_received", onDamageReceived);

    // Send position updates to server
    positionTimerRef.current = setInterval(() => {
      if (engine.playerMesh) {
        gameSocket.send("position", {
          x: engine.playerPosition.x,
          y: engine.playerPosition.y,
          z: engine.playerPosition.z,
          rotation_y: engine.playerRotation,
        });
      }
    }, 100);

    // Periodic data refresh
    dataTimerRef.current = setInterval(() => {
      if (playerId) {
        playerApi.get(playerId).then(setPlayer).catch(() => {});
        resourcesApi.get(playerId).then(setResources).catch(() => {});
      }
    }, 5000);

    return () => {
      engine.destroy();
      gameSocket.off("ws_connected", onConnected);
      gameSocket.off("ws_disconnected", onDisconnected);
      gameSocket.off("world_update", onWorldUpdate);
      gameSocket.off("players_update", onPlayersUpdate);
      gameSocket.off("chat_message", onChatMessage);
      gameSocket.off("player_joined", onPlayerJoined);
      gameSocket.off("player_left", onPlayerLeft);
      gameSocket.off("damage_received", onDamageReceived);
      gameSocket.disconnect();
      if (positionTimerRef.current) clearInterval(positionTimerRef.current);
      if (dataTimerRef.current) clearInterval(dataTimerRef.current);
    };
  }, [playerId]);

  // Handle keyboard shortcuts for panels
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const store = useGameStore.getState();
      const toggle = (panel: typeof store.activePanel) => {
        store.setActivePanel(store.activePanel === panel ? "none" : panel);
      };

      switch (e.key.toLowerCase()) {
        case "i": toggle("inventory"); break;
        case "j": toggle("quests"); break;
        case "b": toggle("buildings"); break;
        case "m": toggle("map"); break;
        case "t": toggle("chat"); break;
        case "l": toggle("leaderboard"); break;
        case "p": toggle("marketplace"); break;
        case "escape": store.setActivePanel("none"); break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Handle click for NPC interaction and building placement
  useEffect(() => {
    const handleClick = async (e: MouseEvent) => {
      const engine = engineRef.current;
      if (!engine || !playerId || !containerRef.current) return;

      // Check if click is on the canvas
      if (e.target !== engine.renderer.domElement) return;

      const rect = containerRef.current.getBoundingClientRect();
      const mouse = {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
      };

      // Raycaster
      const THREE = await import("three");
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(mouse.x, mouse.y), engine.camera);

      // Check NPC clicks
      const npcMeshes: import("three").Object3D[] = [];
      engine.entities.forEach((entity, key) => {
        if (key.startsWith("npc_")) npcMeshes.push(entity.mesh);
      });

      const npcIntersects = raycaster.intersectObjects(npcMeshes, true);
      if (npcIntersects.length > 0) {
        // Find which NPC was clicked
        let clickedMesh = npcIntersects[0].object;
        while (clickedMesh.parent && !engine.entities.has(`npc_${clickedMesh.userData.npcId}`)) {
          clickedMesh = clickedMesh.parent;
        }

        // Find entity by mesh
        let clickedNpcId = "";
        engine.entities.forEach((entity, key) => {
          if (key.startsWith("npc_") && (entity.mesh === clickedMesh || entity.mesh === clickedMesh.parent)) {
            clickedNpcId = key.replace("npc_", "");
          }
        });

        if (clickedNpcId) {
          const store = useGameStore.getState();
          const npc = store.npcs.find((n) => n.npc_id === clickedNpcId);
          if (npc) {
            if (npc.npc_type === "enemy") {
              // Attack
              try {
                const result = await combatApi.attack(playerId, clickedNpcId);
                addCombatLog(`Hit ${clickedNpcId} for ${result.damage_dealt} damage`);
                if (result.defeated) {
                  addNotification(`Defeated! +${result.rewards?.experience || 0}xp +${result.rewards?.gold || 0}g`, "success");
                  engine.removeEntity(`npc_${clickedNpcId}`);
                }
                if (result.damage_received) {
                  addCombatLog(`Took ${result.damage_received} damage`);
                }
                // Refresh player data
                playerApi.get(playerId).then(setPlayer).catch(() => {});
              } catch (err) {
                addNotification(err instanceof Error ? err.message : "Attack failed", "error");
              }
            } else {
              // Talk
              try {
                const dialogue = await npcsApi.talk(clickedNpcId, playerId);
                setNPCDialogue({ npcId: dialogue.npc_id, dialogue: dialogue.dialogue, npcType: dialogue.npc_type });
              } catch (err) {
                addNotification(err instanceof Error ? err.message : "Cannot talk to NPC", "error");
              }
            }
          }
        }
        return;
      }

      // Building placement
      const store = useGameStore.getState();
      if (store.buildMode && store.selectedBuildingType && engine.terrain) {
        const terrainIntersects = raycaster.intersectObject(engine.terrain);
        if (terrainIntersects.length > 0) {
          const point = terrainIntersects[0].point;
          try {
            const building = await buildingsApi.place(
              playerId,
              store.selectedBuildingType,
              point.x,
              point.z,
              0
            );
            addNotification(`Built ${building.name}!`, "success");

            // Add to scene
            const buildingType = store.buildingTypes.find((t) => t.id === store.selectedBuildingType);
            if (buildingType) {
              const mesh = engine.createBuildingMesh(
                buildingType.building_type,
                buildingType.size_x,
                buildingType.size_z
              );
              mesh.position.set(point.x, engine.getTerrainHeight(point.x, point.z), point.z);
              engine.addEntity(`building_${building.id}`, mesh);
            }

            // Refresh
            const [updatedBuildings, updatedResources] = await Promise.all([
              buildingsApi.getPlayerBuildings(playerId),
              resourcesApi.get(playerId),
            ]);
            useGameStore.getState().setPlayerBuildings(updatedBuildings);
            useGameStore.getState().setResources(updatedResources);
            playerApi.get(playerId).then(setPlayer).catch(() => {});

            setBuildMode(false);
            setSelectedBuildingType(null);
          } catch (err) {
            addNotification(err instanceof Error ? err.message : "Failed to build", "error");
          }
        }
      }
    };

    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, [playerId, addCombatLog, addNotification, setNPCDialogue, setBuildMode, setSelectedBuildingType, setPlayer]);

  // Switch game mode on server
  useEffect(() => {
    if (playerId) {
      playerApi.switchMode(playerId, gameMode).catch(() => {});
    }
  }, [gameMode, playerId]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-0"
      style={{ cursor: buildMode ? "crosshair" : "default" }}
    />
  );
}
