import { useState, useEffect } from "react";
import { useGameStore } from "../../store";
import { marketplace as marketApi } from "../../api";
import { X, ShoppingCart } from "lucide-react";

export function MarketplacePanel() {
  const [listings, setListings] = useState<{ id: string; seller_id: string; seller_name: string; item_id: string; item_name: string; quantity: number; price_gold: number }[]>([]);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const playerId = useGameStore((s) => s.playerId);
  const addNotification = useGameStore((s) => s.addNotification);

  useEffect(() => {
    marketApi.get().then((data) => setListings(data as typeof listings)).catch(() => {});
  }, []);

  const handleBuy = async (listingId: string) => {
    if (!playerId) return;
    try {
      await marketApi.buy(listingId, playerId);
      addNotification("Item purchased!", "success");
      const updated = await marketApi.get();
      setListings(updated as typeof listings);
    } catch (err) {
      addNotification(err instanceof Error ? err.message : "Failed", "error");
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-slate-900/95 backdrop-blur-md border-l border-slate-700/50 z-30 flex flex-col pointer-events-auto animate-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><ShoppingCart size={20} className="text-amber-400" /> Marketplace</h2>
        <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {listings.length === 0 ? (
          <div className="text-slate-400 text-center py-8">No listings available</div>
        ) : (
          <div className="space-y-2">
            {listings.map((l) => (
              <div key={l.id} className="bg-slate-800/60 rounded-lg p-3 border border-slate-700/50 flex items-center gap-3">
                <div className="flex-1">
                  <div className="text-sm text-white font-medium">{l.item_name}</div>
                  <div className="text-xs text-slate-400">Seller: {l.seller_name} | Qty: {l.quantity}</div>
                </div>
                <div className="text-right">
                  <div className="text-amber-300 font-medium text-sm">{l.price_gold}g</div>
                  {l.seller_id !== playerId && (
                    <button
                      onClick={() => handleBuy(l.id)}
                      className="mt-1 px-3 py-1 bg-green-600 hover:bg-green-500 text-white text-xs rounded transition"
                    >
                      Buy
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
