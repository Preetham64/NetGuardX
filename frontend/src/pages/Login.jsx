import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, Shield } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || "Invalid credentials");
        return;
      }

      // ✅ Store auth data
      localStorage.setItem("auth", "true");
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      // ✅ Go to dashboard
      navigate("/");
    } catch (err) {
      setError("Backend not running. Start backend server and try again.");
    }
  };

  return (
    <div className="h-screen flex bg-gradient-to-br from-[#071028] via-[#0a1b3d] to-black text-white">

      {/* LEFT SIDE */}
      <div className="w-1/2 flex flex-col justify-center px-24">

        {/* LOGO SECTION */}
        <div className="mb-10">

          <div className="relative mb-6">

            {/* Glow Effect */}
            <div className="absolute -inset-3 bg-blue-600/20 blur-2xl rounded-3xl opacity-70 animate-pulse"></div>

            {/* Glass Container */}
            <div className="relative w-24 h-24 flex items-center justify-center rounded-3xl
                            bg-gradient-to-br from-slate-800/90 to-slate-900/90
                            backdrop-blur-xl
                            border border-blue-500/30
                            shadow-2xl shadow-blue-900/40">

              {/* Shield */}
              <Shield
                size={48}
                className="text-blue-400"
                strokeWidth={2.5}
              />

              {/* Lock inside Shield */}
              <Lock
                size={20}
                className="absolute text-blue-200"
                strokeWidth={2.5}
              />

            </div>

          </div>

          <h1 className="text-5xl font-bold tracking-tight">
            NetGuardX
          </h1>

          <p className="text-gray-400 mt-3 text-lg">
            Real-Time Network Security Operations Center
          </p>

        </div>

        {/* LOGIN FORM */}
        <form onSubmit={handleLogin} className="space-y-6 w-[420px]">

          {/* Email */}
          <div>
            <label className="text-sm text-gray-300">
              Email Address
            </label>

            <div className="flex items-center mt-2 bg-slate-800 border border-slate-700 rounded-lg px-3 focus-within:border-blue-500 transition">
              <Mail size={18} className="text-gray-400" />
              <input
                type="text"
                className="w-full bg-transparent p-3 focus:outline-none text-white"
                placeholder="admin@netguardx.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="text-sm text-gray-300">
              Password
            </label>

            <div className="flex items-center mt-2 bg-slate-800 border border-slate-700 rounded-lg px-3 focus-within:border-blue-500 transition">
              <Lock size={18} className="text-gray-400" />
              <input
                type="password"
                className="w-full bg-transparent p-3 focus:outline-none text-white"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p className="text-red-500 text-sm">{error}</p>
          )}

          {/* Button */}
          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 transition duration-200 p-3 rounded-lg font-semibold shadow-lg shadow-blue-900/40"
          >
            Access SOC Dashboard
          </button>

        </form>

        {/* Demo Credentials */}
        <div className="mt-8 bg-slate-800/70 backdrop-blur-lg border border-slate-700 rounded-lg p-4 w-[420px] text-sm text-gray-400">
          <p className="mb-2 font-semibold text-gray-300">
            Demo Credentials:
          </p>
          <p>Email: admin@netguardx.com</p>
          <p>Password: admin123</p>
        </div>

      </div>

      {/* RIGHT SIDE */}
      <div className="w-1/2 flex items-center px-20">

        <div>
          <h2 className="text-4xl font-bold leading-snug">
            Enterprise-Grade Security Monitoring
          </h2>

          <p className="text-gray-400 mt-6 text-lg leading-relaxed max-w-lg">
            Real-time network traffic analysis, behavioral anomaly detection,
            and instant threat alerting for mission-critical environments.
          </p>
        </div>

      </div>

    </div>
  );
}

export default Login;