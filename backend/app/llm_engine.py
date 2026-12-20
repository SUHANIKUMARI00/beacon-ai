
import os
import json
import time

from dotenv import load_dotenv
from google import genai
from google.genai import types

from backend.app.ai_tools import (
    get_incident_logs,
    get_system_metrics
)

# Load environment variables
load_dotenv("backend/.env")

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise ValueError("GEMINI_API_KEY not found in backend/.env")

# Initialize Gemini
client = genai.Client(api_key=API_KEY)

MODEL = "gemini-3.5-flash-lite"

REQUIRED_FIELDS = [
    "summary",
    "root_cause",
    "affected_service",
    "severity",
    "evidence",
    "recovery_action",
    "risk"
]

VALID_LEVELS = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}


def validate_report(report):
    """Validate the structure and values of the AI investigation report."""

    if not isinstance(report, dict):
        raise ValueError("AI report must be a JSON object")

    missing_fields = [
        field for field in REQUIRED_FIELDS
        if field not in report
    ]

    if missing_fields:
        raise ValueError(
            f"AI report is missing fields: {missing_fields}"
        )

    for field in REQUIRED_FIELDS:
        if not isinstance(report[field], str) or not report[field].strip():
            raise ValueError(
                f"AI report field '{field}' must be a non-empty string"
            )

    for field in ("severity", "risk"):
        report[field] = report[field].upper()

        if report[field] not in VALID_LEVELS:
            raise ValueError(
                f"Invalid {field} value: {report[field]}"
            )

    return report


def analyze_incident(logs):

    incident_id = (
        logs[0].get("incident_id")
        if logs else "Unknown"
    )

    prompt = f"""
You are Beacon AI, an expert AI Site Reliability Engineer.

Investigate this incident using the supplied logs and available tools.

Incident ID: {incident_id}

Initial incident logs:
{json.dumps(logs, indent=2, default=str)}

AVAILABLE READ-ONLY TOOLS:

1. get_incident_logs(incident_id)
   Retrieves all stored events for a particular incident.

2. get_system_metrics()
   Retrieves current CPU, memory and disk usage.

INVESTIGATION RULES:

- Retrieve the complete incident logs using get_incident_logs.
- Use get_system_metrics when system resource health is relevant.
- Only report tool results if the corresponding tool was actually called.
- Distinguish historical incident evidence from current system metrics.
- Do not assume current metrics caused a past incident.
- Treat placeholder values such as "string" as invalid evidence.
- If logs are insufficient, clearly state that the root cause is unknown.
- Do not invent evidence, metrics or diagnostic results.
- Never execute recovery actions.
- Never modify databases, files or services.
- Recommend actions only. Human approval is required.

SEVERITY GUIDANCE:

- LOW: Minor issue with limited impact.
- MEDIUM: Noticeable degradation without critical failure.
- HIGH: Major service disruption.
- CRITICAL: Critical service failure or severe impact.

Return ONLY valid JSON with exactly these fields:

{{
    "summary": "What happened",
    "root_cause": "Most probable root cause",
    "affected_service": "Affected service",
    "severity": "LOW, MEDIUM, HIGH, or CRITICAL",
    "evidence": "Evidence from logs and tools",
    "recovery_action": "Recommended recovery action",
    "risk": "LOW, MEDIUM, HIGH, or CRITICAL"
}}
"""

    for attempt in range(3):

        try:
            # Create a chat with automatic function calling enabled
            chat = client.chats.create(
                model=MODEL,
                config=types.GenerateContentConfig(
                    tools=[
                        get_incident_logs,
                        get_system_metrics
                    ],
                    automatic_function_calling=(
                        types.AutomaticFunctionCallingConfig(
                            maximum_remote_calls=3
                        )
                    )
                )
            )

            # Gemini can call the registered Python tools here
            response = chat.send_message(prompt)

            if not response.text:
                raise ValueError("Gemini returned an empty response")

            response_text = response.text.strip()

            # Remove Markdown code fences if present
            if response_text.startswith("```"):
                response_text = (
                    response_text
                    .replace("```json", "")
                    .replace("```", "")
                    .strip()
                )

            # Parse and validate JSON
            report = json.loads(response_text)

            return validate_report(report)

        except Exception as error:

            if "503" in str(error) and attempt < 2:
                print("Gemini is busy. Retrying...")
                time.sleep(3)

            else:
                raise
