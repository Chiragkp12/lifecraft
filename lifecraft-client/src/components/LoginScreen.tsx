import { useState } from "react";
import { auth } from "../api";
import { useGameStore } from "../store";

export function LoginScreen() {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const setAuth = useGameStore((s) => s.setAuth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister) {
        const res = await auth.register(username, email, password);
        setAuth(res.player_id, res.username);
      } else {
        const res = await auth.login(email, password);
        setAuth(res.player_id, res.username);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900">
      {/* Animated background particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {Array.from({ length: 30 }).map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-purple-400 rounded-full opacity-30 animate-pulse"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 3}s`,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 w-full max-w-md px-4">
        {/* Title */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 bg-clip-text text-transparent tracking-wider">
            LIFECRAFT
          </h1>
          <p className="text-purple-300 mt-2 text-sm tracking-widest uppercase">
            The Living World Engine
          </p>
        </div>

        {/* Form */}
        <div className="bg-slate-800/80 backdrop-blur-xl rounded-2xl p-8 border border-purple-500/20 shadow-2xl shadow-purple-900/30">
          <h2 className="text-xl font-semibold text-white mb-6 text-center">
            {isRegister ? "Create Account" : "Sign In"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-sm text-purple-300 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-700/60 border border-purple-500/30 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition"
                  placeholder="Choose a username"
                  required
                  minLength={3}
                />
              </div>
            )}

            <div>
              <label className="block text-sm text-purple-300 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-700/60 border border-purple-500/30 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition"
                placeholder="your@email.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-purple-300 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-700/60 border border-purple-500/30 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition"
                placeholder="••••••••"
                required
                minLength={6}
              />
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-red-300 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold rounded-lg transition-all duration-200 disabled:opacity-50 shadow-lg shadow-purple-900/40"
            >
              {loading ? "Loading..." : isRegister ? "Create Account & Play" : "Enter World"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => { setIsRegister(!isRegister); setError(""); }}
              className="text-purple-400 hover:text-purple-300 text-sm transition"
            >
              {isRegister ? "Already have an account? Sign in" : "New player? Create account"}
            </button>
          </div>

          {/* Quick play */}
          <div className="mt-4 pt-4 border-t border-purple-500/20">
            <button
              onClick={async () => {
                setLoading(true);
                try {
                  const name = `Player_${Math.random().toString(36).slice(2, 7)}`;
                  const res = await auth.register(name, `${name}@lifecraft.game`, "password123");
                  setAuth(res.player_id, res.username);
                } catch {
                  setError("Quick play failed. Try again.");
                }
                setLoading(false);
              }}
              className="w-full py-2.5 bg-amber-600/20 border border-amber-500/30 hover:bg-amber-600/30 text-amber-300 rounded-lg text-sm transition"
            >
              Quick Play (Guest Account)
            </button>
          </div>
        </div>

        {/* Features */}
        <div className="mt-6 grid grid-cols-4 gap-2 text-center">
          {[
            { icon: "⚔️", label: "Battle Royale" },
            { icon: "🏰", label: "City Builder" },
            { icon: "📜", label: "RPG Quests" },
            { icon: "🌍", label: "Living World" },
          ].map((f) => (
            <div key={f.label} className="bg-slate-800/40 rounded-lg p-2 border border-purple-500/10">
              <div className="text-xl">{f.icon}</div>
              <div className="text-xs text-purple-300 mt-1">{f.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
