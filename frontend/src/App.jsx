
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  useLocation,
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Truck,
  LayoutDashboard,
  BarChart3,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
} from "lucide-react";

import Dashboard from "./pages/Dashboard";
import ShipmentDetail from "./pages/ShipmentDetail";
import Analytics from "./pages/Analytics";

function Sidebar({ theme, setTheme }) {
  const [collapsed, setCollapsed] = useState(false);

  const links = [
    {
      to: "/",
      label: "Dashboard",
      icon: LayoutDashboard,
      end: true,
    },
    {
      to: "/analytics",
      label: "Analytics",
      icon: BarChart3,
    },
  ];

  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-brand">
        <div className="sidebar-logo">
          <Truck size={22} />
        </div>
        {!collapsed && (
          <div className="brand-text">
            <h2>SupplyPrescript</h2>
            <span>Smart Logistics AI</span>
          </div>
        )}
      </div>

      <div className="sidebar-section">
        {!collapsed && <p className="sidebar-label">WORKSPACE</p>}

        <nav className="sidebar-menu">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={collapsed ? label : ""}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={19} />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="sidebar-bottom">
        {!collapsed && (
          <div className="sidebar-ai">
            <Sparkles size={19} />
            <div>
              <strong>AI Engine</strong>
              <span>XGBoost V2 Active</span>
            </div>
            <span className="ai-status-dot" />
          </div>
        )}

        <button
          className="sidebar-action"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          title="Toggle theme"
        >
          {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
          {!collapsed && (
            <span>{theme === "light" ? "Dark Mode" : "Light Mode"}</span>
          )}
        </button>

        <button
          className="sidebar-action"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen size={19} />
          ) : (
            <PanelLeftClose size={19} />
          )}
          {!collapsed && <span>Collapse Sidebar</span>}
        </button>
      </div>
    </aside>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        className="container"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.25 }}
      >
        <Routes location={location}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/shipment/:id" element={<ShipmentDetail />} />
          <Route path="/analytics" element={<Analytics />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("theme") || "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  return (
    <BrowserRouter>
      <div className="app-layout">
        <div className="blobs">
          <div className="blob b1" />
          <div className="blob b2" />
          <div className="blob b3" />
          <div className="blob b4" />
        </div>

        <Sidebar theme={theme} setTheme={setTheme} />

        <main className="main-content">
          <header className="top-header">
            <div>
              <span className="header-eyebrow">
                SUPPLYPRESCRIPT / INTELLIGENCE
              </span>
              <h2>Logistics Command Center</h2>
            </div>

            <div className="header-status">
              <span className="header-status-dot" />
              System Dashboard
            </div>
          </header>

          <AnimatedRoutes />
        </main>
      </div>
    </BrowserRouter>
  );
}
