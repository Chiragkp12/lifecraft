import { useState, useRef, useEffect } from "react";
import { useGameStore } from "../../store";
import { gameSocket } from "../../api";
import { X, Send } from "lucide-react";

export function ChatPanel() {
  const [message, setMessage] = useState("");
  const chatMessages = useGameStore((s) => s.chatMessages);
  const chatChannel = useGameStore((s) => s.chatChannel);
  const setChatChannel = useGameStore((s) => s.setChatChannel);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const playerId = useGameStore((s) => s.playerId);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const handleSend = () => {
    if (!message.trim() || !playerId) return;
    gameSocket.send("chat", { content: message.trim(), channel: chatChannel });
    setMessage("");
  };

  const filteredMessages = chatMessages.filter(
    (m) => m.channel === chatChannel || chatChannel === "all"
  );

  return (
    <div className="fixed bottom-20 left-4 w-96 h-80 bg-slate-900/95 backdrop-blur-md border border-slate-700/50 rounded-xl z-30 flex flex-col pointer-events-auto animate-in slide-in-from-bottom duration-200">
      <div className="flex items-center justify-between p-3 border-b border-slate-700/50">
        <h2 className="text-sm font-bold text-white">Chat</h2>
        <div className="flex items-center gap-2">
          {["global", "local", "guild"].map((ch) => (
            <button
              key={ch}
              onClick={() => setChatChannel(ch)}
              className={`px-2 py-0.5 rounded text-xs transition ${
                chatChannel === ch ? "bg-purple-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {ch}
            </button>
          ))}
          <button onClick={() => setActivePanel("none")} className="text-slate-400 hover:text-white ml-2">
            <X size={16} />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-1">
        {filteredMessages.length === 0 ? (
          <div className="text-slate-500 text-sm text-center py-4">No messages yet</div>
        ) : (
          filteredMessages.map((m) => (
            <div key={m.id} className="text-sm">
              <span className="text-purple-400 font-medium">{m.sender_name}: </span>
              <span className="text-slate-300">{m.content}</span>
            </div>
          ))
        )}
      </div>

      <div className="p-3 border-t border-slate-700/50 flex gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Type a message..."
          className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <button
          onClick={handleSend}
          className="px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
