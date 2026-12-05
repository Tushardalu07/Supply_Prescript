
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import {
  ArrowLeft,
  Plane,
  Factory,
  CalendarClock,
  Rocket,
  CheckCircle2,
  Brain,
  AlertTriangle,
  Clock,
  Gauge,
  ShieldCheck,
  IndianRupee,
  Package,
  X,
  RefreshCw,
} from "lucide-react";

import {
  getRecommendations,
  executeDecision,
  getShipmentPrediction,
} from "../services/api";

const icons = {
  "Air Freight": Plane,
  "Secondary Supplier": Factory,
  "Delay Launch": CalendarClock,
};

const optionColors = {
  "Air Freight": "#0ea5e9",
  "Secondary Supplier": "#a855f7",
  "Delay Launch": "#f59e0b",
};

const riskColors = {
  Low: "#10b981",
  Medium: "#f59e0b",
  High: "#ef4444",
};

const safeNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const currency = (value) =>
  `₹${safeNumber(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

export default function ShipmentDetail() {
  const { id } = useParams();

  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);

  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");

  const [prediction, setPrediction] = useState(null);
  const [predictionLoading, setPredictionLoading] = useState(true);
  const [predictionError, setPredictionError] = useState("");

  useEffect(() => {
    let active = true;

    setOptionsLoading(true);
    setOptionsError("");
    setPredictionLoading(true);
    setPredictionError("");
    setOptions([]);
    setSelected(null);
    setPrediction(null);
    setDone(false);
    setConfirm(false);

    getRecommendations(id)
      .then((response) => {
        if (active) {
          setOptions(
            Array.isArray(response.options) ? response.options : []
          );
        }
      })
      .catch((error) => {
        if (active) {
          setOptionsError(
            error.response?.data?.detail ||
              "Unable to load shipment recommendations."
          );
        }
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });

    getShipmentPrediction(id)
      .then((response) => {
        if (active) {
          setPrediction(response.prediction || null);
        }
      })
      .catch((error) => {
        if (active) {
          setPredictionError(
            error.response?.data?.detail ||
              "Unable to load ML prediction."
          );
        }
      })
      .finally(() => {
        if (active) setPredictionLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const chosen = options.find((option) => option.id === selected);

  const run = async () => {
    if (!selected || loading) return;

    setLoading(true);

    try {
      const response = await executeDecision(id, selected);

      if (response.status === "success") {
        setDone(true);
      }
    } catch (error) {
      console.error("Decision execution failed:", error);

      alert(
        error.response?.data?.detail ||
          "Unable to execute decision."
      );
    } finally {
      setLoading(false);
    }
  };

  const risk = prediction?.risk_category || "Unavailable";
  const riskColor = riskColors[risk] || "#8991a8";
  const probability = safeNumber(prediction?.delay_probability);
  const percentage = Math.min(100, Math.max(0, probability * 100));

  return (
    <>
      {/* Page heading */}

      <div className="shipment-page-heading">
        <Link to="/" className="shipment-back">
          <ArrowLeft size={17} />
          Back to Dashboard
        </Link>

        <div className="shipment-heading-content">
          <div>
            <span className="shipment-eyebrow">
              SHIPMENT INTELLIGENCE
            </span>

            <h1>Shipment #{id}</h1>

            <p>
              AI-powered delay prediction and intelligent decision
              recommendations.
            </p>
          </div>

          <div className="shipment-id-icon">
            <Package size={30} />
          </div>
        </div>
      </div>

      {/* AI Prediction */}

      <motion.section
        className="panel prediction-panel"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="prediction-heading">
          <div className="prediction-title">
            <div className="prediction-brain-icon">
              <Brain size={23} />
            </div>

            <div>
              <h2>AI Shipment Delay Prediction</h2>
              <p className="sub">
                Production XGBoost model analysis
              </p>
            </div>
          </div>

          <span className="model-version">
            {prediction?.model_version || "XGBoost V2"}
          </span>
        </div>

        {predictionLoading ? (
          <div className="shipment-message">
            <RefreshCw className="refresh-spinning" size={22} />
            <p>Loading AI prediction...</p>
          </div>
        ) : prediction ? (
          <>
            <div className="risk-banner">
              <div
                className="risk-indicator"
                style={{
                  background: `${riskColor}18`,
                  color: riskColor,
                }}
              >
                <AlertTriangle size={23} />
              </div>

              <div className="risk-description">
                <span>Predicted Shipment Risk</span>
                <strong style={{ color: riskColor }}>
                  {risk} Risk
                </strong>
              </div>

              <span
                className="risk-status-pill"
                style={{
                  color: riskColor,
                  background: `${riskColor}18`,
                }}
              >
                {prediction.predicted_late_risk === 1
                  ? "Delay Expected"
                  : "No Delay Classified"}
              </span>
            </div>

            <div className="prediction-metrics">
              <div className="prediction-metric">
                <div className="prediction-metric-icon purple">
                  <Gauge size={20} />
                </div>

                <span>Delay Probability</span>
                <strong>{percentage.toFixed(2)}%</strong>
                <div className="prediction-progress">
                  <div
                    style={{
                      width: `${percentage}%`,
                      background: "linear-gradient(90deg, #6556dc, #bd60d3)",
                    }}
                  />
                </div>
              </div>

              <div className="prediction-metric">
                <div className="prediction-metric-icon orange">
                  <Clock size={20} />
                </div>

                <span>Expected Delay</span>
                <strong>
                  {safeNumber(
                    prediction.predicted_days_late
                  ).toFixed(2)}{" "}
                  days
                </strong>
                <small>Estimated late duration</small>
              </div>

              <div className="prediction-metric">
                <div className="prediction-metric-icon green">
                  <ShieldCheck size={20} />
                </div>

                <span>Prediction Status</span>
                <strong>
                  {prediction.predicted_late_risk === 1
                    ? "Late"
                    : "On Time"}
                </strong>
                <small>Model classification</small>
              </div>

              <div className="prediction-metric">
                <div className="prediction-metric-icon blue">
                  <Brain size={20} />
                </div>

                <span>Model Version</span>
                <strong className="model-name">
                  {prediction.model_version || "N/A"}
                </strong>
                <small>Prediction engine</small>
              </div>
            </div>

            <div className="prediction-footer">
              <span>
                Classification threshold:{" "}
                <strong>
                  {prediction.classification_threshold ?? "N/A"}
                </strong>
              </span>

              <span>Powered by XGBoost</span>
            </div>
          </>
        ) : (
          <div className="shipment-error">
            <AlertTriangle size={21} />
            <span>
              ML prediction unavailable: {predictionError}
            </span>
          </div>
        )}
      </motion.section>

      {/* Recommendations */}

      <div className="recommendation-heading">
        <div>
          <span className="shipment-eyebrow">
            OPTIMIZATION ENGINE
          </span>

          <h2>Recommended Decisions</h2>

          <p className="sub">
            Choose a feasible option balancing additional cost and
            delivery time.
          </p>
        </div>

        <span className="recommendation-count">
          {options.length} Options
        </span>
      </div>

      {optionsLoading && (
        <div className="panel shipment-message">
          <RefreshCw className="refresh-spinning" size={23} />
          <p>Loading recommendations...</p>
        </div>
      )}

      {!optionsLoading && optionsError && (
        <div className="panel shipment-error">
          <AlertTriangle size={22} />
          {optionsError}
        </div>
      )}

      {!optionsLoading && !optionsError && options.length === 0 && (
        <div className="panel shipment-message">
          <Package size={30} />
          <h3>No recommendations available</h3>
          <p className="sub">
            There are currently no feasible decision options for this
            shipment.
          </p>
        </div>
      )}

      {!optionsLoading && options.length > 0 && (
        <div className="options shipment-options">
          {options.map((option, index) => {
            const Icon = icons[option.type] || Rocket;
            const color = optionColors[option.type] || "#6366f1";
            const isSelected = selected === option.id;

            return (
              <motion.button
                type="button"
                key={option.id}
                className={`option shipment-option ${
                  isSelected ? "sel" : ""
                }`}
                style={{ "--o": color }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ y: -5 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => !done && setSelected(option.id)}
                disabled={done}
              >
                <div className="shipment-option-top">
                  <span className="tag">Recommended Option</span>

                  {isSelected && (
                    <CheckCircle2 size={21} color={color} />
                  )}
                </div>

                <div className="shipment-option-title">
                  <div className="o-icon">
                    <Icon size={23} />
                  </div>

                  <h3>{option.type}</h3>
                </div>

                <div className="row">
                  <span>
                    <IndianRupee size={15} />
                    Extra cost
                  </span>

                  <b>{currency(option.extra_cost)}</b>
                </div>

                <div className="row">
                  <span>
                    <Clock size={15} />
                    Delivery time
                  </span>

                  <b>
                    {safeNumber(option.delivery_days)}{" "}
                    {safeNumber(option.delivery_days) === 1
                      ? "day"
                      : "days"}
                  </b>
                </div>

                <div className="shipment-select-label">
                  {isSelected ? "Selected" : "Select this option"}
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Execute Decision */}

      <div className="shipment-execute-area">
        {done ? (
          <motion.div
            className="shipment-success-banner"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <CheckCircle2 size={23} />
            <div>
              <strong>Decision successfully executed!</strong>
              <span>{chosen?.type} saved for shipment #{id}.</span>
            </div>
          </motion.div>
        ) : (
          <button
            className="btn shipment-execute-btn"
            disabled={!selected || loading || optionsLoading}
            onClick={() => setConfirm(true)}
          >
            <Rocket size={18} />
            Execute Selected Decision
          </button>
        )}
      </div>

      {/* Confirmation Modal */}

      <AnimatePresence>
        {confirm && (
          <motion.div
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !loading && setConfirm(false)}
          >
            <motion.div
              className="modal shipment-modal"
              initial={{ scale: 0.9, y: 25 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(event) => event.stopPropagation()}
            >
              {done ? (
                <>
                  <CheckCircle2 size={58} color="#10b981" />

                  <h3>Decision Executed!</h3>

                  <p>
                    {chosen?.type} has been successfully saved for
                    shipment #{id}.
                  </p>

                  <div className="btns">
                    <Link to="/analytics" className="btn">
                      View Analytics
                    </Link>

                    <Link to="/" className="btn ghost">
                      Dashboard
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="modal-icon">
                    <Rocket size={27} />
                  </div>

                  <h3>Confirm Your Decision</h3>

                  <p>
                    Are you sure you want to execute{" "}
                    <strong>{chosen?.type}</strong> for shipment #{id}?
                  </p>

                  <div className="confirmation-details">
                    <div>
                      <span>Selected option</span>
                      <strong>{chosen?.type}</strong>
                    </div>

                    <div>
                      <span>Additional cost</span>
                      <strong>{currency(chosen?.extra_cost)}</strong>
                    </div>

                    <div>
                      <span>Delivery time</span>
                      <strong>
                        {safeNumber(chosen?.delivery_days)} days
                      </strong>
                    </div>
                  </div>

                  <div className="btns">
                    <button
                      className="btn ghost"
                      onClick={() => setConfirm(false)}
                      disabled={loading}
                    >
                      <X size={16} />
                      Cancel
                    </button>

                    <button
                      className="btn"
                      onClick={run}
                      disabled={loading}
                    >
                      <Rocket size={16} />
                      {loading ? "Executing..." : "Confirm Decision"}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
