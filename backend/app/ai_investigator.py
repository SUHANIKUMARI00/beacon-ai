
from root_cause import load_logs, detect_root_cause


def generate_investigation_report(incident_id, incident_logs):

    result = detect_root_cause(incident_logs)

    print("\n====================================")
    print("       BEACON AI INVESTIGATION")
    print("====================================")

    print("Incident ID:", incident_id)

    print("\n1. WHAT HAPPENED?")
    print(
        "The payment service experienced failures "
        "because the database connection timed out."
    )

    print("\n2. EVIDENCE FOUND")

    for log in incident_logs:
        print("-", log["level"], ":", log["message"])

    print("\n3. LIKELY ROOT CAUSE")
    print(result["root_cause"])

    print("\n4. AFFECTED SERVICE")
    print(result["affected_service"])

    print("\n5. RECOMMENDED ACTION")
    print(
        "Check database availability, connection limits, "
        "and response latency before attempting recovery."
    )

    print("====================================")


def investigate_all_incidents():

    logs = load_logs()

    incidents = {}

    # Group logs by incident ID
    for log in logs:
        incident_id = log["incident_id"]

        if incident_id not in incidents:
            incidents[incident_id] = []

        incidents[incident_id].append(log)

    # Generate a report for each incident
    for incident_id, incident_logs in incidents.items():
        generate_investigation_report(
            incident_id,
            incident_logs
        )


if __name__ == "__main__":
    investigate_all_incidents()
