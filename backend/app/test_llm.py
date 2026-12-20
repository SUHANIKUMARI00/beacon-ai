from llm_engine import analyze_incident

logs = [
    {
        "incident_id": "INC-001",
        "service": "database-service",
        "error": "Database connection timeout"
    }
]

result = analyze_incident(logs)

print("\nBEACON AI ANALYSIS:")
print(result)