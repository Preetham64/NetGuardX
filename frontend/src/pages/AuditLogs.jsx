import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Download, Search, FileText } from "lucide-react";

const LOGS_KEY = "netguardx_audit_logs_v1";

function safeParse(raw, fallback) {
  try {
    const v = JSON.parse(raw);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function loadLogs() {
  const raw = localStorage.getItem(LOGS_KEY);
  const arr = safeParse(raw, []);
  return Array.isArray(arr) ? arr : [];
}

function saveLogs(logs) {
  try {
    localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
  } catch {
    // ignore
  }
}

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

function escapeCSV(value) {
  const s = String(value ?? "");
  const needs = /[",\n]/.test(s);
  const escaped = s.replace(/"/g, '""');
  return needs ? `"${escaped}"` : escaped;
}

function statusBadgeClass(status) {
  const s = (status || "SUCCESS").toUpperCase();
  if (s === "FAILED") return "bg-red-500/15 text-red-300 border-red-500/20";
  return "bg-green-500/15 text-green-300 border-green-500/20";
}

function actionPillClass() {
  return "bg-blue-500/10 text-blue-300 border border-blue-500/15";
}

function makeLog({ user, action, details, status }) {
  return {
    id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
    time: new Date().toISOString(),
    user,
    action,
    details,
    ip: "127.0.0.1",
    status: (status || "SUCCESS").toUpperCase(),
  };
}

const DEMO_ACTIONS = [
  { action: "AUTOMATED RESPONSE", status: "SUCCESS" },
  { action: "LOGIN SUCCESS", status: "SUCCESS" },
  { action: "LOGIN FAILED", status: "FAILED" },
  { action: "ALERT GENERATED", status: "SUCCESS" },
  { action: "USER LOGOUT", status: "SUCCESS" },
];

export default function AuditLogs() {
  const [logs, setLogs] = useState(() => {
    const existing = loadLogs();
    if (existing.length) return existing;

    // seed with some logs so page is never blank
    const seed = [];
    for (let i = 0; i < 25; i++) {
      const pick = DEMO_ACTIONS[Math.floor(Math.random() * DEMO_ACTIONS.length)];
      seed.push(
        makeLog({
          user: i % 3 === 0 ? "system" : "admin",
          action: pick.action,
          details:
            pick.action === "AUTOMATED RESPONSE"
              ? `Blocked IP 192.168.1.${Math.floor(Math.random() * 250) + 1} · Risk Score: 95`
              : pick.action === "LOGIN SUCCESS"
              ? "User admin logged in successfully"
              : pick.action === "LOGIN FAILED"
              ? "Invalid password attempt detected"
              : "Security alert generated from detection engine",
          status: pick.status,
        })
      );
    }
    saveLogs(seed);
    return seed;
  });

  const [q, setQ] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [toast, setToast] = useState(null);

  useEffect(() => {
    saveLogs(logs);
  }, [logs]);

  // Demo live updates (so it looks active like SOC)
  useEffect(() => {
    const t = setInterval(() => {
      const pick = DEMO_ACTIONS[Math.floor(Math.random() * DEMO_ACTIONS.length)];
      const row = makeLog({
        user: Math.random() < 0.55 ? "system" : "admin",
        action: pick.action,
        details:
          pick.action === "AUTOMATED RESPONSE"
            ? `Blocked IP 10.0.0.${Math.floor(Math.random() * 250) + 1} · Risk Score: 95`
            : pick.action === "LOGIN SUCCESS"
            ? "User admin logged in successfully"
            : pick.action === "LOGIN FAILED"
            ? "Invalid password attempt detected"
            : "Security alert generated from detection engine",
        status: pick.status,
      });

      setLogs((prev) => [row, ...prev].slice(0, 500));
    }, 2500);

    return () => clearInterval(t);
  }, []);

  const availableActions = useMemo(() => {
    const set = new Set(logs.map((l) => l.action));
    return Array.from(set).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const query = q.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== "ALL" && l.action !== actionFilter) return false;
      if (statusFilter !== "ALL" && l.status !== statusFilter) return false;

      if (!query) return true;
      const hay = [l.user, l.action, l.details, l.ip, l.status].join(" ").toLowerCase();
      return hay.includes(query);
    });
  }, [logs, q, actionFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = logs.length;
    const successful = logs.filter((l) => l.status === "SUCCESS").length;
    const failed = logs.filter((l) => l.status === "FAILED").length;
    const uniqueUsers = new Set(logs.map((l) => l.user)).size;
    return { total, successful, failed, uniqueUsers };
  }, [logs]);

  const showToast = (text) => {
    setToast(text);
    setTimeout(() => setToast(null), 2200);
  };

  const handleRefresh = () => {
    setQ("");
    setActionFilter("ALL");
    setStatusFilter("ALL");
    setLogs(loadLogs());
    showToast("Logs refreshed");
  };

  const handleExportCSV = () => {
    const headers = ["Timestamp", "User", "Action", "Details", "IP Address", "Status"];
    const rows = filteredLogs.map((l) => [
      formatDateTime(l.time),
      l.user,
      l.action,
      l.details,
      l.ip,
      l.status,
    ]);

    const csv = [headers, ...rows].map((r) => r.map(escapeCSV).join(",")).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    // download
    const a = document.createElement("a");
    a.href = url;
    a.download = `netguardx_audit_logs_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    // preview in new tab (best possible “open”)
    window.open(url, "_blank", "noopener,noreferrer");

    showToast("CSV exported successfully");
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const cardBase =
    "bg-[#111827] p-5 rounded-xl border border-gray-700/70 shadow-md shadow-black/30";

  return (
    <div className="flex-1 p-8 overflow-y-auto bg-[#0b1220] text-white relative">
      {/* Toast */}
      {toast && (
        <div className="fixed top-5 right-6 z-50">
          <div className="px-4 py-3 rounded-lg border shadow-lg bg-green-500/10 border-green-500/20 text-green-200">
            {toast}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Audit Logs</h1>
          <p className="text-gray-400 mt-2">Comprehensive system activity and security logs</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleRefresh}
            className="bg-slate-700/40 hover:bg-slate-700/60 px-4 py-2 rounded-lg font-medium flex items-center gap-2 border border-gray-700/60"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            onClick={handleExportCSV}
            className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#111827] p-5 rounded-xl border border-gray-700/70 shadow-md shadow-black/30 mb-6">
        <div className="grid grid-cols-3 gap-6">
          <div>
            <p className="text-gray-400 text-sm mb-2">Search</p>
            <div className="flex items-center gap-2 bg-[#1f2937] border border-gray-700/60 rounded-lg px-3 py-2">
              <Search size={16} className="text-gray-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search logs..."
                className="w-full bg-transparent outline-none text-sm text-gray-200 placeholder:text-gray-500"
              />
            </div>
          </div>

          <div>
            <p className="text-gray-400 text-sm mb-2">Action</p>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full bg-[#1f2937] border border-gray-700/60 rounded-lg px-3 py-2 text-sm text-gray-200 outline-none"
            >
              <option value="ALL">All Actions</option>
              {availableActions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-gray-400 text-sm mb-2">Status</p>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full bg-[#1f2937] border border-gray-700/60 rounded-lg px-3 py-2 text-sm text-gray-200 outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-6 mb-6">
        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Total Logs</p>
          <h2 className="text-3xl font-bold mt-2">{stats.total}</h2>
        </div>

        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Successful</p>
          <h2 className="text-3xl font-bold mt-2 text-green-400">{stats.successful}</h2>
        </div>

        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Failed</p>
          <h2 className="text-3xl font-bold mt-2 text-red-400">{stats.failed}</h2>
        </div>

        <div className={cardBase}>
          <p className="text-gray-400 text-sm">Unique Users</p>
          <h2 className="text-3xl font-bold mt-2 text-blue-400">{stats.uniqueUsers}</h2>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30">
        <div className="flex items-center gap-2 mb-5">
          <FileText className="text-blue-400" size={18} />
          <h2 className="text-xl font-semibold">System Audit Trail</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 border-b border-gray-700/60">
                <th className="text-left py-3 px-3 font-medium">Timestamp</th>
                <th className="text-left py-3 px-3 font-medium">User</th>
                <th className="text-left py-3 px-3 font-medium">Action</th>
                <th className="text-left py-3 px-3 font-medium">Details</th>
                <th className="text-left py-3 px-3 font-medium">IP Address</th>
                <th className="text-left py-3 px-3 font-medium">Status</th>
              </tr>
            </thead>

            <tbody>
              {filteredLogs.slice(0, 80).map((l) => (
                <tr key={l.id} className="border-b border-gray-700/40 text-gray-200">
                  <td className="py-3 px-3 whitespace-nowrap text-gray-400">
                    {formatDateTime(l.time)}
                  </td>
                  <td className="py-3 px-3 font-semibold">{l.user}</td>
                  <td className="py-3 px-3">
                    <span className={`px-3 py-1 rounded-md text-xs font-semibold ${actionPillClass()}`}>
                      {l.action}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-gray-300">{l.details}</td>
                  <td className="py-3 px-3 text-gray-300">{l.ip}</td>
                  <td className="py-3 px-3">
                    <span className={`px-3 py-1 rounded-md text-xs font-semibold border ${statusBadgeClass(l.status)}`}>
                      {l.status}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-400">
                    No logs match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-gray-500 mt-4">
          Logs update automatically for demo purposes. Next we’ll connect to live socket events.
        </p>
      </div>
    </div>
  );
}