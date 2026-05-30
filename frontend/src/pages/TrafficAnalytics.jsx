import { useEffect, useMemo, useState } from "react";
import socket from "../socket";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { RefreshCw, Activity } from "lucide-react";

function formatClock(isoOrDate) {
  const d = new Date(isoOrDate);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatNumber(n) {
  if (n == null) return "0";
  return new Intl.NumberFormat().format(n);
}

function bytesLabel(bytes) {
  if (!bytes && bytes !== 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

// ✅ Map simulator protocol+port into SOC-friendly protocol label
function normalizeProtocol(protocol, port) {
  const p = (protocol || "TCP").toUpperCase();
  const prt = Number(port || 0);

  // treat 443 as HTTPS
  if (prt === 443) return "HTTPS";

  // keep common labels
  if (p === "DNS") return "DNS";
  if (p === "HTTP") return prt === 80 || prt === 8080 ? "HTTP" : "HTTP";
  if (p === "TCP") return "TCP";
  if (p === "UDP") return "UDP";

  return p;
}

function ProtocolBadge({ protocol }) {
  const p = (protocol || "TCP").toUpperCase();
  const map = {
    HTTPS: "bg-emerald-500/15 text-emerald-300 border-emerald-500/20",
    HTTP: "bg-blue-500/15 text-blue-300 border-blue-500/20",
    DNS: "bg-purple-500/15 text-purple-300 border-purple-500/20",
    TCP: "bg-sky-500/15 text-sky-300 border-sky-500/20",
    UDP: "bg-indigo-500/15 text-indigo-300 border-indigo-500/20",
    SSH: "bg-yellow-500/15 text-yellow-300 border-yellow-500/20",
    ICMP: "bg-orange-500/15 text-orange-300 border-orange-500/20",
    FTP: "bg-red-500/15 text-red-300 border-red-500/20",
  };
  const cls = map[p] || "bg-gray-500/15 text-gray-300 border-gray-500/20";
  return (
    <span className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${cls}`}>
      {p}
    </span>
  );
}

export default function TrafficAnalytics() {
  const [bwSeries, setBwSeries] = useState([]); // [{time, bytesPerSec}]
  const [protoWindow, setProtoWindow] = useState([]); // array of normalized protocol labels
  const [logs, setLogs] = useState([]); // last 10

  const MAX_BW_POINTS = 30;
  const MAX_PROTO_WINDOW = 250;
  const MAX_LOGS = 10;

  useEffect(() => {
    const onMetrics = (m) => {
      // backend sends kbps (kilobits/sec). Convert to bytes/sec:
      const bytesPerSec = Math.round(((m?.kbps || 0) * 1024) / 8);

      setBwSeries((prev) => {
        const point = {
          time: formatClock(m?.time || Date.now()),
          bytesPerSec,
        };
        const next = [...prev, point];
        return next.length > MAX_BW_POINTS ? next.slice(next.length - MAX_BW_POINTS) : next;
      });
    };

    const onTraffic = (t) => {
      const normProto = normalizeProtocol(t?.protocol, t?.port);

      setProtoWindow((prev) => {
        const next = [...prev, normProto];
        return next.length > MAX_PROTO_WINDOW ? next.slice(next.length - MAX_PROTO_WINDOW) : next;
      });

      setLogs((prev) => {
        const entry = {
          time: formatClock(Date.now()),
          srcIP: t?.srcIP || "—",
          destIP: t?.destIP || "—",
          protocol: normProto,
          port: t?.port || "—",
          bytes: t?.packetSize || 0,
          packets: 1,
        };
        const next = [entry, ...prev];
        return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
      });
    };

    socket.on("metrics", onMetrics);
    socket.on("newTraffic", onTraffic);

    return () => {
      socket.off("metrics", onMetrics);
      socket.off("newTraffic", onTraffic);
    };
  }, []);

  const protocolData = useMemo(() => {
    const counts = {};
    for (const p of protoWindow) counts[p] = (counts[p] || 0) + 1;

    const ordered = ["HTTPS", "TCP", "DNS", "SSH", "ICMP", "HTTP", "FTP", "UDP"];
    return ordered.map((name) => ({
      name,
      value: counts[name] || 0,
    }));
  }, [protoWindow]);

  const handleRefresh = () => {
    setBwSeries([]);
    setProtoWindow([]);
    setLogs([]);
  };

  return (
    <div className="flex-1 p-8 overflow-y-auto bg-[#0b1220] text-white">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Traffic Analytics</h1>
          <p className="text-gray-400 mt-2">Real-time network traffic analysis and monitoring</p>
        </div>

        <button
          onClick={handleRefresh}
          className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Top Charts */}
      <div className="grid grid-cols-2 gap-6 mb-8">
        {/* Bandwidth */}
        <div className="bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30">
          <h2 className="font-semibold mb-4">Bandwidth Usage (Bytes)</h2>

          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={bwSeries}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} tickFormatter={(v) => bytesLabel(v)} />
                <Tooltip
                  contentStyle={{
                    background: "#0b1220",
                    border: "1px solid rgba(148,163,184,0.25)",
                    borderRadius: "10px",
                    color: "white",
                  }}
                  labelStyle={{ color: "#cbd5e1" }}
                  formatter={(value) => [bytesLabel(value), "Bytes/sec"]}
                />
                {/* ✅ make it visible on dark UI */}
                <Area
                  type="monotone"
                  dataKey="bytesPerSec"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  strokeWidth={2}
                  fillOpacity={0.20}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <p className="text-xs text-gray-500 mt-3">Hover on the chart to see exact values</p>
        </div>

        {/* Protocol Distribution */}
        <div className="bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30">
          <h2 className="font-semibold mb-4">Protocol Distribution</h2>

          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={protocolData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "#0b1220",
                    border: "1px solid rgba(148,163,184,0.25)",
                    borderRadius: "10px",
                    color: "white",
                  }}
                  labelStyle={{ color: "#cbd5e1" }}
                  formatter={(value) => [formatNumber(value), "Packets"]}
                />
                {/* ✅ visible bars */}
                <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <p className="text-xs text-gray-500 mt-3">Hover bars to see counts</p>
        </div>
      </div>

      {/* Live Traffic Logs */}
      <div className="bg-[#111827] p-6 rounded-xl border border-gray-700/70 shadow-md shadow-black/30">
        <div className="flex items-center gap-2 mb-5">
          <Activity className="text-blue-400" size={18} />
          <h2 className="text-xl font-semibold">Live Traffic Logs</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 border-b border-gray-700/60">
                <th className="text-left py-3 px-3 font-medium">Timestamp</th>
                <th className="text-left py-3 px-3 font-medium">Source IP</th>
                <th className="text-left py-3 px-3 font-medium">Destination IP</th>
                <th className="text-left py-3 px-3 font-medium">Protocol</th>
                <th className="text-right py-3 px-3 font-medium">Bytes</th>
                <th className="text-right py-3 px-3 font-medium">Packets</th>
              </tr>
            </thead>

            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-400">
                    Waiting for traffic logs...
                  </td>
                </tr>
              ) : (
                logs.map((row, idx) => (
                  <tr key={idx} className="border-b border-gray-700/40 text-gray-200">
                    <td className="py-3 px-3 whitespace-nowrap text-gray-400">{row.time}</td>
                    <td className="py-3 px-3">{row.srcIP}</td>
                    <td className="py-3 px-3">{row.destIP}</td>
                    <td className="py-3 px-3">
                      <ProtocolBadge protocol={row.protocol} />
                    </td>
                    <td className="py-3 px-3 text-right">{formatNumber(row.bytes)}</td>
                    <td className="py-3 px-3 text-right">{formatNumber(row.packets)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-gray-500 mt-4">Live logs update automatically from real-time socket traffic.</p>
      </div>
    </div>
  );
}