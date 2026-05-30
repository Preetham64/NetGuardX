import { useEffect, useMemo, useState } from "react";
import socket from "../socket";
import { RefreshCw, AlertTriangle, Search } from "lucide-react";

function formatDateTime(dateLike) {
  const d = new Date(dateLike);
  return d.toLocaleString([], {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function normalizeSeverity(sev) {
  const s = (sev || "MEDIUM").toUpperCase();
  if (s === "HIGH" || s === "CRITICAL") return "CRITICAL";
  if (s === "LOW") return "LOW";
  return "MEDIUM";
}

function prettyType(t) {
  if (!t) return "Unknown";
  return String(t)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function typeKey(t) {
  return (t || "UNKNOWN").toUpperCase();
}

function loadStoredAlerts() {
  try {
    const raw = localStorage.getItem("netguardx_alerts_v1");
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveStoredAlerts(alerts) {
  try {
    localStorage.setItem("netguardx_alerts_v1", JSON.stringify(alerts));
  } catch {
    // ignore
  }
}

export default function AlertsIncidents() {
  // Alerts list (we keep a reasonable max so UI stays fast)
  const [alerts, setAlerts] = useState(() => loadStoredAlerts());

  // Filters
  const [q, setQ] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  // Stats (accurate to what user sees in app)
  const [counts, setCounts] = useState(() => {
    const total = loadStoredAlerts().length;
    const resolved = loadStoredAlerts().filter((a) => a.resolved).length;
    const active = total - resolved;
    const critical = loadStoredAlerts().filter((a) => !a.resolved && normalizeSeverity(a.severity) === "CRITICAL").length;
    return { total, active, critical, resolved };
  });

  // Keep counts in sync whenever alerts change
  useEffect(() => {
    const total = alerts.length;
    const resolved = alerts.filter((a) => a.resolved).length;
    const active = total - resolved;
    const critical = alerts.filter((a) => !a.resolved && normalizeSeverity(a.severity) === "CRITICAL").length;
    setCounts({ total, active, critical, resolved });
    saveStoredAlerts(alerts);
  }, [alerts]);

  useEffect(() => {
    const onAlert = (a) => {
      const id = `${a?.time || Date.now()}_${Math.random().toString(16).slice(2)}`;

      const item = {
        id,
        time: a?.time || new Date().toISOString(),
        severity: normalizeSeverity(a?.severity),
        type: typeKey(a?.type),
        message: a?.message || "Security event detected",
        riskScore: typeof a?.riskScore === "number" ? a.riskScore : 50,
        traffic: {
          srcIP: a?.traffic?.srcIP || "—",
          destIP: a?.traffic?.destIP || "—",
        },
        resolved: false,
      };

      setAlerts((prev) => {
        const next = [item, ...prev];
        return next.length > 200 ? next.slice(0, 200) : next;
      });
    };

    socket.on("newAlert", onAlert);
    return () => socket.off("newAlert", onAlert);
  }, []);

  const availableTypes = useMemo(() => {
    const set = new Set(alerts.map((a) => a.type));
    return Array.from(set).sort();
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    const query = q.trim().toLowerCase();

    return alerts.filter((a) => {
      if (severityFilter !== "ALL" && normalizeSeverity(a.severity) !== severityFilter) return false;
      if (typeFilter !== "ALL" && a.type !== typeFilter) return false;

      if (!query) return true;

      const hay = [a.message, a.type, a.severity, a.traffic?.srcIP, a.traffic?.destIP]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return hay.includes(query);
    });
  }, [alerts, q, severityFilter, typeFilter]);

  const handleResolve = (id) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, resolved: true } : a)));
  };

  const handleRefresh = () => {
    setQ("");
    setSeverityFilter("ALL");
    setTypeFilter("ALL");
    setAlerts(loadStoredAlerts());
  };

  const cardBase =
    "bg-[#111827] p-5 rounded-xl border border-gray-700/70 shadow-md shadow-black/30";

  return (
    <div className="flex-1 p-8 overflow-y-auto bg-[#0b1220] text-white">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Alerts &amp; Incidents</h1>
          <p className="text-gray-400 mt-2">Security alerts and incident management</p>
        </div>

        <button
          onClick={handleRefresh}
          className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-[#111827] p-5 rounded-xl border border-gray-700/70 shadow-md shadow-black/30 mb-6">
        <div className="grid grid-cols-3 gap-6">
          {/* Search */}
          <div>
            <p className="text-gray-400 text-sm mb-2">Search</p>
            <div className="flex items-center gap-2 bg-[#1f2937] border border-gray-700/60 rounded-lg px-3 py-2">
              <Search size={16} className="text-gray-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search alerts..."
                className="w-full bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-500"
              />
            </div>
          </div>

          {/* Severity */}
          <div>
            <p className="text-gray-400 text-sm mb-2">Severity</p>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="w-full bg-[#1f2937] border border-gray-700/60 rounded-lg px-3 py-2 text-sm text-gray-200 outline-none"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          {/* Type */}
          <div>
            <p className="text-gray-400 text-sm mb-2">Alert Type</p>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full bg-[#1f2937] border border-gray-700/60 rounded-lg px-3 py-2 text-sm text-gray-200 outline-none"
            >
              <option value="ALL">All Types</option>
              {availableTypes.map((t) => (
                <option key={t} value={t}>
                  {prettyType(t)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-6 mb-6">
        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Total Alerts</p>
          <h2 className="text-3xl font-bold mt-2">{counts.total}</h2>
        </div>

        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Active</p>
          <h2 className="text-3xl font-bold mt-2 text-orange-300">{counts.active}</h2>
        </div>

        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Critical</p>
          <h2 className="text-3xl font-bold mt-2 text-red-400">{counts.critical}</h2>
        </div>

        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Resolved</p>
          <h2 className="text-3xl font-bold mt-2 text-green-400">{counts.resolved}</h2>
        </div>
      </div>

      {/* Alerts List */}
      <div className="bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30">
        <div className="flex items-center gap-2 mb-5">
          <AlertTriangle className="text-red-400" size={18} />
          <h2 className="text-xl font-semibold">Security Alerts</h2>
        </div>

        <div className="space-y-4">
          {filteredAlerts.length === 0 ? (
            <div className="bg-[#1f2937] p-4 rounded-lg border border-gray-700/60 text-gray-400">
              No alerts match your filters yet. Waiting for live alerts...
            </div>
          ) : (
            filteredAlerts.map((a) => {
              const sev = normalizeSeverity(a.severity);
              const sevClass =
                sev === "CRITICAL"
                  ? "bg-red-500/15 text-red-400 border-red-500/20"
                  : sev === "LOW"
                  ? "bg-green-500/15 text-green-300 border-green-500/20"
                  : "bg-yellow-500/15 text-yellow-300 border-yellow-500/20";

              const typeClass = "bg-blue-500/15 text-blue-300 border-blue-500/20";

              return (
                <div key={a.id} className="bg-[#1f2937] p-5 rounded-xl border border-gray-700/60">
                  <div className="flex items-start justify-between gap-4">
                    {/* Left */}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-3">
                        <span className={`px-3 py-1 text-xs font-semibold rounded-md border ${sevClass}`}>
                          {sev}
                        </span>

                        <span className={`px-3 py-1 text-xs font-semibold rounded-md border ${typeClass}`}>
                          {prettyType(a.type)}
                        </span>

                        {a.resolved && (
                          <span className="px-3 py-1 text-xs font-semibold rounded-md border bg-green-500/15 text-green-300 border-green-500/20">
                            RESOLVED
                          </span>
                        )}
                      </div>

                      <p className="text-gray-200">{a.message}</p>

                      <p className="text-sm text-gray-400 mt-3">
                        <span className="text-gray-500">Source:</span>{" "}
                        <span className="text-gray-200 font-medium">{a.traffic?.srcIP || "—"}</span>{" "}
                        <span className="mx-2 text-gray-600">→</span>
                        <span className="text-gray-500">Destination:</span>{" "}
                        <span className="text-gray-200 font-medium">{a.traffic?.destIP || "—"}</span>
                      </p>
                    </div>

                    {/* Right */}
                    <div className="min-w-[180px] flex flex-col items-end gap-3">
                      <div className="text-right">
                        <p className="text-xs text-gray-500">{formatDateTime(a.time)}</p>
                        <p className="text-xs mt-1">
                          <span className="text-orange-300 font-semibold">Risk Score:</span>{" "}
                          <span className="text-orange-300 font-semibold">
                            {Math.max(0, Math.min(100, Number(a.riskScore || 0)))}/100
                          </span>
                        </p>
                      </div>

                      <button
                        disabled={a.resolved}
                        onClick={() => handleResolve(a.id)}
                        className={
                          a.resolved
                            ? "px-4 py-2 rounded-lg font-medium bg-gray-700/50 text-gray-400 cursor-not-allowed"
                            : "px-4 py-2 rounded-lg font-medium bg-green-600 hover:bg-green-700 text-white"
                        }
                      >
                        {a.resolved ? "Resolved" : "Resolve"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}