import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import socket from "../socket"; // ✅ default import
import { AlertTriangle, TrendingUp, Wifi, Box, Shield, Activity, Lock } from "lucide-react";

function formatTime(dateLike) {
  const d = new Date(dateLike);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function Dashboard() {
  const navigate = useNavigate();

  // ✅ Keep list of last 10 alerts for the Recent Alerts panel (UI stays same)
  const [alerts, setAlerts] = useState([]);

  // ✅ stats that keep increasing forever (from backend metrics totals)
  const [totals, setTotals] = useState({
    totalPackets: 0,
    totalAlerts: 0,
    totalConnections: 0,
    totalDataMB: 0,
  });

  // ✅ get logged-in user (role-based access)
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();

  useEffect(() => {
    const onConnect = () => console.log("✅ Socket connected:", socket.id);
    const onDisconnect = (reason) => console.log("❌ Socket disconnected:", reason);

    const onTraffic = () => {
      // optional debug
    };

    const onAlert = (a) => {
      // ✅ Keep showing only the last 10 in the Recent Alerts list
      setAlerts((prev) => [a, ...prev].slice(0, 10));
    };

    const onMetrics = (m) => {
      setTotals((prev) => ({
        ...prev,
        totalPackets: m?.totalPackets ?? prev.totalPackets,
        totalAlerts: m?.totalAlerts ?? prev.totalAlerts,
        totalConnections: m?.totalConnections ?? prev.totalConnections,
        totalDataMB: m?.totalDataMB ?? prev.totalDataMB,
      }));
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    socket.on("newTraffic", onTraffic);
    socket.on("newAlert", onAlert);
    socket.on("metrics", onMetrics);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("newTraffic", onTraffic);
      socket.off("newAlert", onAlert);
      socket.off("metrics", onMetrics);
    };
  }, []);

  // ✅ Card values (keep increasing forever)
  const bandwidthLabel = `${Number(totals.totalDataMB || 0).toFixed(2)} MB`;
  const connectionsLabel = `${totals.totalConnections || 0}`;
  const packetsLabel = `${totals.totalPackets || 0}`;
  const activeAlertCount = `${totals.totalAlerts || 0}`;

  const cardBase =
    "bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30 transition cursor-pointer hover:border-gray-500/70 hover:translate-y-[-2px]";

  // ✅ Add User click (role-based)
  const handleAddUser = () => {
    const role = user?.role;
    if (role !== "admin") {
      alert("❌ Access denied: Only ADMIN can add users.");
      return;
    }
    navigate("/add-user");
  };

  return (
    <div className="flex-1 p-8 overflow-y-auto bg-[#0b1220] text-white">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">Security Operations Center</h1>
          <p className="text-gray-400 mt-2">Real-time network threat monitoring and detection</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="px-5 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 font-semibold flex items-center gap-2">
            <span className="w-2 h-2 bg-red-500 rounded-full"></span>
            CRITICAL
          </div>

          <button
            onClick={handleAddUser}
            className="bg-blue-600 hover:bg-blue-700 px-5 py-2 rounded-lg font-medium flex items-center gap-2"
          >
            <span className="text-xl leading-none">+</span> Add User
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-6 mb-8">
        <div className={cardBase} onClick={() => navigate("/alerts")}>
          <div className="w-12 h-12 rounded-lg bg-red-500/10 flex items-center justify-center mb-4">
            <AlertTriangle className="text-red-400" size={22} />
          </div>
          <p className="text-gray-400 text-sm">Active Alerts</p>
          <h2 className="text-3xl font-bold mt-2">{activeAlertCount}</h2>
          <p className="text-xs text-gray-500 mt-2">Cumulative total</p>
        </div>

        <div className={cardBase} onClick={() => navigate("/traffic")}>
          <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center mb-4">
            <TrendingUp className="text-blue-400" size={22} />
          </div>
          <p className="text-gray-400 text-sm">Bandwidth</p>
          <h2 className="text-3xl font-bold mt-2">{bandwidthLabel}</h2>
          <p className="text-xs text-gray-500 mt-2">Total data processed</p>
        </div>

        <div className={cardBase} onClick={() => navigate("/traffic")}>
          <div className="w-12 h-12 rounded-lg bg-cyan-500/10 flex items-center justify-center mb-4">
            <Wifi className="text-cyan-400" size={22} />
          </div>
          <p className="text-gray-400 text-sm">Connections</p>
          <h2 className="text-3xl font-bold mt-2">{connectionsLabel}</h2>
          <p className="text-xs text-gray-500 mt-2">Unique total</p>
        </div>

        <div className={cardBase} onClick={() => navigate("/traffic")}>
          <div className="w-12 h-12 rounded-lg bg-purple-500/10 flex items-center justify-center mb-4">
            <Box className="text-purple-400" size={22} />
          </div>
          <p className="text-gray-400 text-sm">Packets Analyzed</p>
          <h2 className="text-3xl font-bold mt-2">{packetsLabel}</h2>
          <p className="text-xs text-gray-500 mt-2">Cumulative total</p>
        </div>
      </div>

      {/* Bottom section */}
      {/* ✅ IMPORTANT FIX: items-start prevents System Status card from stretching with Recent Alerts */}
      <div className="grid grid-cols-2 gap-6 items-start">
        {/* System Status */}
        <div className="bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30">
          <div className="flex items-center gap-3 mb-5">
            {/* ✅ Enhanced SOC-style icon (Lock + Shield) */}
            <div className="relative w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Lock className="text-blue-400" size={18} />
              <Shield className="text-blue-300 absolute -right-1 -bottom-1" size={14} />
            </div>

            <h2 className="text-xl font-semibold">System Status</h2>
          </div>

          <div className="space-y-4">
            {[
              ["Detection Engine", "Active"],
              ["Traffic Monitor", "Running"],
              ["Threat Intelligence", "Operational"],
              ["Automated Response", "Enabled"],
            ].map(([name, status]) => (
              <div key={name} className="flex justify-between items-center bg-[#1f2937] p-4 rounded-lg">
                <div className="flex items-center gap-3 text-gray-300">
                  <span className="w-2.5 h-2.5 bg-green-400 rounded-full"></span>
                  {name}
                </div>
                <span className="text-green-400 font-medium">{status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Alerts */}
        <div className="bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Activity className="text-red-400" size={18} />
              <h2 className="text-xl font-semibold">Recent Alerts</h2>
            </div>

            <button onClick={() => navigate("/alerts")} className="text-sm text-blue-400 hover:text-blue-300">
              View all →
            </button>
          </div>

          <div className="space-y-4">
            {alerts.length === 0 ? (
              <div className="bg-[#1f2937] p-4 rounded-lg border border-gray-700/60 text-gray-400">
                Waiting for alerts... (backend must emit newAlert)
              </div>
            ) : (
              alerts.map((a, idx) => {
                const sev = a?.severity || "MEDIUM";
                const isCritical = sev === "HIGH" || sev === "CRITICAL";
                const badgeClass = isCritical
                  ? "bg-red-500/15 text-red-400 border-red-500/20"
                  : "bg-yellow-500/15 text-yellow-300 border-yellow-500/20";

                return (
                  <div key={idx} className="bg-[#1f2937] p-4 rounded-lg border border-gray-700/60">
                    <div className="flex justify-between items-center">
                      <span className={`px-3 py-1 text-xs font-semibold rounded-md border ${badgeClass}`}>
                        {isCritical ? "CRITICAL" : "MEDIUM"}
                      </span>
                      <span className="text-xs text-gray-400">{formatTime(a?.time || Date.now())}</span>
                    </div>

                    <p className="mt-3">{a?.message || "Security event detected"}</p>
                    <p className="text-sm text-gray-400 mt-2">
                      {a?.traffic?.srcIP || "—"} → {a?.traffic?.destIP || "—"}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}