
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Package,
  Gauge,
  Clock,
  Building2,
  ArrowRight,
  RefreshCw
} from "lucide-react";

import {
  getAlerts,
  getShipmentPrediction
} from "../services/api";

const riskColors = {
  High: "var(--high)",
  Medium: "var(--medium)",
  Low: "var(--low)"
};

const days = (n) =>
  `${Number(n).toFixed(2)} ${Number(n) === 1 ? "day" : "days"}`;

export default function Dashboard() {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      const shipments = await getAlerts();

      const results = await Promise.all(
        (Array.isArray(shipments) ? shipments : []).map(async (shipment) => {
          try {
            const response = await getShipmentPrediction(shipment.shipment_id);
            const prediction = response?.prediction;

            if (!prediction) {
              return { ...shipment, prediction: null };
            }

            return { ...shipment, prediction };
          } catch {
            return { ...shipment, prediction: null };
          }
        })
      );

      setAlerts(results);
    } catch (err) {
      console.error("Dashboard loading failed:", err);
      setError("Unable to load shipments. Please check your backend connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const shown = alerts.filter((shipment) => {
    if (filter === "All") return true;

    return shipment.prediction?.risk_category === filter;
  });

  const high = alerts.filter(
    (s) => s.prediction?.risk_category === "High"
  ).length;

  const medium = alerts.filter(
    (s) => s.prediction?.risk_category === "Medium"
  ).length;

  const low = alerts.filter(
    (s) => s.prediction?.risk_category === "Low"
  ).length;

  const validPredictions = alerts.filter(
    (s) => typeof s.prediction?.delay_probability === "number"
  );

  const avg = validPredictions.length
    ? Math.round(
        validPredictions.reduce(
          (sum, s) => sum + s.prediction.delay_probability,
          0
        ) / validPredictions.length * 100
      )
    : null;

  const stats = [
    { label: "Total Shipments", value: alerts.length, icon: Package, g: "g1" },
    { label: "High Risk", value: high, icon: AlertTriangle, g: "g2" },
    { label: "Medium Risk", value: medium, icon: Clock, g: "g3" },
    { label: "Low Risk", value: low, icon: Gauge, g: "g1" }
  ];

  return (
    <>
      <div className="hero">
        <div>
          <h1>Shipment Intelligence Dashboard</h1>
          <p>
            Monitor shipment risks and actual AI-powered delay predictions.
          </p>
        </div>

        <div className="hero-pill">
          <span className="live-dot" />
          XGBoost V2 Monitoring
        </div>
      </div>

      <div className="stats">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            className={`stat ${stat.g}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08 }}
            whileHover={{ y: -4 }}
          >
            <div className="stat-icon">
              <stat.icon size={22} />
            </div>
            <div>
              <b>{stat.value}</b>
              <span>{stat.label}</span>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="panel">
        <div className="alert-top">
          <div>
            <h3>Shipment Delay Probability</h3>
            <p className="sub">
              Average of available actual model predictions: {avg === null ? "Unavailable" : `${avg}%`}
            </p>
          </div>

          <button className="btn ghost" onClick={loadDashboard} disabled={loading}>
            <RefreshCw size={16} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <p className="sub">
          Predictions are estimates from the production model, not guaranteed outcomes.
        </p>
      </div>

      <div className="filters">
        {["All", "High", "Medium", "Low"].map((item) => (
          <button
            key={item}
            className={`chip ${filter === item ? "on" : ""}`}
            onClick={() => setFilter(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {loading && (
        <div className="panel">
          Loading shipment predictions...
        </div>
      )}

      {!loading && error && (
        <div className="panel">
          <p className="bad">{error}</p>
          <button className="btn" onClick={loadDashboard}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && alerts.length === 0 && (
        <div className="panel">
          <Package size={30} />
          <h3>No shipments found</h3>
          <p className="sub">Create a shipment to start monitoring predictions.</p>
        </div>
      )}

      {!loading && !error && alerts.length > 0 && shown.length === 0 && (
        <div className="panel">
          No shipments found in the {filter} risk category.
        </div>
      )}

      <AnimatePresence mode="popLayout">
        {!loading && !error && shown.map((shipment, index) => {
          const prediction = shipment.prediction;
          const risk = prediction?.risk_category;
          const probability =
            typeof prediction?.delay_probability === "number"
              ? prediction.delay_probability
              : null;

          return (
            <motion.div
              key={shipment.shipment_id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ delay: index * 0.04 }}
            >
              <Link
                to={`/shipment/${shipment.shipment_id}`}
                className="alert"
                style={{ "--c": riskColors[risk] || "var(--muted)" }}
              >
                <div className="alert-top">
                  <h3>
                    Shipment #{shipment.shipment_id}
                  </h3>

                  <span className="badge">
                    {risk ? `${risk} Risk` : "Prediction Unavailable"}
                  </span>
                </div>

                <div className="meta">
                  <span>
                    <Building2 size={15} />
                    Shipment
                  </span>

                  <span>
                    <Clock size={15} />
                    {typeof prediction?.predicted_days_late === "number"
                      ? `Expected delay: ${days(prediction.predicted_days_late)}`
                      : "Delay estimate unavailable"}
                  </span>
                </div>

                <div className="bar-label">
                  <span>AI Delay Probability</span>
                  <b>
                    {probability === null
                      ? "Unavailable"
                      : `${(probability * 100).toFixed(2)}%`}
                  </b>
                </div>

                <div className="bar">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: probability === null
                        ? "0%"
                        : `${Math.min(100, Math.max(0, probability * 100))}%`
                    }}
                    transition={{ duration: 0.8 }}
                  />
                </div>

                <div className="go">
                  View prediction and recommendations
                  <ArrowRight size={16} />
                </div>
              </Link>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </>
  );
}
