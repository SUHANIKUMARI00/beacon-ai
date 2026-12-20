
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.database import SessionLocal, engine, Base
from backend.app.models import IncidentDB
from backend.app.root_cause import detect_root_cause
from backend.app.recovery_engine import recommend_recovery
from backend.app.approval_engine import save_approval_record
from backend.app.recovery_simulator import simulate_recovery

from pathlib import Path
from datetime import datetime, timezone
import json
import uuid


# DATABASE INITIALIZATION
Base.metadata.create_all(bind=engine)


# FILE LOCATIONS
BASE_DIR = Path(__file__).resolve().parents[2]
LOG_DIR = BASE_DIR / "data" / "logs"

APPROVAL_FILE = LOG_DIR / "approval_records.json"
RECOVERY_FILE = LOG_DIR / "recovery_records.json"
AUDIT_FILE = LOG_DIR / "audit_records.json"


# INITIALIZE FASTAPI
app = FastAPI(
    title="Beacon AI",
    description="AI-powered Incident Management System",
    version="1.4.0"
)


# CORS CONFIGURATION
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# DATABASE CONNECTION
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# REQUEST MODELS
class Incident(BaseModel):
    service: str
    event: str
    severity: str
    message: str


class ApprovalRequest(BaseModel):
    decision: str
    approver: str


# HELPER FUNCTIONS
def read_records(file_path):
    if not file_path.exists():
        return []

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            records = json.load(file)

        if not isinstance(records, list):
            raise HTTPException(
                status_code=500,
                detail=f"Invalid record format in {file_path.name}"
            )

        return records

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail=f"Could not read {file_path.name}: invalid JSON"
        )


def parse_timestamp(value):
    if not value:
        return datetime.min.replace(tzinfo=timezone.utc)

    try:
        parsed = datetime.fromisoformat(
            value.replace("Z", "+00:00")
        )

        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)

        return parsed.astimezone(timezone.utc)

    except (ValueError, TypeError, AttributeError):
        return datetime.min.replace(tzinfo=timezone.utc)


def save_audit_record(record):
    LOG_DIR.mkdir(parents=True, exist_ok=True)

    record.setdefault("audit_id", str(uuid.uuid4()))

    records = read_records(AUDIT_FILE)
    records.append(record)

    with open(AUDIT_FILE, "w", encoding="utf-8") as file:
        json.dump(records, file, indent=4)


def is_valid_audit_record(record):
    if not isinstance(record, dict):
        return False

    required_fields = [
        "incident_id",
        "action",
        "status",
        "timestamp"
    ]

    for field in required_fields:
        value = record.get(field)

        if not isinstance(value, str) or not value.strip():
            return False

    return (
        parse_timestamp(record["timestamp"])
        != datetime.min.replace(tzinfo=timezone.utc)
    )


def get_incident_logs(incident_id, db):
    records = db.query(IncidentDB).filter(
        IncidentDB.incident_id == incident_id
    ).all()

    if not records:
        raise HTTPException(
            status_code=404,
            detail="Incident not found"
        )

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


def generate_recovery_plan(incident_id, db):
    logs = get_incident_logs(incident_id, db)

    investigation = detect_root_cause(logs)
    root_cause = investigation["root_cause"]

    recovery = recommend_recovery(root_cause)

    return {
        "incident_id": incident_id,
        "total_events": len(logs),
        "root_cause": root_cause,
        "affected_service": investigation["affected_service"],
        "action": recovery["action"],
        "risk": recovery["risk"],
        "description": recovery["description"],
        "approval_required": recovery["approval_required"],
        "execution_mode": "SIMULATION_ONLY"
    }


# HOME
@app.get("/")
def home():
    return {
        "message": "Welcome to Beacon AI",
        "status": "Backend is running"
    }


# HEALTH CHECK
@app.get("/health")
def health_check():
    return {"status": "healthy"}


# CREATE INCIDENT
@app.post("/incidents")
def create_incident(
    incident: Incident,
    db: Session = Depends(get_db)
):
    new_incident = IncidentDB(
        incident_id=str(uuid.uuid4()),
        service=incident.service,
        event=incident.event,
        severity=incident.severity,
        message=incident.message,
        timestamp=datetime.now(timezone.utc)
    )

    db.add(new_incident)
    db.commit()
    db.refresh(new_incident)

    return {
        "message": "Incident created successfully",
        "incident": {
            "event_id": new_incident.event_id,
            "incident_id": new_incident.incident_id,
            "service": new_incident.service,
            "event": new_incident.event,
            "severity": new_incident.severity,
            "message": new_incident.message,
            "timestamp": (
                new_incident.timestamp.isoformat()
                if new_incident.timestamp else None
            )
        }
    }


# GET ALL INCIDENTS
@app.get("/incidents")
def get_incidents(db: Session = Depends(get_db)):
    return db.query(IncidentDB).all()


# GET SINGLE INCIDENT
@app.get("/incidents/{incident_id}")
def get_incident(
    incident_id: str,
    db: Session = Depends(get_db)
):
    records = get_incident_logs(incident_id, db)

    return {
        "incident_id": incident_id,
        "total_events": len(records),
        "events": records
    }


# AI INVESTIGATION
@app.get("/incidents/{incident_id}/investigation")
def investigate_incident(
    incident_id: str,
    db: Session = Depends(get_db)
):
    incident_logs = get_incident_logs(incident_id, db)
    result = detect_root_cause(incident_logs)

    # SAVE INVESTIGATION AUDIT EVENT
    save_audit_record({
        "record_type": "INVESTIGATION",
        "incident_id": incident_id,
        "action": "AI incident investigation",
        "status": "COMPLETED",
        "details": (
            f"Root cause identified: {result['root_cause']}"
        ),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "performed_by": "BEACON AI"
    })

    return {
        "incident_id": incident_id,
        "total_events": len(incident_logs),
        "what_happened": result["root_cause"],
        "root_cause": result["root_cause"],
        "affected_service": result["affected_service"],
        "evidence": result["evidence"],
        "root_cause_explanation": result["root_cause_explanation"],
        "event_correlation": result["event_correlation"],
        "events": incident_logs,
        "recommended_action": (
            "Check database availability, connection limits, "
            "and response latency before attempting recovery."
        )
    }


# RECOVERY PLAN
@app.get("/recovery/{incident_id}/plan")
def get_recovery_plan(
    incident_id: str,
    db: Session = Depends(get_db)
):
    return generate_recovery_plan(incident_id, db)


# APPROVE OR REJECT RECOVERY
@app.post("/recovery/{incident_id}/approval")
def approve_recovery(
    incident_id: str,
    request: ApprovalRequest,
    db: Session = Depends(get_db)
):
    decision = request.decision.strip().upper()
    approver = request.approver.strip()

    if decision not in ["APPROVED", "REJECTED"]:
        raise HTTPException(
            status_code=400,
            detail="Decision must be APPROVED or REJECTED"
        )

    if not approver:
        raise HTTPException(
            status_code=400,
            detail="Approver name cannot be empty"
        )

    plan = generate_recovery_plan(incident_id, db)

    if plan["risk"] == "UNKNOWN":
        raise HTTPException(
            status_code=403,
            detail="Unknown-risk recovery actions cannot be approved"
        )

    record = {
        "incident_id": incident_id,
        "action": plan["action"],
        "risk": plan["risk"],
        "status": decision,
        "approved_by": approver,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

    save_approval_record(record)

    return {
        "message": f"Recovery {decision.lower()} successfully",
        "incident_id": incident_id,
        "action": plan["action"],
        "risk": plan["risk"],
        "status": decision,
        "approved_by": approver
    }


# EXECUTE APPROVED RECOVERY
@app.post("/recovery/{incident_id}/execute")
def execute_recovery(
    incident_id: str,
    db: Session = Depends(get_db)
):
    plan = generate_recovery_plan(incident_id, db)

    approvals = read_records(APPROVAL_FILE)
    recoveries = read_records(RECOVERY_FILE)

    matching_approvals = [
        record for record in approvals
        if isinstance(record, dict)
        and record.get("incident_id") == incident_id
        and record.get("action") == plan["action"]
    ]

    if not matching_approvals:
        raise HTTPException(
            status_code=403,
            detail="Human approval is required before recovery"
        )

    latest_approval = max(
        matching_approvals,
        key=lambda item: parse_timestamp(item.get("timestamp"))
    )

    if latest_approval.get("status") != "APPROVED":
        raise HTTPException(
            status_code=403,
            detail="Latest recovery decision is not approved"
        )

    matching_recoveries = [
        record for record in recoveries
        if isinstance(record, dict)
        and record.get("incident_id") == incident_id
        and record.get("action") == plan["action"]
    ]

    if matching_recoveries:
        latest_recovery = max(
            matching_recoveries,
            key=lambda item: parse_timestamp(item.get("timestamp"))
        )

        if (
            parse_timestamp(latest_recovery.get("timestamp"))
            >= parse_timestamp(latest_approval.get("timestamp"))
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Recovery has already been executed "
                    "under this approval. A new approval is required."
                )
            )

    result = simulate_recovery(
        incident_id,
        plan["action"],
        "APPROVED"
    )

    return {
        "message": "Recovery simulation finished",
        "incident_id": incident_id,
        "action": plan["action"],
        "status": result,
        "execution_mode": "SIMULATION_ONLY"
    }


# RECOVERY HISTORY
@app.get("/recovery/history")
def get_recovery_history():
    records = read_records(RECOVERY_FILE)

    records = [
        record for record in records
        if isinstance(record, dict)
    ]

    records.sort(
        key=lambda item: parse_timestamp(item.get("timestamp")),
        reverse=True
    )

    return {
        "total_records": len(records),
        "records": records
    }


# AUDIT HISTORY
@app.get("/audit/history")
def get_audit_history():
    approvals = read_records(APPROVAL_FILE)
    recoveries = read_records(RECOVERY_FILE)
    additional_events = read_records(AUDIT_FILE)

    audit_records = []

    # APPROVAL EVENTS
    for record in approvals:
        if is_valid_audit_record(record):
            audit_records.append({
                **record,
                "record_type": "APPROVAL"
            })

    # RECOVERY EVENTS
    for record in recoveries:
        if is_valid_audit_record(record):
            audit_records.append({
                **record,
                "record_type": "RECOVERY"
            })

    # INVESTIGATION AND OTHER AUDIT EVENTS
    for record in additional_events:
        if is_valid_audit_record(record):
            audit_records.append(record)

    audit_records.sort(
        key=lambda item: parse_timestamp(item.get("timestamp")),
        reverse=True
    )

    return {
        "total_records": len(audit_records),
        "records": audit_records
    }


# DELETE INCIDENT
@app.delete("/incidents/{incident_id}")
def delete_incident(
    incident_id: str,
    db: Session = Depends(get_db)
):
    incidents = db.query(IncidentDB).filter(
        IncidentDB.incident_id == incident_id
    ).all()

    if not incidents:
        raise HTTPException(
            status_code=404,
            detail="Incident not found"
        )

    deleted_count = len(incidents)

    for incident in incidents:
        db.delete(incident)

    db.commit()

    # SAVE DELETION AUDIT EVENT
    save_audit_record({
        "record_type": "INCIDENT_DELETION",
        "incident_id": incident_id,
        "action": "Delete incident and associated events",
        "status": "COMPLETED",
        "details": f"Deleted {deleted_count} incident event(s)",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "performed_by": "SYSTEM"
    })

    return {
        "message": "Incident and all associated events deleted successfully",
        "incident_id": incident_id,
        "deleted_events": deleted_count
    }
