import { useGameStore } from "../../store";
import { inventory as inventoryApi } from "../../api";
import { X } from "lucide-react";

const rarityColors: Record<string, string> = {
  common: "border-slate-500 bg-slate-800",
  uncommon: "border-green-500 bg-green-900/30",
  rare: "border-blue-500 bg-blue-900/30",
  epic: "border-purple-500 bg-purple-900/30",
  legendary: "border-amber-500 bg-amber-900/30",
};

export function InventoryPanel() {
  const items = useGameStore((s) => s.inventory);
  const playerId = useGameStore((s) => s.playerId);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const setInventory = useGameStore((s) => s.setInventory);
  const addNotification = useGameStore((s) => s.addNotification);

  const handleUse = async (itemEntryId: string, itemName: string) => {
    if (!playerId) return;
    try {
      await inventoryApi.useItem(playerId, itemEntryId);
      addNotification(`Used ${itemName}`, "success");
      const updated = await inventoryApi.get(playerId);
      setInventory(updated);
    } catch (err) {
      addNotification(err instanceof Error ? err.message : "Failed to use item", "error");
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-slate-900/95 backdrop-blur-md border-l border-slate-700/50 z-30 flex flex-col pointer-events-auto animate-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
        <h2 className="text-lg font-bold text-white">Inventory</h2>
        <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white transition">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {items.length === 0 ? (
          <div className="text-slate-400 text-center py-8">Your inventory is empty</div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => (
              <div
                key={item.id}
                className={`rounded-lg border p-3 ${rarityColors[item.rarity] || rarityColors.common} cursor-pointer hover:brightness-110 transition`}
                onClick={() => handleUse(item.id, item.name)}
              >
                <div className="text-sm font-medium text-white truncate">{item.name}</div>
                <div className="text-xs text-slate-400 capitalize">{item.item_type}</div>
                <div className="flex justify-between mt-1 text-xs">
                  <span className={`capitalize ${
                    item.rarity === "legendary" ? "text-amber-400" :
                    item.rarity === "epic" ? "text-purple-400" :
                    item.rarity === "rare" ? "text-blue-400" :
                    item.rarity === "uncommon" ? "text-green-400" : "text-slate-400"
                  }`}>
                    {item.rarity}
                  </span>
                  <span className="text-slate-300">x{item.quantity}</span>
                </div>
                {item.base_damage > 0 && (
                  <div className="text-xs text-red-400 mt-1">DMG: {item.base_damage}</div>
                )}
                {item.base_defense > 0 && (
                  <div className="text-xs text-blue-400 mt-1">DEF: {item.base_defense}</div>
                )}
                {item.is_equipped && (
                  <div className="text-xs text-green-400 mt-1 font-medium">EQUIPPED</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
