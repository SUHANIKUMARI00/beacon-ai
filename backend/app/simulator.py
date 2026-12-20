
import uuid
from datetime import datetime, timezone

from backend.app.database import SessionLocal
from backend.app.models import IncidentDB


def generate_incident():

    incident_id = str(uuid.uuid4())

    events = [
        {
            "severity": "INFO",
            "service": "payment-service",
            "event": "SERVICE_STARTED",
            "message": "Payment service started successfully"
        },
        {
            "severity": "WARNING",
            "service": "database-service",
            "event": "SLOW_RESPONSE",
            "message": "Database response time exceeded threshold"
        },
        {
            "severity": "ERROR",
            "service": "database-service",
            "event": "CONNECTION_TIMEOUT",
            "message": "Database connection timed out"
        },
        {
            "severity": "CRITICAL",
            "service": "payment-service",
            "event": "PAYMENT_FAILURE",
            "message": "Payment requests are failing"
        }
    ]

    return [
        {
            "incident_id": incident_id,
            "timestamp": datetime.now(timezone.utc),
            **event
        }
        for event in events
    ]


def save_logs(logs):

    db = SessionLocal()

    try:
        for log in logs:
            incident = IncidentDB(
                incident_id=log["incident_id"],
                service=log["service"],
                event=log["event"],
                severity=log["severity"],
                message=log["message"],
                timestamp=log["timestamp"]
            )

            db.add(incident)

        db.commit()

        print(f"Successfully saved {len(logs)} events to PostgreSQL.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":

    logs = generate_incident()
    save_logs(logs)
