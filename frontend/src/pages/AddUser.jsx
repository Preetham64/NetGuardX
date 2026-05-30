import React, { useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

export default function AddUser() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("analyst");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem("token");

  const createUser = async () => {
    setMsg("");
    if (!email || !password) {
      setMsg("Please enter email and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ email, password, role })
      });

      const data = await res.json();
      if (!res.ok) {
        setMsg(data.message || "Failed to create user");
        setLoading(false);
        return;
      }

      setMsg(`✅ User created: ${data.user.email} (${data.user.role})`);
      setEmail("");
      setPassword("");
      setRole("analyst");
    } catch (e) {
      setMsg("Server not reachable. Check backend running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: 24, color: "#e7eefc" }}>
      <h1 style={{ fontSize: 34, fontWeight: 800 }}>Add User</h1>
      <p style={{ opacity: 0.7, marginTop: 6 }}>
        Create a new SOC user with role access (admin / tester / analyst)
      </p>

      <div style={{
        marginTop: 18,
        maxWidth: 520,
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 14,
        padding: 16
      }}>
        <label style={{ display: "block", marginBottom: 6, opacity: 0.75 }}>Email</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="newuser@netguardx.com"
          style={{
            width: "100%",
            padding: 12,
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.10)",
            background: "rgba(255,255,255,0.04)",
            color: "#e7eefc",
            outline: "none",
            marginBottom: 14
          }}
        />

        <label style={{ display: "block", marginBottom: 6, opacity: 0.75 }}>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          style={{
            width: "100%",
            padding: 12,
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.10)",
            background: "rgba(255,255,255,0.04)",
            color: "#e7eefc",
            outline: "none",
            marginBottom: 14
          }}
        />

        <label style={{ display: "block", marginBottom: 6, opacity: 0.75 }}>Role</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          style={{
            width: "100%",
            padding: 12,
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.10)",
            background: "rgba(255,255,255,0.04)",
            color: "#e7eefc",
            outline: "none",
            marginBottom: 16
          }}
        >
          <option value="admin">admin</option>
          <option value="tester">tester</option>
          <option value="analyst">analyst</option>
        </select>

        <button
          onClick={createUser}
          disabled={loading}
          style={{
            width: "100%",
            padding: 12,
            borderRadius: 10,
            border: "1px solid rgba(95,171,255,0.35)",
            background: "linear-gradient(180deg, rgba(49,130,255,1), rgba(36,104,226,1))",
            color: "white",
            cursor: "pointer",
            fontWeight: 700
          }}
        >
          {loading ? "Creating..." : "Create a User"}
        </button>

        {msg && <div style={{ marginTop: 12, opacity: 0.9 }}>{msg}</div>}
      </div>
    </div>
  );
}