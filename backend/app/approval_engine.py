
import json
from datetime import datetime, timezone
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[2]

APPROVAL_FILE = (
    BASE_DIR / "data" / "logs" / "approval_records.json"
)


def save_approval_record(record):

    APPROVAL_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    records = []

    if APPROVAL_FILE.exists():

        with open(
            APPROVAL_FILE,
            "r",
            encoding="utf-8"
        ) as file:

            records = json.load(file)

        if not isinstance(records, list):
            raise ValueError(
                "Approval history must contain a JSON list."
            )

    records.append(record)

    with open(
        APPROVAL_FILE,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            records,
            file,
            indent=4
        )


def request_approval(incident_id, action, risk):

    print("\n==============================")
    print("      BEACON APPROVAL")
    print("==============================")

    risk = str(risk).upper()

    print("Incident ID:", incident_id)
    print("Proposed Action:", action)
    print("Risk Level:", risk)

    if risk == "UNKNOWN":

        print("\nAPPROVAL BLOCKED")
        print("Unknown-risk actions cannot be approved.")

        return "BLOCKED"

    while True:

        decision = input(
            "Approve this action? (yes/no): "
        ).strip().lower()

        if decision in ("yes", "no"):
            break

        print("Invalid input. Please enter yes or no.")

    while True:

        approver = input(
            "Enter approver name: "
        ).strip()

        if approver:
            break

        print("Approver name cannot be empty.")

    status = (
        "APPROVED"
        if decision == "yes"
        else "REJECTED"
    )

    record = {
        "incident_id": incident_id,
        "action": action,
        "risk": risk,
        "status": status,
        "approved_by": approver,
        "timestamp": datetime.now(
            timezone.utc
        ).isoformat()
    }

    save_approval_record(record)

    print("\nApproval Status:", status)
    print("Approval record saved successfully.")

    print(
        "Note: This records authorization only. "
        "No recovery action was executed."
    )

    return status


if __name__ == "__main__":

    request_approval(
        "TEST-001",
        "Check database connection and availability",
        "LOW"
    )
