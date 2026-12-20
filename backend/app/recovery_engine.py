from backend.app.root_cause import load_logs, detect_root_cause


def recommend_recovery(root_cause):

    recovery_rules = {
        "Database connection timeout": {
            "action": "Check database connection and availability",
            "risk": "MEDIUM",
            "description": "Inspect database health, connection limits and response latency."
        },
        "High memory consumption": {
            "action": "Inspect memory usage and identify high-memory processes",
            "risk": "HIGH",
            "description": "Check memory trends, swap usage and process-level consumption. Investigate possible memory leaks before considering a restart."
        },
        "High CPU utilization": {
            "action": "Identify processes consuming excessive CPU",
            "risk": "MEDIUM",
            "description": "Inspect CPU usage, running processes and workload spikes."
        },
        "High disk utilization": {
            "action": "Inspect disk capacity and identify large files",
            "risk": "HIGH",
            "description": "Check available disk space, logs and temporary files before planning cleanup."
        },
        "Payment service failure": {
            "action": "Inspect payment service and transaction errors",
            "risk": "HIGH",
            "description": "Check payment service health, database dependencies and failed transactions."
        },
        "Database performance degradation": {
            "action": "Inspect database response time and query performance",
            "risk": "MEDIUM",
            "description": "Review slow queries, database load and connection latency."
        }
    }

    rule = recovery_rules.get(root_cause)

    if rule:
        return {
            **rule,
            "approval_required": True
        }

    return {
        "action": "Manual investigation required",
        "risk": "UNKNOWN",
        "approval_required": True,
        "description": "No predefined recovery action is available."
    }


def generate_recovery_plan():
    logs = load_logs()
    incidents = {}

    for log in logs:
        incident_id = log["incident_id"]
        incidents.setdefault(incident_id, []).append(log)

    for incident_id, incident_logs in incidents.items():
        result = detect_root_cause(incident_logs)
        recovery = recommend_recovery(result["root_cause"])

        print("\n====================================")
        print("       BEACON RECOVERY PLAN")
        print("====================================")
        print("Incident ID:", incident_id)
        print("Root Cause:", result["root_cause"])
        print("Recommended Action:", recovery["action"])
        print("Risk Level:", recovery["risk"])
        print("Approval Required:", recovery["approval_required"])
        print("Description:", recovery["description"])
        print("====================================")


if __name__ == "__main__":
    generate_recovery_plan()
