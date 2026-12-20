import json
import uuid
import logging
import psutil
from datetime import datetime, timezone
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[2]
LOG_DIR = BASE_DIR / "data" / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)

LOG_FILE = LOG_DIR / "incident_logs.json"
APP_LOG_FILE = LOG_DIR / "beacon.log"

logging.basicConfig(
    filename=str(APP_LOG_FILE),
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
    encoding="utf-8"
)

logger = logging.getLogger("BeaconMonitor")


def get_system_metrics():
    logger.info("System monitoring started")

    cpu_usage = psutil.cpu_percent(interval=1)
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage("C:\\")

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "cpu_usage_percent": cpu_usage,
        "memory_usage_percent": memory.percent,
        "disk_usage_percent": disk.percent
    }


def detect_resource_alerts(metrics):
    alerts = []

    if metrics["cpu_usage_percent"] > 80:
        alerts.append({
            "level": "WARNING",
            "service": "system-monitor",
            "event": "HIGH_CPU_USAGE",
            "message": f"CPU usage is {metrics['cpu_usage_percent']}%"
        })

    if metrics["memory_usage_percent"] > 85:
        alerts.append({
            "level": "CRITICAL",
            "service": "system-monitor",
            "event": "HIGH_MEMORY_USAGE",
            "message": f"Memory usage is {metrics['memory_usage_percent']}%"
        })

    if metrics["disk_usage_percent"] > 90:
        alerts.append({
            "level": "WARNING",
            "service": "system-monitor",
            "event": "HIGH_DISK_USAGE",
            "message": f"Disk usage is {metrics['disk_usage_percent']}%"
        })

    return alerts


def save_alerts(alerts):
    if not alerts:
        logger.info("No resource alerts detected")
        print("No alerts to save.")
        return

    if LOG_FILE.exists():
        with open(LOG_FILE, "r", encoding="utf-8") as file:
            existing_logs = json.load(file)
    else:
        existing_logs = []

    incident_id = str(uuid.uuid4())

    for alert in alerts:
        existing_logs.append({
            "incident_id": incident_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            **alert
        })

    with open(LOG_FILE, "w", encoding="utf-8") as file:
        json.dump(existing_logs, file, indent=4)

    logger.warning("Saved %s resource alert(s)", len(alerts))
    print(f"Saved {len(alerts)} resource alert(s).")
    print(f"Log location: {LOG_FILE}")


if __name__ == "__main__":
    print("========== BEACON SYSTEM MONITOR ==========")

    metrics = get_system_metrics()

    for key, value in metrics.items():
        print(f"{key}: {value}")

    alerts = detect_resource_alerts(metrics)

    print("\n========== RESOURCE ALERTS ==========")

    if alerts:
        for alert in alerts:
            print(alert)
        save_alerts(alerts)
    else:
        print("No resource alerts detected.")
        logger.info("Monitoring completed without alerts")

    logger.info("System monitoring completed")
