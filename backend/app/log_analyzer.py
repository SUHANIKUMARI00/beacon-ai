
import json
from pathlib import Path

# Locate the logs file
BASE_DIR = Path(__file__).resolve().parents[2]
LOG_FILE = BASE_DIR / "data" / "logs" / "incident_logs.json"


def read_logs():
    if not LOG_FILE.exists():
        print("Log file not found!")
        return []

    with open(LOG_FILE, "r", encoding="utf-8") as file:
        logs = json.load(file)

    return logs


def analyze_logs():
    logs = read_logs()

    if not logs:
        print("No logs available.")
        return

    critical_logs = [
        log for log in logs
        if log["level"] == "CRITICAL"
    ]

    print("\nTotal log events:", len(logs))
    print("Critical events:", len(critical_logs))

    print("\nCritical event details:")

    for log in critical_logs:
        print("Incident ID:", log["incident_id"])
        print("Service:", log["service"])
        print("Message:", log["message"])


if __name__ == "__main__":
    analyze_logs()
