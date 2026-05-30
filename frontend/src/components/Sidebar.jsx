import { Activity, AlertTriangle, FileText, LogOut, User } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

function Sidebar() {
  const navigate = useNavigate();

  // ✅ Read current logged-in user from localStorage
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();

  const displayName = user?.email ? user.email.split("@")[0] : "user";
  const displayRole =
    user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "User";

  const handleLogout = () => {
    // ✅ Clear everything
    localStorage.removeItem("auth");
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition ${
      isActive
        ? "bg-blue-600/20 text-blue-400"
        : "text-gray-300 hover:bg-slate-800"
    }`;

  return (
    <div className="w-64 min-h-screen bg-[#0b1220] border-r border-slate-800 flex flex-col justify-between">
      {/* TOP SECTION */}
      <div>
        {/* LOGO SECTION (EXACT LIKE LOGIN) */}
        <div className="flex items-center gap-4 px-6 py-6 border-b border-slate-800">
          <div className="relative">
            {/* outer glow */}
            <div className="absolute -inset-2 rounded-2xl bg-blue-600/20 blur-2xl opacity-70"></div>

            {/* main icon box */}
            <div
              className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-800/90 to-slate-900/90
                            border border-blue-500/30 shadow-2xl shadow-blue-900/40
                            flex items-center justify-center"
            >
              {/* Shield */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#60a5fa"
                strokeWidth="2.2"
                className="w-7 h-7"
              >
                <path d="M12 2l7 4v6c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6l7-4z" />
              </svg>

              {/* Lock */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#cfe8ff"
                strokeWidth="2.0"
                className="absolute w-4 h-4"
              >
                <rect x="7" y="11" width="10" height="7" rx="2" />
                <path d="M9 11V9a3 3 0 1 1 6 0v2" />
              </svg>
            </div>
          </div>

          <div>
            <h1 className="text-xl font-bold text-blue-400">NetGuardX</h1>
            <p className="text-xs text-gray-400">SOC Platform</p>
          </div>
        </div>

        {/* MENU */}
        <div className="mt-6 space-y-2 px-3">
          <NavLink to="/" className={linkClass}>
            <Activity size={18} />
            <span className="font-medium">Dashboard</span>
          </NavLink>

          <NavLink to="/traffic" className={linkClass}>
            <Activity size={18} />
            <span>Traffic Analytics</span>
          </NavLink>

          <NavLink to="/alerts" className={linkClass}>
            <AlertTriangle size={18} />
            <span>Alerts & Incidents</span>
          </NavLink>

          <NavLink to="/logs" className={linkClass}>
            <FileText size={18} />
            <span>Audit Logs</span>
          </NavLink>
        </div>
      </div>

      {/* BOTTOM SECTION */}
      <div className="border-t border-slate-800 p-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 bg-blue-600/20 rounded-full flex items-center justify-center">
            <User size={16} className="text-blue-400" />
          </div>
          <div>
            {/* ✅ Dynamic user info */}
            <p className="text-sm font-medium">{displayName}</p>
            <p className="text-xs text-gray-400">{displayRole}</p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 border border-slate-700 hover:bg-slate-800 rounded-lg py-2 text-sm text-gray-300 transition"
        >
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </div>
  );
}

export default Sidebar;