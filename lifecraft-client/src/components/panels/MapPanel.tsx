import { useRef, useEffect } from "react";
import { useGameStore } from "../../store";
import { X } from "lucide-react";

export function MapPanel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const player = useGameStore((s) => s.player);
  const npcs = useGameStore((s) => s.npcs);
  const otherPlayers = useGameStore((s) => s.otherPlayers);
  const playerBuildings = useGameStore((s) => s.playerBuildings);
  const setActivePanel = useGameStore((s) => s.setActivePanel);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !player) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 300;
    const worldSize = 500;
    const scale = size / (worldSize * 2);

    // Background
    ctx.fillStyle = "#1a2332";
    ctx.fillRect(0, 0, size, size);

    // Grid
    ctx.strokeStyle = "#2a3a4a";
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 10; i++) {
      const p = (i / 10) * size;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }

    // Buildings
    ctx.fillStyle = "#DAA520";
    playerBuildings.forEach((b) => {
      const x = (b.position_x + worldSize) * scale;
      const y = (b.position_z + worldSize) * scale;
      ctx.fillRect(x - 3, y - 3, 6, 6);
    });

    // NPCs
    npcs.forEach((npc) => {
      const x = (npc.x + worldSize) * scale;
      const y = (npc.z + worldSize) * scale;
      ctx.fillStyle = npc.npc_type === "enemy" ? "#ff4444" : "#44ff44";
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Other players
    ctx.fillStyle = "#4488ff";
    Object.values(otherPlayers).forEach((p) => {
      const x = (p.x + worldSize) * scale;
      const y = (p.z + worldSize) * scale;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Player
    const px = (player.position_x + worldSize) * scale;
    const py = (player.position_z + worldSize) * scale;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8b5cf6";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Legend
    ctx.font = "10px sans-serif";
    ctx.fillStyle = "#ffffff"; ctx.fillText("You", 8, size - 48);
    ctx.fillStyle = "#4488ff"; ctx.fillText("Players", 8, size - 36);
    ctx.fillStyle = "#44ff44"; ctx.fillText("Friendly NPCs", 8, size - 24);
    ctx.fillStyle = "#ff4444"; ctx.fillText("Enemies", 8, size - 12);
  }, [player, npcs, otherPlayers, playerBuildings]);

  return (
    <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-900/95 backdrop-blur-md border border-slate-700/50 rounded-xl z-30 pointer-events-auto animate-in zoom-in duration-200">
      <div className="flex items-center justify-between p-3 border-b border-slate-700/50">
        <h2 className="text-sm font-bold text-white">World Map</h2>
        <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white">
          <X size={16} />
        </button>
      </div>
      <div className="p-3">
        <canvas ref={canvasRef} width={300} height={300} className="rounded-lg" />
        {player && (
          <div className="text-xs text-slate-400 mt-2 text-center">
            Position: ({Math.round(player.position_x)}, {Math.round(player.position_z)})
          </div>
        )}
      </div>
    </div>
  );
}
