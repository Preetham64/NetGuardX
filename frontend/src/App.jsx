import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import TrafficAnalytics from "./pages/TrafficAnalytics";
import AlertsIncidents from "./pages/AlertsIncidents";
import AuditLogs from "./pages/AuditLogs";
import Login from "./pages/Login";
import AddUser from "./pages/AddUser";

function ProtectedLayout() {
  return (
    <div className="flex h-screen">
      <Sidebar />
      <div className="flex-1 overflow-y-auto">
        <Outlet />
      </div>
    </div>
  );
}

function AdminRoute({ children }) {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();
  if (!user || user.role !== "admin") {
    return <Navigate to="/" />;
  }
  return children;
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(localStorage.getItem("auth") === "true");

  useEffect(() => {
    const handleStorage = () => {
      setIsAuthenticated(localStorage.getItem("auth") === "true");
    };
    window.addEventListener("storage", handleStorage);
    const interval = setInterval(() => {
      setIsAuthenticated(localStorage.getItem("auth") === "true");
    }, 500);
    return () => {
      window.removeEventListener("storage", handleStorage);
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="bg-[#0b1220] min-h-screen text-white">
      <Routes>
        <Route path="/login" element={<Login />} />
        {isAuthenticated ? (
          <Route path="/*" element={<ProtectedLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="traffic" element={<TrafficAnalytics />} />
            <Route path="alerts" element={<AlertsIncidents />} />
            <Route path="logs" element={<AuditLogs />} />
            <Route
              path="add-user"
              element={
                <AdminRoute>
                  <AddUser />
                </AdminRoute>
              }
            />
          </Route>
        ) : (
          <Route path="/*" element={<Navigate to="/login" />} />
        )}
      </Routes>
    </div>
  );
}

export default App;
