
import VoiceAssistant from "./VoiceAssistant";
import { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";
const INCIDENTS_URL = `${API_URL}/incidents`;

function App() {
  const [activePage, setActivePage] = useState("Overview");

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedIncidentId, setSelectedIncidentId] = useState("");
  const [investigation, setInvestigation] = useState(null);
  const [investigationLoading, setInvestigationLoading] = useState(false);
  const [investigationError, setInvestigationError] = useState("");

  const [recoveryPlan, setRecoveryPlan] = useState(null);
  const [recoveryPlanLoading, setRecoveryPlanLoading] = useState(false);
  const [recoveryPlanError, setRecoveryPlanError] = useState("");
  const [approver, setApprover] = useState("Beacon Admin");
  const [approvalStatus, setApprovalStatus] = useState("");
  const [recoveryActionLoading, setRecoveryActionLoading] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState("");

  const [recoveryHistory, setRecoveryHistory] = useState([]);
  const [recoveryHistoryLoading, setRecoveryHistoryLoading] = useState(false);
  const [recoveryHistoryError, setRecoveryHistoryError] = useState("");

  const [auditRecords, setAuditRecords] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditTypeFilter, setAuditTypeFilter] = useState("ALL");

  const navigation = [
    { name: "Overview", icon: "◫" },
    { name: "Incidents", icon: "⚠" },
    { name: "AI Investigation", icon: "✧" },
    { name: "Recovery", icon: "↻" },
    { name: "Audit History", icon: "▤" },
  ];

  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  function formatDate(timestamp) {
    if (!timestamp) return "Unknown";
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "Unknown";
    return date.toLocaleString();
  }

  function getSeverityClass(severity) {
    const value = String(severity || "").toUpperCase();

    if (["CRITICAL", "HIGH"].includes(value)) return "critical-text";
    if (["ERROR", "WARNING", "MEDIUM"].includes(value)) return "high-text";

    return "unknown-text";
  }

  function getEventColor(severity) {
    const value = String(severity || "").toUpperCase();

    if (value === "CRITICAL") return "#dc2626";
    if (value === "ERROR") return "#ea580c";
    if (value === "WARNING") return "#ca8a04";

    return "#64748b";
  }

  function getEventBackground(severity) {
    const value = String(severity || "").toUpperCase();

    if (value === "CRITICAL") return "#fef2f2";
    if (value === "ERROR") return "#fff7ed";
    if (value === "WARNING") return "#fefce8";

    return "#f1f5f9";
  }

  function getIncidentServices(incident) {
    if (!incident) return [];

    if (Array.isArray(incident.services) && incident.services.length) {
      return incident.services;
    }

    return incident.service ? [incident.service] : [];
  }

  function getSelectedIncidentServices() {
    const incident = incidents.find(
      (item) => item.incident_id === selectedIncidentId
    );

    return getIncidentServices(incident).join(", ") || "Unknown service";
  }

  function getIncidentDisplayName(incident) {
    const eventTypes = (incident.events || []).map((event) =>
      String(event.event || "").toUpperCase()
    );

    if (eventTypes.includes("CONNECTION_TIMEOUT")) return "Database connection timeout";
    if (eventTypes.includes("SLOW_RESPONSE")) return "Database performance degradation";
    if (eventTypes.includes("PAYMENT_FAILURE")) return "Payment service failure";
    if (eventTypes.includes("HIGH_MEMORY")) return "High memory consumption";
    if (eventTypes.includes("HIGH_CPU")) return "High CPU utilization";
    if (eventTypes.includes("HIGH_DISK")) return "High disk utilization";

    return incident.message || incident.service || "Incident";
  }

  async function readResponse(response) {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.detail || data.message || `Request failed: ${response.status}`
      );
    }

    return data;
  }

  function getAuditType(record) {
    const rawType = String(
      record.record_type ||
      record.type ||
      record.event_type ||
      record.category ||
      ""
    )
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

    if (rawType.includes("APPROVAL")) return "APPROVAL";

    if (rawType.includes("RECOVERY") || rawType.includes("EXECUTION")) {
      return "RECOVERY";
    }

    if (rawType.includes("INVESTIGATION") || rawType.includes("ANALYSIS")) {
      return "INVESTIGATION";
    }

    return rawType || "UNKNOWN";
  }

  // --------------------------------------------------
  // INCIDENTS
  // --------------------------------------------------

  async function fetchIncidents() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(INCIDENTS_URL);
      const data = await readResponse(response);

      if (!Array.isArray(data)) {
        throw new Error("Unexpected incident response from backend.");
      }

      const validEvents = data.filter(
        (item) =>
          item.event !== "string" &&
          item.service !== "string" &&
          item.message !== "string"
      );

      const grouped = {};

      validEvents.forEach((event) => {
        const id = event.incident_id;
        if (!id) return;

        if (!grouped[id]) {
          grouped[id] = {
            incident_id: id,
            service: event.service,
            services: [],
            events: [],
            severity: event.severity,
            message: event.message,
            timestamp: event.timestamp,
          };
        }

        grouped[id].events.push(event);

        if (event.service && !grouped[id].services.includes(event.service)) {
          grouped[id].services.push(event.service);
        }

        const severityRank = {
          CRITICAL: 4,
          ERROR: 3,
          WARNING: 2,
          INFO: 1,
        };

        if (
          (severityRank[event.severity] || 0) >
          (severityRank[grouped[id].severity] || 0)
        ) {
          grouped[id].severity = event.severity;
          grouped[id].message = event.message;
        }

        if (new Date(event.timestamp) > new Date(grouped[id].timestamp)) {
          grouped[id].timestamp = event.timestamp;
        }
      });

      const incidentList = Object.values(grouped).sort(
        (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
      );

      setIncidents(incidentList);
    } catch (err) {
      setError(err.message || "Unable to connect to Beacon backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchIncidents();
  }, []);

  useEffect(() => {
    if (incidents.length > 0) {
      const selectedStillExists = incidents.some(
        (incident) => incident.incident_id === selectedIncidentId
      );

      if (!selectedStillExists) {
        setSelectedIncidentId(incidents[0].incident_id);
        setInvestigation(null);
        setRecoveryPlan(null);
        setApprovalStatus("");
      }
    } else {
      setSelectedIncidentId("");
      setInvestigation(null);
      setRecoveryPlan(null);
      setApprovalStatus("");
    }
  }, [incidents, selectedIncidentId]);

  // --------------------------------------------------
  // AI INVESTIGATION
  // --------------------------------------------------

  async function fetchInvestigation() {
    if (!selectedIncidentId) {
      setInvestigationError("Please select an incident first.");
      return;
    }

    try {
      setInvestigationLoading(true);
      setInvestigationError("");
      setInvestigation(null);

      const response = await fetch(
        `${INCIDENTS_URL}/${selectedIncidentId}/investigation`
      );

      const data = await readResponse(response);

      setInvestigation(data);
      await fetchAuditHistory();
    } catch (err) {
      setInvestigationError(
        err.message || "Unable to generate investigation report."
      );
    } finally {
      setInvestigationLoading(false);
    }
  }

  // --------------------------------------------------
  // RECOVERY PLAN
  // --------------------------------------------------

  async function fetchRecoveryPlan() {
    if (!selectedIncidentId) {
      setRecoveryPlanError("Please select an incident first.");
      return;
    }

    try {
      setRecoveryPlanLoading(true);
      setRecoveryPlanError("");
      setRecoveryMessage("");
      setRecoveryPlan(null);
      setApprovalStatus("");

      const response = await fetch(
        `${API_URL}/recovery/${selectedIncidentId}/plan`
      );

      const data = await readResponse(response);
      setRecoveryPlan(data);
    } catch (err) {
      setRecoveryPlanError(
        err.message || "Unable to generate recovery plan."
      );
    } finally {
      setRecoveryPlanLoading(false);
    }
  }

  // --------------------------------------------------
  // APPROVAL
  // --------------------------------------------------

  async function submitRecoveryApproval(decision) {
    if (!selectedIncidentId || !recoveryPlan) {
      setRecoveryPlanError("Generate a recovery plan first.");
      return;
    }

    if (!approver.trim()) {
      setRecoveryPlanError("Please enter the approver's name.");
      return;
    }

    try {
      setRecoveryActionLoading(true);
      setRecoveryPlanError("");
      setRecoveryMessage("");

      const response = await fetch(
        `${API_URL}/recovery/${selectedIncidentId}/approval`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            decision,
            approver: approver.trim(),
          }),
        }
      );

      const data = await readResponse(response);

      setApprovalStatus(String(data.status || decision).toUpperCase());

      setRecoveryMessage(
        data.message || `Recovery ${decision.toLowerCase()} successfully.`
      );

      await fetchAuditHistory();
    } catch (err) {
      setRecoveryPlanError(
        err.message || "Unable to save recovery approval."
      );
    } finally {
      setRecoveryActionLoading(false);
    }
  }

  // --------------------------------------------------
  // EXECUTE RECOVERY SIMULATION
  // --------------------------------------------------

  async function executeRecovery() {
    if (!selectedIncidentId) return;

    if (approvalStatus !== "APPROVED") {
      setRecoveryPlanError("Approve the recovery plan before executing it.");
      return;
    }

    try {
      setRecoveryActionLoading(true);
      setRecoveryPlanError("");
      setRecoveryMessage("");

      const response = await fetch(
        `${API_URL}/recovery/${selectedIncidentId}/execute`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
          },
        }
      );

      const data = await readResponse(response);

      setRecoveryMessage(
        `${data.message || "Recovery simulation finished"} | Status: ${data.status || "UNKNOWN"
        } | Mode: ${data.execution_mode || "SIMULATION_ONLY"}`
      );

      await Promise.all([
        fetchRecoveryHistory(),
        fetchAuditHistory(),
      ]);
    } catch (err) {
      setRecoveryPlanError(
        err.message || "Unable to execute recovery simulation."
      );
    } finally {
      setRecoveryActionLoading(false);
    }
  }

  // --------------------------------------------------
  // RECOVERY HISTORY
  // --------------------------------------------------

  async function fetchRecoveryHistory() {
    try {
      setRecoveryHistoryLoading(true);
      setRecoveryHistoryError("");

      const response = await fetch(`${API_URL}/recovery/history`);
      const data = await readResponse(response);

      setRecoveryHistory(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      setRecoveryHistoryError(
        err.message || "Unable to load recovery history."
      );
    } finally {
      setRecoveryHistoryLoading(false);
    }
  }

  // --------------------------------------------------
  // AUDIT HISTORY
  // --------------------------------------------------

  async function fetchAuditHistory() {
    try {
      setAuditLoading(true);
      setAuditError("");

      const response = await fetch(`${API_URL}/audit/history`);
      const data = await readResponse(response);

      const records = Array.isArray(data)
        ? data
        : Array.isArray(data.records)
          ? data.records
          : [];

      setAuditRecords(
        records.map((record) => ({
          ...record,
          record_type: getAuditType(record),
        }))
      );
    } catch (err) {
      setAuditError(err.message || "Unable to load audit history.");
      setAuditRecords([]);
    } finally {
      setAuditLoading(false);
    }
  }

  useEffect(() => {
    if (activePage === "Overview" || activePage === "Recovery") {
      fetchRecoveryHistory();
    }

    if (activePage === "Audit History") {
      fetchAuditHistory();
    }
  }, [activePage]);

  // --------------------------------------------------
  // REFRESH ALL DATA - USED BY VOICE ASSISTANT
  // --------------------------------------------------

  function refreshAllData() {
    fetchIncidents();
    fetchRecoveryHistory();
    fetchAuditHistory();
  }

  // --------------------------------------------------
  // AUDIT FILTERING
  // --------------------------------------------------

  const filteredAuditRecords = useMemo(() => {
    const search = auditSearch.trim().toLowerCase();

    return auditRecords.filter((record) => {
      const type = getAuditType(record);

      const searchableText = [
        record.incident_id,
        record.action,
        record.details,
        record.status,
        record.approved_by,
        record.approver,
        record.risk,
        record.execution_mode,
        record.message,
        type,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesType =
        auditTypeFilter === "ALL" || type === auditTypeFilter;

      const matchesSearch =
        !search || searchableText.includes(search);

      return matchesType && matchesSearch;
    });
  }, [auditRecords, auditSearch, auditTypeFilter]);

  // --------------------------------------------------
  // ANALYTICS
  // --------------------------------------------------

  const criticalCount = incidents.filter(
    (incident) => incident.severity === "CRITICAL"
  ).length;

  const completedRecoveries = recoveryHistory.filter(
    (record) => record.status === "COMPLETED"
  ).length;

  const failedRecoveries = recoveryHistory.filter(
    (record) => record.status === "FAILED"
  ).length;

  const severityData = useMemo(() => {
    const order = ["CRITICAL", "ERROR", "WARNING", "INFO"];

    return order.map((severity) => ({
      label: severity,
      value: incidents.filter(
        (incident) => incident.severity === severity
      ).length,
      color:
        severity === "CRITICAL"
          ? "#dc2626"
          : severity === "ERROR"
            ? "#ea580c"
            : severity === "WARNING"
              ? "#eab308"
              : "#64748b",
    }));
  }, [incidents]);

  const serviceData = useMemo(() => {
    const counts = {};

    incidents.forEach((incident) => {
      getIncidentServices(incident).forEach((service) => {
        counts[service] = (counts[service] || 0) + 1;
      });
    });

    return Object.entries(counts)
      .map(([label, value]) => ({
        label,
        value,
        color: "#3b82f6",
      }))
      .sort((a, b) => b.value - a.value);
  }, [incidents]);

  const recoveryData = useMemo(() => {
    const completed = recoveryHistory.filter(
      (record) => record.status === "COMPLETED"
    ).length;

    const failed = recoveryHistory.filter(
      (record) => record.status === "FAILED"
    ).length;

    const other = recoveryHistory.length - completed - failed;

    return [
      { label: "Completed", value: completed, color: "#16a34a" },
      { label: "Failed", value: failed, color: "#dc2626" },
      { label: "Other", value: other, color: "#64748b" },
    ];
  }, [recoveryHistory]);

  const trendData = useMemo(() => {
    const days = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);

      const key = date.toLocaleDateString();

      const count = incidents.filter((incident) => {
        const incidentDate = new Date(incident.timestamp);

        return (
          !Number.isNaN(incidentDate.getTime()) &&
          incidentDate.toLocaleDateString() === key
        );
      }).length;

      days.push({
        label: date.toLocaleDateString(undefined, {
          weekday: "short",
          day: "numeric",
        }),
        value: count,
        color: "#6366f1",
      });
    }

    return days;
  }, [incidents]);

  const maxTrend = Math.max(
    1,
    ...trendData.map((item) => item.value)
  );

  // --------------------------------------------------
  // INCIDENT SELECTOR
  // --------------------------------------------------

  function IncidentSelector({ id, onChange }) {
    return (
      <select
        id={id}
        value={selectedIncidentId}
        onChange={(event) => onChange(event.target.value)}
        disabled={incidents.length === 0 || loading}
        style={{
          width: "100%",
          maxWidth: "650px",
          padding: "12px",
          borderRadius: "8px",
          fontSize: "13px",
        }}
      >
        {incidents.length === 0 ? (
          <option value="">No incidents available</option>
        ) : (
          incidents.map((incident) => (
            <option
              key={incident.incident_id}
              value={incident.incident_id}
            >
              {getIncidentDisplayName(incident)} — {incident.severity} (
              {incident.incident_id.slice(0, 8)})
            </option>
          ))
        )}
      </select>
    );
  }

  // --------------------------------------------------
  // MAIN UI
  // --------------------------------------------------

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">B</div>

          <div>
            <h2>
              BEACON<span>AI</span>
            </h2>
            <small>INTELLIGENT SRE PLATFORM</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {navigation.map((item) => (
            <button
              key={item.name}
              className={
                activePage === item.name
                  ? "nav-item active"
                  : "nav-item"
              }
              onClick={() => setActivePage(item.name)}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="online-dot"></div>
          <div>
            <strong>System Online</strong>
            <small>Backend connection monitored</small>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>{activePage}</strong>
          </div>

          <div className="top-right">
            <span className="environment">● LOCAL ENVIRONMENT</span>
            <div className="avatar">A</div>
          </div>
        </header>

        <section className="content">
          <div className="welcome">
            <div>
              <p className="eyebrow">AI-POWERED INCIDENT MANAGEMENT</p>

              <h1>
                {activePage === "Overview"
                  ? "System Overview"
                  : activePage}
              </h1>

              <p className="subtitle">
                Monitor, investigate and resolve incidents intelligently.
              </p>
            </div>

            <button
              className="refresh-button"
              onClick={refreshAllData}
              disabled={loading}
            >
              ↻ {loading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {error && (
            <div className="panel" style={{ marginBottom: "20px" }}>
              <strong>Backend connection error</strong>
              <p>{error}</p>
              <p>Check that your FastAPI server is running on port 8000.</p>
            </div>
          )}

          {/* OVERVIEW */}
          {activePage === "Overview" && (
            <>
              <div className="status-banner">
                <div className="status-symbol">✓</div>

                <div>
                  <strong>Beacon AI is operational</strong>
                  <p>
                    {error
                      ? "Waiting for backend connection."
                      : "Incident data is connected to the backend."}
                  </p>
                </div>

                <span className="live-label">● LIVE</span>
              </div>

              <div className="section-heading">
                <h2>Performance Overview</h2>
                <span>Live backend records</span>
              </div>

              <div className="stats-grid">
                <StatCard
                  title="Total Incidents"
                  value={loading ? "..." : incidents.length}
                  note="Grouped incident records"
                  icon="◫"
                />

                <StatCard
                  title="Critical Incidents"
                  value={loading ? "..." : criticalCount}
                  note="Require attention"
                  icon="⚠"
                />

                <StatCard
                  title="Recoveries Completed"
                  value={recoveryHistoryLoading ? "..." : completedRecoveries}
                  note="From recovery history"
                  icon="✓"
                />

                <StatCard
                  title="Failed Recoveries"
                  value={recoveryHistoryLoading ? "..." : failedRecoveries}
                  note="From recovery history"
                  icon="↻"
                />
              </div>

              <div className="dashboard-grid">
                <div className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent Incidents</h2>
                      <p>Latest recorded incident activity</p>
                    </div>

                    <button onClick={() => setActivePage("Incidents")}>
                      View all →
                    </button>
                  </div>

                  {loading ? (
                    <p>Loading incidents...</p>
                  ) : incidents.length === 0 ? (
                    <p>No incidents found.</p>
                  ) : (
                    incidents.slice(0, 5).map((incident) => (
                      <div className="incident-row" key={incident.incident_id}>
                        <div
                          className={`incident-indicator ${incident.severity === "CRITICAL"
                            ? "critical"
                            : incident.severity === "WARNING"
                              ? "warning"
                              : "neutral"
                            }`}
                        />

                        <div className="incident-info">
                          <strong>{getIncidentDisplayName(incident)}</strong>
                          <small>
                            {getIncidentServices(incident).join(", ") ||
                              "Unknown service"}
                          </small>
                        </div>

                        <span
                          className={`severity ${getSeverityClass(
                            incident.severity
                          )}`}
                        >
                          {incident.severity}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="panel ai-panel">
                  <div className="ai-icon">✧</div>
                  <p className="eyebrow">BEACON INTELLIGENCE</p>
                  <h2>AI Investigation Engine</h2>

                  <p className="ai-description">
                    Analyze incident logs, identify root causes and recommend
                    recovery actions with human approval.
                  </p>

                  <div className="ai-feature">✓ Structured investigation reports</div>
                  <div className="ai-feature">✓ Root cause identification</div>
                  <div className="ai-feature">✓ Event correlation</div>
                  <div className="ai-feature">✓ Human-approved recovery</div>

                  <button onClick={() => setActivePage("AI Investigation")}>
                    Explore investigation →
                  </button>
                </div>
              </div>

              <div className="section-heading">
                <h2>Incident Analytics</h2>
                <span>Calculated from backend records</span>
              </div>

              <div className="charts-grid">
                <ChartCard
                  title="Incident Severity Distribution"
                  subtitle="Number of incidents in each severity category"
                  data={severityData}
                />

                <ChartCard
                  title="Incidents by Service"
                  subtitle="Incidents counted against every affected service"
                  data={serviceData}
                />

                <ChartCard
                  title="Seven-Day Incident Activity"
                  subtitle="Recorded incidents per day; zeroes mean no matching records"
                  data={trendData}
                  maxValue={maxTrend}
                />

                <ChartCard
                  title="Recovery Outcomes"
                  subtitle="Execution records grouped by reported status"
                  data={recoveryData}
                />
              </div>

              <div className="panel recovery-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Recovery Activity</h2>
                    <p>Simulated recovery execution overview</p>
                  </div>

                  <button onClick={() => setActivePage("Recovery")}>
                    View recovery →
                  </button>
                </div>

                <div className="recovery-stats">
                  <div>
                    <strong>{completedRecoveries}</strong>
                    <span>Successful simulations</span>
                  </div>

                  <div>
                    <strong>{failedRecoveries}</strong>
                    <span>Failed simulations</span>
                  </div>

                  <div>
                    <strong>2</strong>
                    <span>Maximum retry attempts</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* INCIDENTS */}
          {activePage === "Incidents" && (
            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>All Incidents</h2>
                  <p>Live records retrieved from PostgreSQL</p>
                </div>

                <span>{incidents.length} incidents</span>
              </div>

              {loading ? (
                <p>Loading incidents...</p>
              ) : incidents.length === 0 ? (
                <p>No incidents available.</p>
              ) : (
                incidents.map((incident) => (
                  <div className="incident-row" key={incident.incident_id}>
                    <div
                      className={`incident-indicator ${incident.severity === "CRITICAL"
                        ? "critical"
                        : incident.severity === "WARNING"
                          ? "warning"
                          : "neutral"
                        }`}
                    />

                    <div className="incident-info">
                      <strong>{getIncidentDisplayName(incident)}</strong>

                      <small>
                        Services: {getIncidentServices(incident).join(", ") ||
                          "Unknown service"}{" "}
                        · {incident.events.length}{" "}
                        {incident.events.length === 1 ? "event" : "events"}
                      </small>

                      <small>ID: {incident.incident_id}</small>
                      <small>{formatDate(incident.timestamp)}</small>
                    </div>

                    <span
                      className={`severity ${getSeverityClass(
                        incident.severity
                      )}`}
                    >
                      {incident.severity}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {/* AI INVESTIGATION */}
          {activePage === "AI Investigation" && (
            <div>
              <div className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>AI Investigation Engine</h2>
                    <p>
                      Select an incident to identify its root cause and examine
                      the supporting evidence.
                    </p>
                  </div>

                  <span className="live-label">● CONNECTED</span>
                </div>

                <div style={{ marginTop: "20px" }}>
                  <label
                    htmlFor="incident-select"
                    style={{
                      display: "block",
                      marginBottom: "10px",
                      fontWeight: "600",
                    }}
                  >
                    Select Incident
                  </label>

                  <IncidentSelector
                    id="incident-select"
                    onChange={(value) => {
                      setSelectedIncidentId(value);
                      setInvestigation(null);
                      setInvestigationError("");
                    }}
                  />

                  <div style={{ marginTop: "16px" }}>
                    <button
                      onClick={fetchInvestigation}
                      disabled={!selectedIncidentId || investigationLoading}
                    >
                      {investigationLoading
                        ? "Analyzing incident..."
                        : "✧ Run AI Investigation"}
                    </button>
                  </div>
                </div>
              </div>

              {investigationError && (
                <div className="panel" style={{ marginTop: "20px" }}>
                  <strong>Investigation Error</strong>
                  <p>{investigationError}</p>
                </div>
              )}

              {investigationLoading && (
                <div className="panel" style={{ marginTop: "20px" }}>
                  <p>
                    Analyzing incident events and identifying root cause...
                  </p>
                </div>
              )}

              {investigation && (
                <>
                  <div className="panel" style={{ marginTop: "20px" }}>
                    <div className="panel-heading">
                      <div>
                        <h2>Investigation Report</h2>
                        <p>Incident ID: {investigation.incident_id}</p>
                      </div>

                      <span className="live-label">● ANALYZED</span>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(180px, 1fr))",
                        gap: "16px",
                        marginTop: "20px",
                      }}
                    >
                      <ReportCard
                        title="Total Events"
                        value={investigation.total_events ?? "—"}
                      />

                      <ReportCard
                        title="Affected Services"
                        value={getSelectedIncidentServices()}
                      />

                      <ReportCard
                        title="Root Cause"
                        value={investigation.root_cause ?? "—"}
                      />
                    </div>
                  </div>

                  <div className="panel" style={{ marginTop: "20px" }}>
                    <h2>1. What Happened?</h2>

                    <p style={{ marginTop: "12px", lineHeight: "1.7" }}>
                      {investigation.what_happened || "Not available."}
                    </p>

                    <h2 style={{ marginTop: "24px" }}>
                      2. Root Cause Analysis
                    </h2>

                    <p style={{ marginTop: "12px", lineHeight: "1.7" }}>
                      {investigation.root_cause || "Not available."}
                    </p>

                    <div
                      style={{
                        marginTop: "16px",
                        padding: "18px",
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        borderRadius: "10px",
                        color: "#1e3a8a",
                      }}
                    >
                      <strong style={{ color: "#1d4ed8" }}>
                        ✧ Detailed Root Cause Explanation
                      </strong>

                      <p
                        style={{
                          marginTop: "10px",
                          lineHeight: "1.8",
                          color: "#1e3a8a",
                        }}
                      >
                        {investigation.root_cause_explanation ||
                          "No detailed explanation is available."}
                      </p>
                    </div>

                    <h2 style={{ marginTop: "24px" }}>3. Evidence Found</h2>

                    <p
                      className="light-surface"
                      style={{
                        marginTop: "12px",
                        padding: "14px",
                        background: "#f1f5f9",
                        borderRadius: "8px",
                        lineHeight: "1.6",
                      }}
                    >
                      {investigation.evidence || "Not available."}
                    </p>

                    <h2 style={{ marginTop: "24px" }}>
                      4. Recommended Action
                    </h2>

                    <p
                      className="light-surface"
                      style={{
                        marginTop: "12px",
                        padding: "14px",
                        background: "#eff6ff",
                        borderRadius: "8px",
                        lineHeight: "1.6",
                      }}
                    >
                      {investigation.recommended_action || "Not available."}
                    </p>
                  </div>

                  {/* EVENT CORRELATION */}
                  <div className="panel" style={{ marginTop: "20px" }}>
                    <div className="panel-heading">
                      <div>
                        <h2>5. Event Correlation Analysis</h2>
                        <p>How the detected events relate to one another</p>
                      </div>

                      <span className="live-label">
                        {Array.isArray(investigation.event_correlation)
                          ? investigation.event_correlation.length
                          : 0}{" "}
                        EVENTS
                      </span>
                    </div>

                    {Array.isArray(investigation.event_correlation) &&
                      investigation.event_correlation.length > 0 ? (
                      <div style={{ marginTop: "24px" }}>
                        {investigation.event_correlation.map((event, index) => (
                          <div
                            key={`${event.event || "event"}-${index}`}
                            style={{ position: "relative" }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: "14px",
                                alignItems: "stretch",
                              }}
                            >
                              <div
                                style={{
                                  minWidth: "38px",
                                  height: "38px",
                                  borderRadius: "50%",
                                  background: getEventColor(event.severity),
                                  color: "white",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontWeight: "700",
                                }}
                              >
                                {index + 1}
                              </div>

                              <div
                                style={{
                                  flex: 1,
                                  padding: "16px",
                                  marginBottom: "12px",
                                  borderRadius: "10px",
                                  border: "1px solid #e2e8f0",
                                  background: getEventBackground(event.severity),
                                  color: "#172033",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "10px",
                                    flexWrap: "wrap",
                                  }}
                                >
                                  <strong>{event.event}</strong>

                                  <span
                                    style={{
                                      color: getEventColor(event.severity),
                                      fontWeight: "700",
                                      fontSize: "12px",
                                    }}
                                  >
                                    {event.severity}
                                  </span>
                                </div>

                                <p
                                  style={{
                                    marginTop: "8px",
                                    fontWeight: "600",
                                    color: "#172033",
                                  }}
                                >
                                  {event.message}
                                </p>

                                <p
                                  style={{
                                    marginTop: "8px",
                                    lineHeight: "1.7",
                                    color: "#475569",
                                  }}
                                >
                                  {event.explanation}
                                </p>

                                <small
                                  style={{
                                    display: "block",
                                    marginTop: "10px",
                                    color: "#64748b",
                                  }}
                                >
                                  Service: {event.service}
                                </small>
                              </div>
                            </div>

                            {index <
                              investigation.event_correlation.length - 1 && (
                                <div
                                  style={{
                                    marginLeft: "17px",
                                    marginTop: "-8px",
                                    marginBottom: "8px",
                                    color: "#64748b",
                                    fontSize: "22px",
                                  }}
                                >
                                  ↓
                                </div>
                              )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ marginTop: "16px" }}>
                        No event correlation data is available.
                      </p>
                    )}

                    <div
                      style={{
                        marginTop: "12px",
                        padding: "14px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        color: "#475569",
                        fontSize: "13px",
                        lineHeight: "1.6",
                      }}
                    >
                      Note: Event relationships are generated using configured
                      rule-based correlation logic. They represent the system's
                      inferred sequence, not independently verified causation.
                    </div>
                  </div>

                  {/* EVENT TIMELINE */}
                  <div className="panel" style={{ marginTop: "20px" }}>
                    <div className="panel-heading">
                      <div>
                        <h2>6. Incident Event Timeline</h2>
                        <p>All events associated with this incident</p>
                      </div>

                      <span>
                        {Array.isArray(investigation.events)
                          ? investigation.events.length
                          : 0}{" "}
                        events
                      </span>
                    </div>

                    {Array.isArray(investigation.events) &&
                      investigation.events.length > 0 ? (
                      investigation.events.map((event, index) => (
                        <div
                          key={
                            event.event_id ||
                            `${event.event}-${event.timestamp}-${index}`
                          }
                          style={{
                            padding: "16px 0",
                            borderBottom: "1px solid #e2e8f0",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: "12px",
                              flexWrap: "wrap",
                            }}
                          >
                            <strong>{event.event}</strong>

                            <span
                              style={{
                                color: getEventColor(
                                  event.level || event.severity
                                ),
                                fontWeight: "700",
                              }}
                            >
                              {event.level || event.severity}
                            </span>
                          </div>

                          <p style={{ marginTop: "8px" }}>{event.message}</p>

                          <small>
                            Service: {event.service} ·{" "}
                            {formatDate(event.timestamp)}
                          </small>
                        </div>
                      ))
                    ) : (
                      <p>No timeline events are available.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* RECOVERY */}
          {activePage === "Recovery" && (
            <div>
              <div className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Recovery Management</h2>
                    <p>
                      Generate a recovery plan, obtain human approval and
                      execute a recovery simulation.
                    </p>
                  </div>

                  <span className="live-label">● SIMULATION ONLY</span>
                </div>

                <div style={{ marginTop: "20px" }}>
                  <label
                    htmlFor="recovery-incident-select"
                    style={{
                      display: "block",
                      marginBottom: "10px",
                      fontWeight: "600",
                    }}
                  >
                    Select Incident
                  </label>

                  <IncidentSelector
                    id="recovery-incident-select"
                    onChange={(value) => {
                      setSelectedIncidentId(value);
                      setRecoveryPlan(null);
                      setApprovalStatus("");
                      setRecoveryPlanError("");
                      setRecoveryMessage("");
                    }}
                  />

                  <div style={{ marginTop: "16px" }}>
                    <button
                      onClick={fetchRecoveryPlan}
                      disabled={!selectedIncidentId || recoveryPlanLoading}
                    >
                      {recoveryPlanLoading
                        ? "Generating plan..."
                        : "Generate Recovery Plan"}
                    </button>
                  </div>
                </div>

                {recoveryPlanError && (
                  <p
                    role="alert"
                    style={{
                      marginTop: "16px",
                      color: "#b91c1c",
                    }}
                  >
                    {recoveryPlanError}
                  </p>
                )}

                {recoveryMessage && (
                  <p
                    style={{
                      marginTop: "16px",
                      padding: "12px",
                      borderRadius: "8px",
                      background: "#ecfdf5",
                      color: "#166534",
                    }}
                  >
                    {recoveryMessage}
                  </p>
                )}

                {recoveryPlan && (
                  <div
                    className="light-surface"
                    style={{
                      marginTop: "22px",
                      padding: "20px",
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      background: "#f8fafc",
                      color: "#172033",
                    }}
                  >
                    <h3>Recommended Recovery Plan</h3>

                    <InfoLine label="Incident ID" value={recoveryPlan.incident_id} />
                    <InfoLine label="Total Events" value={recoveryPlan.total_events ?? "—"} />
                    <InfoLine label="Root Cause" value={recoveryPlan.root_cause || "—"} />
                    <InfoLine label="Affected Services" value={getSelectedIncidentServices()} />
                    <InfoLine label="Recommended Action" value={recoveryPlan.action || "—"} />
                    <InfoLine
                      label="Risk Level"
                      value={recoveryPlan.risk || "—"}
                      valueClass={getSeverityClass(recoveryPlan.risk)}
                    />
                    <InfoLine label="Description" value={recoveryPlan.description || "—"} />
                    <InfoLine
                      label="Approval Required"
                      value={recoveryPlan.approval_required ? "Yes" : "No"}
                    />
                    <InfoLine
                      label="Execution Mode"
                      value={recoveryPlan.execution_mode || "SIMULATION_ONLY"}
                    />

                    <div style={{ marginTop: "20px", maxWidth: "420px" }}>
                      <label
                        htmlFor="recovery-approver"
                        style={{
                          display: "block",
                          marginBottom: "8px",
                          fontWeight: "600",
                        }}
                      >
                        Approver Name
                      </label>

                      <input
                        id="recovery-approver"
                        type="text"
                        value={approver}
                        onChange={(event) => setApprover(event.target.value)}
                        placeholder="Enter approver name"
                        style={{
                          width: "100%",
                          padding: "11px",
                          borderRadius: "8px",
                        }}
                      />
                    </div>

                    {approvalStatus && (
                      <p style={{ marginTop: "14px", color: "#172033" }}>
                        <strong>Current Decision:</strong> {approvalStatus}
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        gap: "10px",
                        flexWrap: "wrap",
                        marginTop: "18px",
                      }}
                    >
                      <button
                        onClick={() => submitRecoveryApproval("APPROVED")}
                        disabled={
                          recoveryActionLoading ||
                          recoveryPlan.risk === "UNKNOWN"
                        }
                      >
                        {recoveryActionLoading
                          ? "Please wait..."
                          : "Approve Recovery"}
                      </button>

                      <button
                        onClick={() => submitRecoveryApproval("REJECTED")}
                        disabled={recoveryActionLoading}
                        style={{ background: "#b91c1c" }}
                      >
                        Reject Recovery
                      </button>

                      <button
                        onClick={executeRecovery}
                        disabled={
                          recoveryActionLoading ||
                          approvalStatus !== "APPROVED"
                        }
                        style={{ background: "#15803d" }}
                      >
                        Execute Approved Simulation
                      </button>
                    </div>

                    {recoveryPlan.risk === "UNKNOWN" && (
                      <p
                        style={{
                          marginTop: "12px",
                          color: "#b91c1c",
                        }}
                      >
                        This recovery plan has UNKNOWN risk. The backend does
                        not allow it to be approved.
                      </p>
                    )}

                    <p
                      style={{
                        marginTop: "14px",
                        color: "#475569",
                        fontSize: "12px",
                        lineHeight: "1.6",
                      }}
                    >
                      Safety: Recovery execution is simulation-only. It does
                      not modify real infrastructure. Execution requires
                      approval.
                    </p>
                  </div>
                )}
              </div>

              {/* RECOVERY HISTORY */}
              <div className="panel" style={{ marginTop: "20px" }}>
                <div className="panel-heading">
                  <div>
                    <h2>Recovery History</h2>
                    <p>Previously recorded recovery executions</p>
                  </div>

                  <button
                    onClick={fetchRecoveryHistory}
                    disabled={recoveryHistoryLoading}
                  >
                    {recoveryHistoryLoading ? "Refreshing..." : "↻ Refresh"}
                  </button>
                </div>

                {recoveryHistoryError && (
                  <p role="alert" style={{ color: "#b91c1c" }}>
                    {recoveryHistoryError}
                  </p>
                )}

                {recoveryHistoryLoading ? (
                  <p>Loading recovery history...</p>
                ) : recoveryHistory.length === 0 ? (
                  <p>No recovery records found.</p>
                ) : (
                  recoveryHistory.map((record, index) => (
                    <div
                      key={`${record.incident_id}-${record.timestamp || index}`}
                      style={{
                        padding: "16px 0",
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "12px",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong>{record.action || "Recovery action"}</strong>

                        <span
                          className={
                            record.status === "COMPLETED"
                              ? "critical-text"
                              : "high-text"
                          }
                        >
                          {record.status || "UNKNOWN"}
                        </span>
                      </div>

                      <small style={{ display: "block", marginTop: "7px" }}>
                        Incident ID: {record.incident_id || "—"}
                      </small>

                      <small style={{ display: "block", marginTop: "5px" }}>
                        Attempts: {record.attempts ?? "—"} /{" "}
                        {record.max_attempts ?? "—"}
                      </small>

                      <small style={{ display: "block", marginTop: "5px" }}>
                        Execution Mode: {record.execution_mode || "—"}
                      </small>

                      <small style={{ display: "block", marginTop: "5px" }}>
                        {formatDate(record.timestamp)}
                      </small>

                      {Array.isArray(record.attempt_history) &&
                        record.attempt_history.length > 0 && (
                          <details style={{ marginTop: "10px" }}>
                            <summary style={{ cursor: "pointer" }}>
                              View attempt details
                            </summary>

                            {record.attempt_history.map(
                              (attempt, attemptIndex) => (
                                <div
                                  key={attemptIndex}
                                  style={{
                                    marginTop: "10px",
                                    padding: "10px",
                                    background: "#f8fafc",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "8px",
                                    color: "#172033",
                                  }}
                                >
                                  <strong>Attempt {attemptIndex + 1}</strong>
                                  <p>Status: {attempt.status || "—"}</p>
                                  <p>{attempt.message || ""}</p>
                                </div>
                              )
                            )}
                          </details>
                        )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* AUDIT HISTORY */}
          {activePage === "Audit History" && (
            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Audit History</h2>
                  <p>
                    Chronological record of investigations, approvals and
                    recovery executions.
                  </p>
                </div>

                <button onClick={fetchAuditHistory} disabled={auditLoading}>
                  {auditLoading ? "Refreshing..." : "↻ Refresh"}
                </button>
              </div>

              {auditError && (
                <p
                  role="alert"
                  style={{
                    color: "#b91c1c",
                    marginTop: "15px",
                  }}
                >
                  {auditError}
                </p>
              )}

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginTop: "20px",
                  marginBottom: "16px",
                }}
              >
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(event) => setAuditSearch(event.target.value)}
                  placeholder="Search incident ID, action, approver..."
                  aria-label="Search audit history"
                  style={{
                    flex: "1",
                    minWidth: "220px",
                    padding: "12px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    fontSize: "13px",
                  }}
                />

                <select
                  value={auditTypeFilter}
                  onChange={(event) => setAuditTypeFilter(event.target.value)}
                  aria-label="Filter audit records by type"
                  style={{
                    minWidth: "180px",
                    padding: "12px",
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    fontSize: "13px",
                    background: "white",
                    color: "#172033",
                  }}
                >
                  <option value="ALL">All Types</option>
                  <option value="INVESTIGATION">Investigation</option>
                  <option value="APPROVAL">Approval</option>
                  <option value="RECOVERY">Recovery</option>
                </select>

                <button
                  onClick={() => {
                    setAuditSearch("");
                    setAuditTypeFilter("ALL");
                  }}
                  disabled={!auditSearch && auditTypeFilter === "ALL"}
                  style={{
                    background: "#e2e8f0",
                    color: "#172033",
                  }}
                >
                  Clear Filters
                </button>
              </div>

              <div
                style={{
                  marginBottom: "14px",
                  color: "#64748b",
                  fontSize: "13px",
                }}
              >
                Showing <strong>{filteredAuditRecords.length}</strong> of{" "}
                <strong>{auditRecords.length}</strong> records
              </div>

              {auditLoading ? (
                <p>Loading audit records...</p>
              ) : filteredAuditRecords.length === 0 ? (
                <div
                  style={{
                    padding: "30px 16px",
                    textAlign: "center",
                    background: "#f8fafc",
                    borderRadius: "8px",
                    color: "#64748b",
                  }}
                >
                  <h3 style={{ color: "#334155" }}>
                    No matching audit records
                  </h3>

                  <p style={{ marginTop: "8px" }}>
                    Try another filter or clear the filters to see all
                    available records.
                  </p>
                </div>
              ) : (
                <div style={{ overflowX: "auto", marginTop: "16px" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      textAlign: "left",
                      minWidth: "760px",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f1f5f9" }}>
                        {[
                          "Time",
                          "Type",
                          "Incident ID",
                          "Action",
                          "Status",
                          "Details",
                        ].map((heading) => (
                          <th
                            key={heading}
                            style={{
                              padding: "12px",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {filteredAuditRecords.map((record, index) => {
                        const type = getAuditType(record);

                        const status = String(
                          record.status || "UNKNOWN"
                        ).toUpperCase();

                        const statusColor =
                          status === "COMPLETED" || status === "APPROVED"
                            ? "#15803d"
                            : status === "FAILED" || status === "REJECTED"
                              ? "#b91c1c"
                              : "#475569";

                        let details = "—";

                        if (type === "APPROVAL") {
                          details = [
                            `Approver: ${record.approved_by || record.approver || "—"
                            }`,
                            `Risk: ${record.risk || "—"}`,
                          ].join(" | ");
                        } else if (type === "RECOVERY") {
                          details = [
                            `Attempts: ${record.attempts ?? "—"}`,
                            `Mode: ${record.execution_mode || "—"}`,
                          ].join(" | ");
                        } else if (type === "INVESTIGATION") {
                          details =
                            record.details ||
                            record.message ||
                            "Investigation recorded";
                        } else {
                          details =
                            record.details ||
                            record.message ||
                            "Audit event recorded";
                        }

                        return (
                          <tr
                            key={
                              record.id ||
                              `${type}-${record.incident_id || "unknown"}-${record.timestamp || index
                              }-${index}`
                            }
                          >
                            <td
                              style={{
                                padding: "12px",
                                borderBottom: "1px solid #e2e8f0",
                                whiteSpace: "nowrap",
                                fontSize: "13px",
                              }}
                            >
                              {formatDate(record.timestamp)}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderBottom: "1px solid #e2e8f0",
                                fontWeight: "600",
                                fontSize: "12px",
                              }}
                            >
                              {type}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderBottom: "1px solid #e2e8f0",
                                fontSize: "12px",
                                overflowWrap: "anywhere",
                                minWidth: "180px",
                              }}
                            >
                              {record.incident_id || "—"}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderBottom: "1px solid #e2e8f0",
                                minWidth: "180px",
                              }}
                            >
                              {record.action || "—"}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderBottom: "1px solid #e2e8f0",
                                fontWeight: "700",
                                color: statusColor,
                              }}
                            >
                              {status}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderBottom: "1px solid #e2e8f0",
                                minWidth: "200px",
                                fontSize: "13px",
                              }}
                            >
                              {details}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <p
                style={{
                  marginTop: "14px",
                  color: "#64748b",
                  fontSize: "12px",
                }}
              >
                Audit records are retrieved from the Beacon AI backend.
                Filters apply to the currently loaded records.
              </p>
            </div>
          )}

          {/* VOICE ASSISTANT */}
          <VoiceAssistant
            onNavigate={setActivePage}
            onRefresh={refreshAllData}
            onInvestigate={fetchInvestigation}
          />

          <footer>
            BEACON AI <span>•</span> INTELLIGENT INCIDENT MANAGEMENT
            <span className="footer-right">DEVELOPMENT BUILD 1.2</span>
          </footer>
        </section>
      </main>
    </div>
  );
}

// --------------------------------------------------
// REUSABLE COMPONENTS
// --------------------------------------------------

function StatCard({ title, value, note, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className="stat-icon">{icon}</span>
      </div>

      <h2>{value}</h2>
      <p>{note}</p>
    </div>
  );
}

function ReportCard({ title, value }) {
  return (
    <div className="report-card">
      <p>{title}</p>
      <h3>{value}</h3>
    </div>
  );
}

function InfoLine({ label, value, valueClass = "" }) {
  return (
    <p
      style={{
        marginTop: "10px",
        lineHeight: "1.7",
        color: "#172033",
        overflowWrap: "anywhere",
      }}
    >
      <strong>{label}:</strong>{" "}
      <span className={valueClass}>{value}</span>
    </p>
  );
}

function ChartCard({ title, subtitle, data, maxValue }) {
  const maximum = Math.max(
    1,
    maxValue || 0,
    ...data.map((item) => item.value)
  );

  return (
    <div className="chart-card">
      <h3>{title}</h3>
      <p className="chart-subtitle">{subtitle}</p>

      {data.length === 0 || data.every((item) => item.value === 0) ? (
        <p style={{ color: "#64748b", fontSize: "12px" }}>
          No matching records available yet.
        </p>
      ) : (
        <div className="bar-list">
          {data.map((item) => (
            <div className="bar-item" key={item.label}>
              <div className="bar-label">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>

              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${(item.value / maximum) * 100}%`,
                    background: item.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="chart-legend">
        {data.map((item) => (
          <div className="legend-item" key={item.label}>
            <span
              className="legend-dot"
              style={{ background: item.color }}
            />
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
