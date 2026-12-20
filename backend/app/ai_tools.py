
import json
import psutil

from backend.app.database import SessionLocal
from backend.app.models import IncidentDB


def get_incident_logs(incident_id: str) -> str:
    """Retrieve all stored event logs for a specific incident ID."""

    print("\nBEACON TOOL CALLED: get_incident_logs")

    if not incident_id or not incident_id.strip():
        return json.dumps({"error": "Invalid incident ID"})

    db = SessionLocal()

    try:
        records = (
            db.query(IncidentDB)
            .filter(IncidentDB.incident_id == incident_id.strip())
            .all()
        )

        logs = []

        for record in records:
            logs.append({
                "incident_id": record.incident_id,
                "service": record.service,
                "event": record.event,
                "severity": record.severity,
                "message": record.message,
                "timestamp": (
                    record.timestamp.isoformat()
                    if record.timestamp else None
                )
            })

        if not logs:
            return json.dumps({
                "message": "No logs found for this incident ID",
                "incident_id": incident_id
            })

        print("Retrieved events:", len(logs))

        return json.dumps(logs, indent=2)

    except Exception as error:
        print("Incident log retrieval failed:", error)
        return json.dumps({"error": "Incident log retrieval failed"})

    finally:
        db.close()


def get_system_metrics() -> str:
    """Retrieve current CPU, memory and disk usage percentages."""

    print("\nBEACON TOOL CALLED: get_system_metrics")

    try:
        metrics = {
            "cpu_usage_percent": psutil.cpu_percent(interval=1),
            "memory_usage_percent": psutil.virtual_memory().percent,
            "disk_usage_percent": psutil.disk_usage("/").percent
        }

        print("System metrics retrieved successfully")

        return json.dumps(metrics, indent=2)

    except Exception as error:
        print("System metrics retrieval failed:", error)
        return json.dumps({"error": "System metrics unavailable"})
