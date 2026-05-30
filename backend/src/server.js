const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const { startTrafficSimulation } = require("./simulator/traffic");

// ✅ Auth + user storage
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();

// ✅ Allow requests from ANY localhost port (5173, 5174, etc.)
app.use(
  cors({
    origin: true,
    methods: ["GET", "POST"],
    credentials: false,
  })
);

// ✅ Parse JSON bodies
app.use(express.json());

// ✅ Auth storage helpers
const JWT_SECRET = process.env.JWT_SECRET || "netguardx_super_secret_key";
const USERS_FILE = path.join(__dirname, "data", "users.json");

function readUsers() {
  try {
    const raw = fs.readFileSync(USERS_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeUsers(users) {
  fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Missing token" });

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

function adminOnly(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Admin only" });
  }
  next();
}

/**
 * ✅ ADMIN BOOTSTRAP (GUARANTEED LOGIN FIX)
 * - Ensures admin exists and password matches "admin123"
 * - If users.json exists but hash mismatched, it resets admin hash.
 */
async function ensureAdminUser() {
  const adminEmail = "admin@netguardx.com";
  const adminPassword = "admin123";

  const users = readUsers();
  const idx = users.findIndex((u) => (u.email || "").toLowerCase() === adminEmail.toLowerCase());

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  if (idx === -1) {
    users.unshift({
      id: "admin-1",
      email: adminEmail,
      passwordHash,
      role: "admin",
      createdAt: new Date().toISOString(),
    });
    writeUsers(users);
    console.log("✅ Admin created:", adminEmail, "/", adminPassword);
  } else {
    users[idx].passwordHash = passwordHash; // guarantee match
    users[idx].role = "admin";
    writeUsers(users);
    console.log("✅ Admin password reset:", adminEmail, "/", adminPassword);
  }
}

// ✅ Health check
app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "netguardx-backend" });
});

// ✅ LOGIN route
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: "Email and password required" });
  }

  const users = readUsers();
  const user = users.find((u) => (u.email || "").toLowerCase() === email.toLowerCase());
  if (!user) return res.status(401).json({ message: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: "8h" }
  );

  return res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role },
  });
});

// ✅ CREATE USER (admin only)
app.post("/api/users", authMiddleware, adminOnly, async (req, res) => {
  const { email, password, role } = req.body || {};
  if (!email || !password || !role) {
    return res.status(400).json({ message: "email, password, role required" });
  }

  const allowed = ["admin", "tester", "analyst"];
  if (!allowed.includes(role)) {
    return res.status(400).json({ message: "Invalid role" });
  }

  const users = readUsers();
  const exists = users.some((u) => (u.email || "").toLowerCase() === email.toLowerCase());
  if (exists) return res.status(409).json({ message: "User already exists" });

  const passwordHash = await bcrypt.hash(password, 10);

  const newUser = {
    id: `u-${Date.now()}`,
    email,
    passwordHash,
    role,
    createdAt: new Date().toISOString(),
  };

  users.unshift(newUser);
  writeUsers(users);

  return res.status(201).json({
    message: "User created",
    user: { id: newUser.id, email: newUser.email, role: newUser.role },
  });
});

const server = http.createServer(app);

// ✅ Socket.IO CORS (allow any localhost / any origin during dev)
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"],
    credentials: false,
  },
  transports: ["websocket", "polling"],
  pingTimeout: 20000,
  pingInterval: 25000,
});

io.on("connection", (socket) => {
  console.log("Frontend connected ✅", socket.id);

  socket.on("disconnect", (reason) => {
    console.log("Frontend disconnected ❌", socket.id, "| Reason:", reason);
  });
});

// ✅ Start traffic simulation (keep same)
startTrafficSimulation(io);

// ✅ Start server AFTER admin ensured
(async () => {
  await ensureAdminUser();

  server.listen(5000, () => {
    console.log("🚀 Server running on port 5000");
  });
})();