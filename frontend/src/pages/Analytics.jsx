
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

import {
  Activity,
  IndianRupee,
  Clock,
  RefreshCw,
  TrendingUp,
  Package,
  AlertTriangle,
  CheckCircle2,
  Hourglass,
} from "lucide-react";

import { getOutcomes } from "../services/api";

// Safely convert valid numeric values.
const numberValue = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

// Check whether an actual value has really been recorded.
const hasValue = (value) =>
  value !== null &&
  value !== undefined &&
  value !== "" &&
  Number.isFinite(Number(value));

// Currency formatting.
const currency = (value) =>
  `₹${numberValue(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

export default function Analytics() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = async () => {
    setLoading(true);

    try {
      const outcomes = await getOutcomes();
      setData(Array.isArray(outcomes) ? outcomes : []);
    } catch (error) {
      console.error("Analytics loading failed:", error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  // Separate completed outcomes from pending outcomes.
  const completedOutcomes = data.filter(
    (item) => hasValue(item.actual_days)
  );

  const pendingOutcomes = data.filter(
    (item) => !hasValue(item.actual_days)
  );

  // Sum only actual costs that have been recorded.
  const totalCost = data.reduce(
    (sum, item) =>
      sum +
      (hasValue(item.actual_cost)
        ? numberValue(item.actual_cost)
        : 0),
    0
  );

  // Count on-time and late deliveries only when actual days exist.
  const onTime = completedOutcomes.filter(
    (item) =>
      numberValue(item.actual_days) <=
      numberValue(item.predicted_days)
  ).length;

  const late = completedOutcomes.length - onTime;

  const onTimePercentage =
    completedOutcomes.length > 0
      ? ((onTime / completedOutcomes.length) * 100).toFixed(1)
      : "0.0";

  // KPI cards.
  const cards = [
    {
      label: "Decisions Executed",
      value: data.length,
      icon: Activity,
      style: "g1",
    },
    {
      label: "Recorded Actual Cost",
      value: currency(totalCost),
      icon: IndianRupee,
      style: "g2",
    },
    {
      label: "On-time / Better",
      value: `${onTime}/${completedOutcomes.length}`,
      icon: CheckCircle2,
      style: "g3",
    },
    {
      label: "Late Deliveries",
      value: late,
      icon: AlertTriangle,
      style: "g4",
    },
  ];

  // Preserve null actual costs for the chart.
  const chartData = data.map((item, index) => ({
    ...item,
    chartLabel: item.shipment_id || `Shipment ${index + 1}`,
    predicted_cost: numberValue(item.predicted_cost),
    actual_cost: hasValue(item.actual_cost)
      ? numberValue(item.actual_cost)
      : null,
  }));

  return (
    <>
      {/* Analytics Hero */}

      <motion.div
        className="analytics-hero"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div>
          <span className="analytics-eyebrow">
            PERFORMANCE INTELLIGENCE
          </span>

          <h1>Decision Outcomes</h1>

          <p>
            Track predicted versus actual shipment results,
            delivery performance, and operational costs.
          </p>
        </div>

        <div className="analytics-hero-icon">
          <TrendingUp size={35} />
        </div>
      </motion.div>

      {/* KPI Cards */}

      <div className="stats analytics-stats">
        {cards.map((card, index) => {
          const Icon = card.icon;

          return (
            <motion.div
              key={card.label}
              className={`stat ${card.style}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ y: -5 }}
            >
              <div className="stat-icon">
                <Icon size={22} />
              </div>

              <div>
                <b>{card.value}</b>
                <span>{card.label}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Performance Toolbar */}

      <div className="analytics-toolbar">
        <div>
          <h3>Performance Overview</h3>
          <p>Insights from executed shipment decisions</p>
        </div>

        <button
          className="btn ghost"
          onClick={loadAnalytics}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            className={loading ? "refresh-spinning" : ""}
          />

          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Loading */}

      {loading && (
        <div className="panel analytics-empty">
          <Activity size={28} />
          <h3>Loading analytics...</h3>
          <p className="sub">
            Fetching shipment decision outcomes.
          </p>
        </div>
      )}

      {/* Empty State */}

      {!loading && data.length === 0 && (
        <div className="panel analytics-empty">
          <Package size={35} />
          <h3>No decision outcomes yet</h3>
          <p className="sub">
            Execute a shipment recommendation to see predicted
            versus actual performance here.
          </p>
        </div>
      )}

      {/* Analytics Content */}

      {!loading && data.length > 0 && (
        <>
          {/* Cost Comparison Chart */}

          <motion.div
            className="panel analytics-chart"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="analytics-panel-heading">
              <div>
                <h3>Predicted vs Actual Cost</h3>
                <p className="sub">
                  Cost comparison for executed shipment decisions
                </p>
              </div>

              <span className="analytics-chart-icon">
                <IndianRupee size={19} />
              </span>
            </div>

            <ResponsiveContainer width="100%" height={340}>
              <BarChart
                data={chartData}
                margin={{
                  top: 20,
                  right: 20,
                  left: 10,
                  bottom: 55,
                }}
              >
                <CartesianGrid
                  strokeDasharray="4 4"
                  vertical={false}
                  stroke="#77718f"
                  opacity={0.25}
                />

                <XAxis
                  dataKey="chartLabel"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  height={75}
                  tick={{ fontSize: 10, fill: "#aaa5c4" }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  tickFormatter={(value) =>
                    `₹${Number(value).toLocaleString("en-IN")}`
                  }
                  tick={{ fontSize: 11, fill: "#aaa5c4" }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  formatter={(value, name) =>
                    value === null || value === undefined
                      ? ["Pending", name]
                      : [currency(value), name]
                  }
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #8c76cf",
                    background: "#211d49",
                    color: "#ffffff",
                    boxShadow: "0 8px 25px rgba(20,15,60,0.25)",
                  }}
                  labelStyle={{ color: "#ffffff" }}
                />

                <Legend />

                <Bar
                  dataKey="predicted_cost"
                  name="Predicted Cost"
                  fill="#a78bfa"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={45}
                />

                <Bar
                  dataKey="actual_cost"
                  name="Actual Cost"
                  fill="#20c5d9"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={45}
                  connectNulls={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </motion.div>

          {/* Delivery Comparison Table */}

          <motion.div
            className="panel analytics-table-panel"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
            <div className="analytics-panel-heading">
              <div>
                <h3>Delivery Time Comparison</h3>
                <p className="sub">
                  Predicted delivery time versus actual delivery time
                </p>
              </div>

              <span className="analytics-chart-icon">
                <Clock size={19} />
              </span>
            </div>

            <div className="analytics-table-wrap">
              <table className="analytics-table">
                <thead>
                  <tr>
                    <th>Shipment</th>
                    <th>Decision</th>
                    <th>Predicted</th>
                    <th>Actual</th>
                    <th>Result</th>
                  </tr>
                </thead>

                <tbody>
                  {data.map((item, index) => {
                    const predicted = numberValue(
                      item.predicted_days
                    );

                    const hasActual = hasValue(item.actual_days);

                    const actual = hasActual
                      ? numberValue(item.actual_days)
                      : null;

                    const isOnTime =
                      hasActual && actual <= predicted;

                    return (
                      <tr key={`${item.shipment_id}-${index}`}>
                        <td>
                          <strong>
                            #{item.shipment_id || "—"}
                          </strong>
                        </td>

                        <td>{item.decision || "—"}</td>

                        <td>{predicted.toFixed(2)} days</td>

                        <td>
                          {hasActual
                            ? `${actual.toFixed(2)} days`
                            : "Pending"}
                        </td>

                        <td>
                          {hasActual ? (
                            <span
                              className={`outcome-badge ${
                                isOnTime ? "success" : "danger"
                              }`}
                            >
                              {isOnTime
                                ? "On track"
                                : `+${(
                                    actual - predicted
                                  ).toFixed(2)}d late`}
                            </span>
                          ) : (
                            <span className="outcome-badge pending">
                              Awaiting actuals
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Outcome Summary */}

            <div className="analytics-summary">
              <div>
                <span className="summary-dot success-dot" />
                On-time / Better: <strong>{onTime}</strong>
              </div>

              <div>
                <span className="summary-dot danger-dot" />
                Late: <strong>{late}</strong>
              </div>

              <div>
                <span className="summary-dot" />
                On-time Rate: <strong>{onTimePercentage}%</strong>
              </div>

              <div className="pending-summary">
                <Hourglass size={14} />
                Pending Actuals: <strong>{pendingOutcomes.length}</strong>
              </div>

              <div>
                Completed Outcomes:{" "}
                <strong>{completedOutcomes.length}</strong>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </>
  );
}
