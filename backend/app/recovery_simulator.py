
import json
from datetime import datetime, timezone
from pathlib import Path

from backend.app.recovery_state import (
    RecoveryStatus,
    update_recovery_status
)

BASE_DIR = Path(__file__).resolve().parents[2]

RECOVERY_FILE = (
    BASE_DIR / "data" / "logs" / "recovery_records.json"
)

MAX_ATTEMPTS = 2


def save_recovery_record(record):
    RECOVERY_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    records = []

    if RECOVERY_FILE.exists():
        with open(RECOVERY_FILE, "r", encoding="utf-8") as file:
            records = json.load(file)

    records.append(record)

    with open(RECOVERY_FILE, "w", encoding="utf-8") as file:
        json.dump(records, file, indent=4)


def simulate_recovery(
    incident_id,
    action,
    approval_status,
    fail_attempts=None
):
    if approval_status != "APPROVED":
        print("Recovery blocked: Human approval not granted.")
        return "REJECTED"

    if fail_attempts is None:
        fail_attempts = set()
    else:
        fail_attempts = set(fail_attempts)

    status = RecoveryStatus.PENDING
    attempt_history = []

    print("\nBEACON RECOVERY SIMULATOR")
    print("Incident ID:", incident_id)
    print("Action:", action)

    status = update_recovery_status(
        status, RecoveryStatus.APPROVED
    )

    attempt = 0

    while attempt < MAX_ATTEMPTS:
        attempt += 1

        status = update_recovery_status(
            status, RecoveryStatus.RUNNING
        )

        print(f"\nRecovery attempt: {attempt}/{MAX_ATTEMPTS}")
        print("Recovery status:", status.value)
        print("Simulating recovery operation...")

        attempt_record = {
            "attempt_number": attempt,
            "started_at": datetime.now(timezone.utc).isoformat()
        }

        if attempt in fail_attempts:
            status = update_recovery_status(
                status, RecoveryStatus.FAILED
            )

            attempt_record["status"] = "FAILED"
            attempt_record["message"] = "Simulated recovery failure"

            print("Recovery attempt failed.")

            if attempt < MAX_ATTEMPTS:
                print("Beacon is retrying automatically...")

            attempt_record["completed_at"] = (
                datetime.now(timezone.utc).isoformat()
            )

            attempt_history.append(attempt_record)

            if attempt == MAX_ATTEMPTS:
                break

            continue

        status = update_recovery_status(
            status, RecoveryStatus.COMPLETED
        )

        attempt_record["status"] = "COMPLETED"
        attempt_record["message"] = "Recovery completed successfully"
        attempt_record["completed_at"] = (
            datetime.now(timezone.utc).isoformat()
        )

        attempt_history.append(attempt_record)

        print("Recovery completed successfully.")
        break

    record = {
        "incident_id": incident_id,
        "action": action,
        "status": status.value,
        "attempts": attempt,
        "max_attempts": MAX_ATTEMPTS,
        "attempt_history": attempt_history,
        "execution_mode": "SIMULATION_ONLY",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

    save_recovery_record(record)

    print("\nFinal recovery status:", status.value)
    print("Total attempts:", attempt)
    print("Recovery record saved.")

    return status.value
