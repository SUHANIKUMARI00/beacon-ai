\# Beacon AI — Intelligent Incident Management \& Automated Recovery



Beacon AI is an AI-powered incident management platform designed to detect, investigate, analyze, and safely resolve system incidents through intelligent root-cause analysis and human-approved recovery workflows.



\## Key Features



\- \*\*Incident Monitoring:\*\* Collect and organize system incident records.

\- \*\*AI Investigation:\*\* Use Google's Gemini AI to analyze incidents and identify potential root causes.

\- \*\*Root Cause Analysis:\*\* Identify issues such as database connection timeouts and payment failures.

\- \*\*Recovery Planning:\*\* Generate recovery plans for detected incidents.

\- \*\*Human-in-the-Loop Approval:\*\* Require approval or rejection before recovery execution.

\- \*\*Safe Recovery Simulation:\*\* Execute approved recovery workflows in simulation mode.

\- \*\*Audit History:\*\* Maintain records of important actions and approval decisions.

\- \*\*Interactive Dashboard:\*\* Monitor incidents and recovery activity through a React interface.

\- \*\*Persistent Storage:\*\* Store incident data using PostgreSQL.



\## Technology Stack



| Layer | Technologies |

|---|---|

| Frontend | React, JavaScript, CSS, Vite |

| Backend | Python, FastAPI |

| Database | PostgreSQL, SQLAlchemy |

| AI Engine | Google Gemini API |

| System Monitoring | psutil |

| Deployment | Docker, Docker Compose |

| API Documentation | Swagger UI |



\## Architecture



1\. Incident events are collected and stored.

2\. FastAPI exposes REST APIs for incident management.

3\. The AI investigation engine analyzes incident information.

4\. The recovery engine generates recommended recovery plans.

5\. A human approver approves or rejects the proposed action.

6\. Approved recoveries can run in simulation mode.

7\. Audit records and recovery history are available through the dashboard.



\## Project Structure



```text

beacon/

├── backend/

│   ├── app/

│   │   ├── main.py

│   │   ├── database.py

│   │   ├── ai\_tools.py

│   │   ├── ai\_investigator.py

│   │   ├── llm\_engine.py

│   │   ├── root\_cause.py

│   │   └── recovery\_engine.py

│   ├── requirements.txt

│   └── Dockerfile

├── frontend/

│   ├── src/

│   ├── package.json

│   └── Dockerfile

├── data/

├── docker-compose.yml

└── README.md

```



\## Getting Started



\### Prerequisites



\- Docker Desktop

\- Docker Compose

\- Google Gemini API key

\- PostgreSQL database



\### Environment Configuration



Create `backend/.env` and configure:



```env

DATABASE\_URL=your\_postgresql\_connection\_string

GEMINI\_API\_KEY=your\_gemini\_api\_key

```



Never commit `.env` files or API keys to GitHub.



\### Run the Application



From the project root directory:



```bash

docker compose up -d --build

```



\### Access the Application



\- Frontend: http://localhost:5173

\- Backend API: http://localhost:8000

\- Swagger API Documentation: http://localhost:8000/docs

\- Health Check: http://localhost:8000/health



\## Safety Design



Beacon AI follows a human-in-the-loop recovery approach:



\- Recovery plans require approval.

\- Rejected recovery plans cannot be executed.

\- Recovery execution is simulation-only.

\- Important actions are recorded in audit history.



\*\*Note:\*\* This project demonstrates recovery simulation. It does not perform unrestricted production infrastructure changes.



\## Future Improvements



\- Cloud deployment and monitoring.

\- Advanced incident analytics.

\- Improved automated testing.

\- Enhanced dashboard visualizations.

\- Production-grade authentication and authorization.



\## Author



Developed as an AI-powered full-stack incident management project.



\*\*Project:\*\* Beacon AI  

\*\*Focus:\*\* Artificial Intelligence | Full-Stack Development | Incident Management | Automation



