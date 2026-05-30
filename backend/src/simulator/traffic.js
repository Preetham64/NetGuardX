// backend/src/simulator/traffic.js

// ✅ NetGuardX SOC-grade traffic simulator (realistic + attack mode + metrics stream)

const CFG = {
  // 🔥 SPEED CONTROL
  TICK_MS: 500, // how often a simulation tick runs (lower = faster)
  PACKETS_PER_TICK: 4, // background packets per tick (higher = busier network)

  // ⚔️ ATTACK MODE
  ATTACK_ENABLED: true,
  ATTACK_CHANCE: 0.18, // ~18% ticks trigger some attack behavior
  PORTSCAN_TARGET_PORTS: 16, // number of ports in a scan burst
  SPIKE_MULTIPLIER: 8, // spike packets in a burst

  // 📈 METRICS STREAM (for smooth graphs)
  METRICS_EVERY_MS: 1000, // emit metrics every 1s

  // 🧠 "Baseline-ish" normal behavior
  INTERNAL_NET_PREFIX: "192.168.0.",
  INTERNAL_DMZ_PREFIX: "10.0.0.",
  EXTERNAL_IPS: [
    "8.8.8.8",
    "1.1.1.1",
    "104.16.132.229",
    "45.142.214.123",
    "91.203.5.146",
    "52.94.236.248",
    "34.107.221.82",
    "172.67.70.10",
  ],

  // ✅ Added 21(FTP) + 22(SSH) into common ports
  COMMON_PORTS: [53, 80, 443, 21, 22, 3389, 445, 123, 161, 3306, 5432],

  // Detection thresholds (demo-friendly but realistic-ish)
  PORTSCAN_WINDOW_MS: 6000,
  PORTSCAN_UNIQUE_PORTS: 8, // if same src hits >=8 unique ports quickly → scan
  SPIKE_PACKETSIZE: 1300, // large packet is a spike indicator
};

// ---- helpers ----
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function randomInternalIP(prefix) {
  return prefix + rand(2, 254);
}

function randomExternalIP() {
  return CFG.EXTERNAL_IPS[rand(0, CFG.EXTERNAL_IPS.length - 1)];
}

function pick(arr) {
  return arr[rand(0, arr.length - 1)];
}

function weightedProtocol() {
  // ✅ SOC-friendly distribution + occasional SSH/ICMP/FTP so bars appear
  const roll = Math.random();

  if (roll < 0.12) return "DNS"; // 12%
  if (roll < 0.28) return "HTTP"; // 16%
  if (roll < 0.52) return "TCP"; // 24%
  if (roll < 0.72) return "UDP"; // 20%

  // occasional protocols
  if (roll < 0.84) return "SSH"; // 12%
  if (roll < 0.93) return "ICMP"; // 9%
  return "FTP"; // 7%
}

function choosePort(protocol) {
  const p = (protocol || "TCP").toUpperCase();

  if (p === "DNS") return 53;
  if (p === "HTTP") return pick([80, 443, 8080]);
  if (p === "SSH") return 22;
  if (p === "FTP") return 21;
  if (p === "ICMP") return 0; // ICMP doesn't use ports

  // Otherwise common + random
  return Math.random() < 0.6 ? pick(CFG.COMMON_PORTS) : rand(1024, 9999);
}

function classifyTraffic(srcIP, destIP) {
  const srcInternal =
    srcIP.startsWith(CFG.INTERNAL_NET_PREFIX) || srcIP.startsWith(CFG.INTERNAL_DMZ_PREFIX);
  const dstInternal =
    destIP.startsWith(CFG.INTERNAL_NET_PREFIX) || destIP.startsWith(CFG.INTERNAL_DMZ_PREFIX);

  if (srcInternal && dstInternal) return "INTERNAL";
  if (srcInternal && !dstInternal) return "OUTBOUND";
  if (!srcInternal && dstInternal) return "INBOUND";
  return "EXTERNAL";
}

// ---- state for detection + metrics ----
const portHistory = new Map(); // srcIP -> [{t, port}]

// ✅ cumulative totals (never reset)
let totals = {
  packets: 0,
  bytes: 0,
  alerts: 0,
};

const connectionsSet = new Set(); // ✅ unique connections total (never reset)

let metrics = {
  pps: 0,
  bps: 0,
  alerts: 0,
  lastFlush: Date.now(),
};

function pushPortHit(srcIP, port) {
  const now = Date.now();
  if (!portHistory.has(srcIP)) portHistory.set(srcIP, []);
  const arr = portHistory.get(srcIP);

  arr.push({ t: now, port });

  // cleanup
  const fresh = arr.filter((x) => now - x.t <= CFG.PORTSCAN_WINDOW_MS);
  portHistory.set(srcIP, fresh);

  const uniquePorts = new Set(fresh.map((x) => x.port)).size;
  return uniquePorts;
}

function buildAlert({ type, message, score, severity, traffic, meta = {} }) {
  return {
    type,
    message,
    riskScore: score,
    severity,
    time: new Date().toISOString(),
    traffic,
    meta,
  };
}

function emitTraffic(io, traffic) {
  io.emit("newTraffic", traffic);

  // rate metrics
  metrics.pps += 1;
  metrics.bps += traffic.packetSize || 0;

  // cumulative totals
  totals.packets += 1;
  totals.bytes += traffic.packetSize || 0;

  // unique connections cumulative
  const key = `${traffic.srcIP}-${traffic.destIP}-${traffic.protocol}-${traffic.port}`;
  connectionsSet.add(key);
}

function emitAlert(io, alert) {
  io.emit("newAlert", alert);

  // rate metrics
  metrics.alerts += 1;

  // cumulative totals
  totals.alerts += 1;
}

// ---- main simulator ----
function startTrafficSimulation(io) {
  console.log("🚦 Traffic Simulation Started...");

  // ✅ Metrics stream for smooth charts (once per second)
  setInterval(() => {
    const now = Date.now();
    const elapsedSec = Math.max((now - metrics.lastFlush) / 1000, 1);

    const payload = {
      time: new Date().toISOString(),

      // rate-based (resets each tick)
      pps: Math.round(metrics.pps / elapsedSec),
      kbps: Math.round((metrics.bps * 8) / 1024 / elapsedSec),
      alertsPerSec: Math.round(metrics.alerts / elapsedSec),

      // cumulative totals (never reset)
      totalPackets: totals.packets,
      totalAlerts: totals.alerts,
      totalConnections: connectionsSet.size,
      totalDataMB: +((totals.bytes / (1024 * 1024))).toFixed(2),
    };

    io.emit("metrics", payload);

    // reset rate counters ONLY
    metrics.pps = 0;
    metrics.bps = 0;
    metrics.alerts = 0;
    metrics.lastFlush = now;
  }, CFG.METRICS_EVERY_MS);

  // ✅ Traffic generator tick
  setInterval(() => {
    // 1) Normal background traffic
    for (let i = 0; i < CFG.PACKETS_PER_TICK; i++) {
      const protocol = weightedProtocol();
      const port = choosePort(protocol);

      const srcIP =
        Math.random() < 0.75
          ? randomInternalIP(CFG.INTERNAL_NET_PREFIX)
          : randomInternalIP(CFG.INTERNAL_DMZ_PREFIX);

      const destIP =
        Math.random() < 0.7
          ? randomInternalIP(CFG.INTERNAL_DMZ_PREFIX)
          : randomExternalIP();

      // packet size based on protocol
      let packetSize = rand(120, 1100);
      if (protocol === "DNS") packetSize = rand(60, 350);
      if (protocol === "ICMP") packetSize = rand(48, 180);
      if (protocol === "SSH") packetSize = rand(200, 900);
      if (protocol === "FTP") packetSize = rand(300, 1400);

      const traffic = {
        srcIP,
        destIP,
        port,
        protocol,
        packetSize,
        direction: classifyTraffic(srcIP, destIP),
      };

      emitTraffic(io, traffic);

      // behavior-based checks
      const uniquePorts = pushPortHit(srcIP, port);
      if (uniquePorts >= CFG.PORTSCAN_UNIQUE_PORTS) {
        emitAlert(
          io,
          buildAlert({
            type: "PORT_SCAN",
            message: `⚠️ Port scanning behavior detected from ${srcIP} (${uniquePorts} ports in ${CFG.PORTSCAN_WINDOW_MS / 1000}s)`,
            score: 80,
            severity: "HIGH",
            traffic,
            meta: { uniquePorts, windowMs: CFG.PORTSCAN_WINDOW_MS },
          })
        );
      }

      if (packetSize >= CFG.SPIKE_PACKETSIZE) {
        emitAlert(
          io,
          buildAlert({
            type: "TRAFFIC_SPIKE",
            message: "⚠️ Traffic spike detected (abnormally large packet)",
            score: 60,
            severity: "HIGH",
            traffic,
            meta: { packetSize },
          })
        );
      }

      if (
        traffic.direction === "OUTBOUND" &&
        CFG.EXTERNAL_IPS.includes(destIP) &&
        Math.random() < 0.1
      ) {
        emitAlert(
          io,
          buildAlert({
            type: "SUSPICIOUS_OUTBOUND",
            message: `⚠️ Suspicious outbound connection to external IP ${destIP}`,
            score: 55,
            severity: "MEDIUM",
            traffic,
          })
        );
      }
    }

    // 2) Attack Simulation Mode (kept same)
    if (CFG.ATTACK_ENABLED && Math.random() < CFG.ATTACK_CHANCE) {
      const attackTypeRoll = Math.random();

      // (A) Port Scan Burst
      if (attackTypeRoll < 0.45) {
        const attacker = randomInternalIP(CFG.INTERNAL_NET_PREFIX);
        const target = randomInternalIP(CFG.INTERNAL_DMZ_PREFIX);

        for (let p = 0; p < CFG.PORTSCAN_TARGET_PORTS; p++) {
          const traffic = {
            srcIP: attacker,
            destIP: target,
            port: rand(1, 1024),
            protocol: "TCP",
            packetSize: rand(60, 140),
            direction: "INTERNAL",
          };
          emitTraffic(io, traffic);

          const uniquePorts = pushPortHit(attacker, traffic.port);
          if (uniquePorts >= CFG.PORTSCAN_UNIQUE_PORTS) {
            emitAlert(
              io,
              buildAlert({
                type: "PORT_SCAN",
                message: `🚨 Port scan burst detected from ${attacker} targeting ${target}`,
                score: 90,
                severity: "HIGH",
                traffic,
                meta: { uniquePorts },
              })
            );
          }
        }
      }

      // (B) Bandwidth Spike Burst
      else if (attackTypeRoll < 0.8) {
        const srcIP = randomInternalIP(CFG.INTERNAL_NET_PREFIX);
        const destIP = randomExternalIP();

        const burstPackets = CFG.PACKETS_PER_TICK * CFG.SPIKE_MULTIPLIER;

        for (let i = 0; i < burstPackets; i++) {
          const traffic = {
            srcIP,
            destIP,
            port: pick([80, 443, 8080, 53]),
            protocol: pick(["TCP", "UDP", "HTTP", "DNS"]),
            packetSize: rand(900, 1500),
            direction: "OUTBOUND",
          };
          emitTraffic(io, traffic);
        }

        emitAlert(
          io,
          buildAlert({
            type: "BANDWIDTH_ANOMALY",
            message: "🚨 Abnormal bandwidth burst detected (possible exfiltration / DoS)",
            score: 85,
            severity: "HIGH",
            traffic: {
              srcIP,
              destIP,
              port: 443,
              protocol: "TCP",
              packetSize: 1500,
              direction: "OUTBOUND",
            },
            meta: { burstPackets },
          })
        );
      }

      // (C) Lateral Movement style
      else {
        const srcIP = randomInternalIP(CFG.INTERNAL_NET_PREFIX);
        const destIP = randomInternalIP(CFG.INTERNAL_NET_PREFIX);
        const traffic = {
          srcIP,
          destIP,
          port: pick([445, 3389, 22, 135]),
          protocol: "TCP",
          packetSize: rand(300, 900),
          direction: "INTERNAL",
        };

        emitTraffic(io, traffic);

        emitAlert(
          io,
          buildAlert({
            type: "LATERAL_MOVEMENT",
            message: "⚠️ Irregular internal communication (possible lateral movement)",
            score: 70,
            severity: "HIGH",
            traffic,
          })
        );
      }
    }
  }, CFG.TICK_MS);
}

module.exports = { startTrafficSimulation };