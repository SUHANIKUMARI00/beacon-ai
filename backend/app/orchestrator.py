
from backend.app.root_cause import load_logs, detect_root_cause
from backend.app.recovery_engine import recommend_recovery
from backend.app.approval_engine import request_approval
from backend.app.llm_engine import analyze_incident
from backend.app.recovery_simulator import simulate_recovery


RISK_LEVELS = {
    "UNKNOWN": 0,
    "LOW": 1,
    "MEDIUM": 2,
    "HIGH": 3,
    "CRITICAL": 4
}


def get_final_risk(ai_report, rule_risk):

    rule_risk = str(rule_risk).upper()

    if rule_risk not in RISK_LEVELS:
        rule_risk = "UNKNOWN"

    ai_risk = "UNKNOWN"

    if isinstance(ai_report, dict):

        ai_risk = str(
            ai_report.get("risk", "UNKNOWN")
        ).upper()

        ai_severity = str(
            ai_report.get("severity", "UNKNOWN")
        ).upper()

        if ai_severity == "CRITICAL":
            ai_risk = max(
                [ai_risk, "HIGH"],
                key=lambda x: RISK_LEVELS.get(x, 0)
            )

    if ai_risk not in RISK_LEVELS:
        ai_risk = "UNKNOWN"

    return max(
        [rule_risk, ai_risk],
        key=lambda x: RISK_LEVELS[x]
    )


def run_beacon():

    print("\n================================")
    print("       BEACON AI SYSTEM")
    print("================================")

    logs = load_logs()
    incidents = {}

    for log in logs:

        incident_id = log["incident_id"]

        incidents.setdefault(
            incident_id, []
        ).append(log)

    print("Total incidents detected:", len(incidents))

    for incident_id, incident_logs in incidents.items():

        print("\n--------------------------------")
        print("Incident ID:", incident_id)

        result = detect_root_cause(incident_logs)
        root_cause = result["root_cause"]

        print("\nBEACON AI INVESTIGATION:")

        ai_report = None

        try:

            ai_report = analyze_incident(incident_logs)
            print(ai_report)

        except Exception as error:

            print("AI investigation failed:", error)
            print("Using rule-based investigation instead.")

        recovery = recommend_recovery(root_cause)

        if root_cause == "Root cause could not be identified":
            final_risk = "UNKNOWN"

        else:
            final_risk = get_final_risk(
                ai_report,
                recovery["risk"]
            )

        print("\nAI VS RULE-BASED ASSESSMENT:")

        print(
            "AI Severity:",
            ai_report.get("severity", "Unavailable")
            if isinstance(ai_report, dict)
            else "Unavailable"
        )

        print(
            "AI Risk:",
            ai_report.get("risk", "Unavailable")
            if isinstance(ai_report, dict)
            else "Unavailable"
        )

        print("Rule-Based Risk:", recovery["risk"])
        print("FINAL BEACON RISK:", final_risk)

        print("\nRECOVERY RECOMMENDATION:")

        print("Root Cause:", root_cause)
        print("Recovery Action:", recovery["action"])
        print("Final Risk:", final_risk)

        if (
            root_cause == "Root cause could not be identified"
            or final_risk == "UNKNOWN"
        ):

            print("\nAPPROVAL BLOCKED")
            print("Manual investigation is required.")
            continue

        if recovery["approval_required"]:

            approval_status = request_approval(
                incident_id,
                recovery["action"],
                final_risk
            )

            if approval_status == "APPROVED":

                simulate_recovery(
                    incident_id,
                    recovery["action"],
                    approval_status
                )

            else:

                print("\nRECOVERY NOT EXECUTED")
                print("Human approval was not granted.")


if __name__ == "__main__":
    run_beacon()
