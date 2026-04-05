import { useGameStore } from "./store";
import { LoginScreen } from "./components/LoginScreen";
import { GameWorld } from "./components/GameWorld";
import { GameHUD } from "./components/GameHUD";
import { InventoryPanel } from "./components/panels/InventoryPanel";
import { QuestsPanel } from "./components/panels/QuestsPanel";
import { BuildingsPanel } from "./components/panels/BuildingsPanel";
import { ChatPanel } from "./components/panels/ChatPanel";
import { MapPanel } from "./components/panels/MapPanel";
import { LeaderboardPanel } from "./components/panels/LeaderboardPanel";
import { MarketplacePanel } from "./components/panels/MarketplacePanel";
import { NPCDialoguePanel } from "./components/panels/NPCDialoguePanel";
import { SettingsPanel } from "./components/panels/SettingsPanel";

function App() {
  const isLoggedIn = useGameStore((s) => s.isLoggedIn);
  const activePanel = useGameStore((s) => s.activePanel);

  if (!isLoggedIn) {
    return <LoginScreen />;
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-black">
      <GameWorld />
      <GameHUD />

      {activePanel === "inventory" && <InventoryPanel />}
      {activePanel === "quests" && <QuestsPanel />}
      {activePanel === "buildings" && <BuildingsPanel />}
      {activePanel === "chat" && <ChatPanel />}
      {activePanel === "map" && <MapPanel />}
      {activePanel === "leaderboard" && <LeaderboardPanel />}
      {activePanel === "marketplace" && <MarketplacePanel />}
      {activePanel === "npc_dialogue" && <NPCDialoguePanel />}
      {activePanel === "settings" && <SettingsPanel />}
    </div>
  );
}

export default App
