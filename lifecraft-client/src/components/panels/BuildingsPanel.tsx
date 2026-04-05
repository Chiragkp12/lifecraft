import { useGameStore } from "../../store";
import { buildings as buildingsApi } from "../../api";
import { X, Hammer, ArrowUp } from "lucide-react";

export function BuildingsPanel() {
  const playerId = useGameStore((s) => s.playerId);
  const buildingTypes = useGameStore((s) => s.buildingTypes);
  const playerBuildings = useGameStore((s) => s.playerBuildings);
  const buildMode = useGameStore((s) => s.buildMode);
  const selectedBuildingType = useGameStore((s) => s.selectedBuildingType);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const setBuildMode = useGameStore((s) => s.setBuildMode);
  const setSelectedBuildingType = useGameStore((s) => s.setSelectedBuildingType);
  const setPlayerBuildings = useGameStore((s) => s.setPlayerBuildings);
  const addNotification = useGameStore((s) => s.addNotification);

  const handleSelectForBuild = (typeId: string) => {
    setSelectedBuildingType(typeId);
    setBuildMode(true);
    addNotification("Click in the world to place building", "info");
  };

  const handleUpgrade = async (buildingId: string) => {
    if (!playerId) return;
    try {
      await buildingsApi.upgrade(playerId, buildingId);
      addNotification("Building upgraded!", "success");
      const updated = await buildingsApi.getPlayerBuildings(playerId);
      setPlayerBuildings(updated);
    } catch (err) {
      addNotification(err instanceof Error ? err.message : "Failed", "error");
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-slate-900/95 backdrop-blur-md border-l border-slate-700/50 z-30 flex flex-col pointer-events-auto animate-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
        <h2 className="text-lg font-bold text-white">Buildings</h2>
        <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white transition">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {/* Build new */}
        <h3 className="text-sm font-semibold text-purple-300 mb-2">Build New</h3>
        <div className="grid grid-cols-2 gap-2 mb-6">
          {buildingTypes.map((bt) => (
            <button
              key={bt.id}
              onClick={() => handleSelectForBuild(bt.id)}
              className={`p-3 rounded-lg border text-left transition ${
                selectedBuildingType === bt.id
                  ? "border-purple-500 bg-purple-900/30"
                  : "border-slate-700/50 bg-slate-800/50 hover:bg-slate-700/50"
              }`}
            >
              <div className="text-sm text-white font-medium truncate">{bt.name}</div>
              <div className="text-xs text-slate-400 capitalize">{bt.building_type}</div>
              <div className="text-xs text-amber-300 mt-1">
                {bt.cost_gold > 0 && `${bt.cost_gold}g `}
                {bt.cost_wood > 0 && `${bt.cost_wood}w `}
                {bt.cost_stone > 0 && `${bt.cost_stone}s`}
              </div>
            </button>
          ))}
        </div>

        {/* Existing buildings */}
        <h3 className="text-sm font-semibold text-purple-300 mb-2">Your Buildings ({playerBuildings.length})</h3>
        {playerBuildings.length === 0 ? (
          <div className="text-slate-400 text-sm text-center py-4">No buildings yet</div>
        ) : (
          <div className="space-y-2">
            {playerBuildings.map((b) => (
              <div key={b.id} className="bg-slate-800/60 rounded-lg p-3 border border-slate-700/50">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-sm text-white font-medium">{b.name}</span>
                    <span className="text-xs text-slate-400 ml-2">Lv.{b.level}</span>
                  </div>
                  <button
                    onClick={() => handleUpgrade(b.id)}
                    className="flex items-center gap-1 px-2 py-1 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 rounded text-xs transition"
                  >
                    <ArrowUp size={12} /> Upgrade
                  </button>
                </div>
                <div className="text-xs text-slate-400 capitalize mt-1">{b.building_type}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {buildMode && (
        <div className="p-4 border-t border-slate-700/50 bg-purple-900/20">
          <div className="flex items-center gap-2 text-sm text-purple-300">
            <Hammer size={16} />
            <span>Build mode active - click to place</span>
          </div>
          <button
            onClick={() => { setBuildMode(false); setSelectedBuildingType(null); }}
            className="mt-2 w-full py-1.5 bg-slate-700 hover:bg-slate-600 text-white text-xs rounded transition"
          >
            Cancel Build
          </button>
        </div>
      )}
    </div>
  );
}
