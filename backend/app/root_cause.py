
from backend.app.database import SessionLocal
from backend.app.models import IncidentDB


# Higher priority means a stronger root-cause candidate
event_rules = {
    "CONNECTION_TIMEOUT": {
        "root_cause": "Database connection timeout",
        "priority": 100
    },
    "HIGH_MEMORY_USAGE": {
        "root_cause": "High memory consumption",
        "priority": 95
    },
    "HIGH_CPU_USAGE": {
        "root_cause": "High CPU utilization",
        "priority": 95
    },
    "HIGH_DISK_USAGE": {
        "root_cause": "High disk utilization",
        "priority": 95
    },
    "SLOW_RESPONSE": {
        "root_cause": "Database performance degradation",
        "priority": 90
    },
    "PAYMENT_FAILURE": {
        "root_cause": "Payment service failure",
        "priority": 50
    }
}


severity_priority = {
    "CRITICAL": 4,
    "ERROR": 3,
    "WARNING": 2,
    "INFO": 1
}


# Defines the expected relationship between events
event_order = {
    "SLOW_RESPONSE": 1,
    "CONNECTION_TIMEOUT": 2,
    "PAYMENT_FAILURE": 3
}


def load_logs():

    db = SessionLocal()

    try:
        records = db.query(IncidentDB).all()

        logs = []

        for record in records:
            logs.append({
                "incident_id": record.incident_id,
                "timestamp": (
                    record.timestamp.isoformat()
                    if record.timestamp else None
                ),
                "service": record.service,
                "event": record.event,
                "level": record.severity,
                "message": record.message
            })

        return logs

    finally:
        db.close()


def build_event_correlation(logs):

    valid_logs = []

    for log in logs:
        event = str(log.get("event", "")).strip().upper()

        if event not in event_order:
            continue

        valid_logs.append(log)

    valid_logs.sort(
        key=lambda item: event_order.get(
            str(item.get("event", "")).upper(), 99
        )
    )

    correlation = []

    explanations = {
        "SLOW_RESPONSE": (
            "The database started responding slowly, "
            "indicating possible performance degradation."
        ),
        "CONNECTION_TIMEOUT": (
            "The database did not respond within the expected time, "
            "causing a connection timeout."
        ),
        "PAYMENT_FAILURE": (
            "The payment service could not complete requests "
            "because its database dependency was unavailable."
        )
    }

    for log in valid_logs:
        event = str(log.get("event", "")).upper()

        correlation.append({
            "event": event,
            "service": log.get("service", "Unknown"),
            "severity": log.get(
                "level", log.get("severity", "Unknown")
            ),
            "message": log.get("message", ""),
            "explanation": explanations.get(
                event, "Related incident event detected."
            )
        })

    return correlation


def detect_root_cause(logs):

    matching_logs = []

    for log in logs:

        event = str(log.get("event", "")).strip().upper()
        message = str(log.get("message", "")).strip()

        if event not in event_rules:
            continue

        if not message or message.lower() == "string":
            continue

        rule = event_rules[event]

        severity = str(
            log.get("level", log.get("severity", "INFO"))
        ).upper()

        matching_logs.append({
            "log": log,
            "event": event,
            "root_cause": rule["root_cause"],
            "event_priority": rule["priority"],
            "severity_priority": severity_priority.get(
                severity, 0
            )
        })

    if not matching_logs:
        return {
            "root_cause": "Root cause could not be identified",
            "affected_service": "Unknown",
            "evidence": "No valid matching incident evidence found",
            "root_cause_explanation": (
                "There is not enough matching evidence to "
                "identify the underlying problem."
            ),
            "event_correlation": []
        }

    matching_logs.sort(
        key=lambda item: (
            item["event_priority"],
            item["severity_priority"]
        ),
        reverse=True
    )

    selected = matching_logs[0]
    selected_log = selected["log"]

    correlation = build_event_correlation(logs)

    root_cause_explanation = (
        "The database experienced slow responses, followed by "
        "a connection timeout. The payment service then failed "
        "because it could not successfully communicate with "
        "the database. The connection timeout is identified "
        "as the most likely root cause based on the configured "
        "event priorities."
    )

    if selected["event"] != "CONNECTION_TIMEOUT":
        root_cause_explanation = (
            f"The strongest matching event was "
            f"{selected['event']}. It was selected using the "
            f"configured event priority and severity rules."
        )

    return {
        "root_cause": selected["root_cause"],
        "affected_service": selected_log.get(
            "service", "Unknown"
        ),
        "evidence": (
            f"Event: {selected['event']}; "
            f"Severity: {selected_log.get('level', 'Unknown')}; "
            f"Message: {selected_log.get('message', 'No message')}"
        ),
        "root_cause_explanation": root_cause_explanation,
        "event_correlation": correlation
    }


def investigate_incidents():

    logs = load_logs()
    incidents = {}

    for log in logs:
        incident_id = log["incident_id"]
        incidents.setdefault(incident_id, []).append(log)

    print("\nTOTAL INCIDENTS:", len(incidents))

    for incident_id, incident_logs in incidents.items():

        result = detect_root_cause(incident_logs)

        print("\n------------------------------")
        print("Incident ID:", incident_id)
        print("Root Cause:", result["root_cause"])
        print("Affected Service:", result["affected_service"])
        print("Evidence:", result["evidence"])
        print(
            "Explanation:",
            result["root_cause_explanation"]
        )

        print("\nEVENT CORRELATION:")

        for event in result["event_correlation"]:
            print(
                event["event"],
                "->",
                event["explanation"]
            )


if __name__ == "__main__":
    investigate_incidents()
