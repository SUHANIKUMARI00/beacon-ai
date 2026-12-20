# Beacon AI

**AI-powered incident investigation with human-approved recovery.**

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Status](https://img.shields.io/badge/status-working%20prototype-orange)

Beacon AI is a web-based AIOps (Artificial Intelligence for IT Operations) platform. It helps developers and IT teams investigate system incidents, identify likely root causes, and manage recovery through a controlled approval workflow, instead of manually digging through logs and guessing at fixes.

> **Project status:** Working prototype. Recovery execution is **simulation-only**; Beacon AI does not modify real infrastructure. See [Current Status](#current-status) for details.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Recovery Workflow](#recovery-workflow)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [API Documentation](#api-documentation)
- [Safety Design](#safety-design)
- [Current Status](#current-status)
- [Roadmap](#roadmap)
- [Screenshots](#screenshots)
- [Author](#author)

---

## Overview

When a system fails, engineers typically check logs, correlate metrics, form a hypothesis, and decide on a fix, often under time pressure. Beacon AI assists with each of these steps:

1. **Collects** incident logs and system metrics (CPU, memory, disk).
2. **Investigates** the incident with Google Gemini, producing a summary, root cause, severity, evidence, and recommended actions.
3. **Validates** the AI's output against a rule-based engine and takes the more cautious risk rating.
4. **Requires human approval** before any recovery action proceeds.
5. **Records** every decision in an audit trail.

The core design principle: **AI recommends, humans decide.**

---

## Key Features

| Feature | Description |
|---|---|
| **Incident management** | Store, list, and retrieve incident records through REST APIs backed by PostgreSQL. |
| **AI investigation** | Gemini analyzes logs and metrics to produce summaries, root-cause analysis, severity assessment, supporting evidence, and recovery recommendations. |
| **Rule-based root-cause detection** | Python rules identify known failure patterns (e.g., payment service failure, database connection timeout) so the system does not rely solely on an LLM. |
| **Hybrid risk assessment** | AI-generated and rule-based risk scores are compared; the more cautious result is used as the final risk. |
| **Unknown-cause blocking** | If no trustworthy root cause can be identified, recovery is blocked rather than executed blindly. |
| **Human-in-the-loop approval** | An administrator must approve or reject each recommended recovery action. Rejected actions cannot run. |
| **Recovery simulation** | Approved actions run through a state machine (`PENDING → APPROVED → RUNNING → COMPLETED`) with failure handling and retry logic. |
| **Audit history** | Records which incident was investigated, what was recommended, who approved or rejected it, and the simulated outcome. |
| **React dashboard** | Performance overview, incident and critical-incident statistics, recovery statistics, recent incidents, and audit/recovery views. |
| **Voice assistant** | A voice interface with navigation support for moving around the dashboard. |
| **System monitoring** | Collects CPU, memory, and disk metrics with `psutil`; supports incident simulation for test scenarios. |

---

## Architecture

```mermaid
flowchart TD
    A[System metrics and incident logs<br/>psutil · JSON] --> B[FastAPI backend<br/>REST APIs · orchestration]
    B --> C[Gemini AI<br/>investigation and analysis]
    B --> D[Rule engine<br/>root cause and risk checks]
    C --> E[Human approval<br/>and recovery simulator]
    D --> E
    E --> F[(PostgreSQL<br/>incidents · approvals · audit)]
    B --> F
    F --> G[React dashboard<br/>Vite]
    B --> G
```

**Flow summary:** incident data enters the FastAPI backend, which runs both AI investigation and rule-based checks. Results feed the approval and recovery workflow, and everything is persisted in PostgreSQL and surfaced in the React dashboard.

---

## Recovery Workflow

```mermaid
stateDiagram-v2
    [*] --> PENDING: AI recommends action
    PENDING --> APPROVED: Admin approves
    PENDING --> REJECTED: Admin rejects
    APPROVED --> RUNNING: Simulation starts
    RUNNING --> COMPLETED: Success
    RUNNING --> FAILED: Failure
    FAILED --> RUNNING: Retry
    REJECTED --> [*]
    COMPLETED --> [*]
```

Every transition is written to the audit history.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, CSS, Vite |
| Backend | Python, FastAPI |
| Database | PostgreSQL, SQLAlchemy |
| AI engine | Google Gemini API |
| System monitoring | psutil |
| Deployment | Docker, Docker Compose |
| API documentation | Swagger UI (OpenAPI) |

---

## Project Structure

```text
beacon/
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI application and routes
│   │   ├── database.py           # Database connection and models
│   │   ├── ai_tools.py           # Helper tools used during investigation
│   │   ├── ai_investigator.py    # AI investigation logic
│   │   ├── llm_engine.py         # Gemini API integration
│   │   ├── root_cause.py         # Rule-based root-cause detection
│   │   └── recovery_engine.py    # Recovery planning and simulation
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/                      # React dashboard and voice assistant
│   ├── package.json
│   └── Dockerfile
├── data/                         # Sample incident data
├── docker-compose.yml
└── README.md
```

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) with Docker Compose
- A [Google Gemini API key](https://aistudio.google.com/)
- A PostgreSQL database (connection string required)

### 1. Clone the repository

```bash
git clone https://github.com/<SUHANIKUMARI100>/beacon.git
cd beacon
```

### 2. Configure environment variables

Create `backend/.env`:

```env
DATABASE_URL=your_postgresql_connection_string
GEMINI_API_KEY=your_gemini_api_key
```

> **Security:** never commit `.env` files or API keys. Make sure `.env` is listed in `.gitignore`.

### 3. Run the application

From the project root:

```bash
docker compose up -d --build
```

### 4. Open the app

| Service | URL |
|---|---|
| Frontend dashboard | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Swagger API docs | http://localhost:8000/docs |
| Health check | http://localhost:8000/health |

To stop the application:

```bash
docker compose down
```

---

## API Documentation

Interactive API documentation is generated automatically by FastAPI. After starting the app, visit **http://localhost:8000/docs** to browse and test all endpoints.

---

## Safety Design

Beacon AI is built around the idea that AI-driven infrastructure actions need oversight:

- **Approval required:** every recovery plan must be approved by a human before it can run.
- **Rejections are final:** rejected plans cannot be executed.
- **Cautious by default:** when AI and rule-based risk assessments disagree, the more conservative one wins.
- **No blind execution:** if the root cause is unknown, recovery is blocked.
- **Simulation only:** recovery execution does not touch real servers, databases, or external infrastructure.
- **Full accountability:** investigations, recommendations, approvals, rejections, and simulated outcomes are all recorded in the audit history.

---

## Current Status

| Capability | Status |
|---|---|
| AI incident investigation (Gemini) | Implemented |
| Rule-based root-cause analysis | Implemented |
| Hybrid AI + rule-based risk assessment | Implemented |
| PostgreSQL incident storage | Implemented |
| Human approval workflow and audit history | Implemented |
| Recovery simulation with retry handling | Implemented |
| React dashboard and voice navigation | Implemented |
| Docker-based deployment | Implemented |
| Real infrastructure recovery | Not implemented |
| Live monitoring from multiple sources | Not fully implemented |
| Large library of incident scenarios | Not yet developed |
| Automated test suite | Planned |
| Cloud deployment (AWS CloudWatch, Lambda, Bedrock) | Planned |
| Production-scale testing | Pending |

**Known limitations**

- Incident scenarios currently demonstrated: payment service failure, database connection timeout, and unknown/placeholder logs.
- The rule engine covers a small set of known patterns.
- AI investigation quality has not yet been formally benchmarked.
- No production-grade authentication or authorization yet.

---

## Roadmap

- [ ] Expand the incident scenario library and add more rule coverage
- [ ] Build a labelled evaluation set and measure root-cause accuracy (AI vs. rules)
- [ ] Add an anomaly-detection model on system metrics
- [ ] Integrate real monitoring sources (e.g., AWS CloudWatch)
- [ ] Implement at least one real, sandboxed recovery action
- [ ] Add automated tests and CI
- [ ] Add authentication and role-based access control
- [ ] Deploy to the cloud
- [ ] Enhance dashboard visualizations and incident analytics

---

## Screenshots

> Add screenshots here before publishing, for example:
>
> - Dashboard overview
> - Incident investigation result
> - Approval and recovery view
> - Audit history

```markdown
![Dashboard]<img width="1886" height="975" alt="Screenshot 2026-12-20 144420" src="https://github.com/user-attachments/assets/31f8abd0-2b7e-4786-8762-8aad6256ba6f" />



---

## Author

**<SUAHNI KUMARI>**
GitHub: [@](https://github.com/SUHANIKUMARI100)
LinkedIn:( www.linkedin.com/in/suhani-kumari-a8289b328)



Built as an AI-powered full-stack incident management project, with a focus on AI integration, backend engineering, and safe automation.
