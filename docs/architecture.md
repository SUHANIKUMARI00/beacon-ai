\# Beacon AI — System Architecture



\## High-Level Architecture



```mermaid

flowchart TD

&#x20;   A\[User] --> B\[React Dashboard]

&#x20;   B --> C\[FastAPI Backend]



&#x20;   C --> D\[Incident Management]

&#x20;   C --> E\[AI Investigation Engine]

&#x20;   C --> F\[Recovery Engine]



&#x20;   E --> G\[Google Gemini API]

&#x20;   E --> H\[Root Cause Analysis]



&#x20;   F --> I\[Human Approval]

&#x20;   I --> J\[Recovery Simulation]

&#x20;   J --> K\[Audit History]



&#x20;   D --> L\[(PostgreSQL Database)]

&#x20;   F --> M\[(Recovery History)]

&#x20;   K --> N\[Audit Records]

```



\## Component Responsibilities



| Component | Responsibility |

|---|---|

| React Dashboard | User interface and monitoring |

| FastAPI | REST API and backend coordination |

| Incident Management | Incident collection and retrieval |

| Gemini AI | AI-powered incident investigation |

| Root Cause Analysis | Identifying potential causes |

| Recovery Engine | Recovery plan generation |

| Approval Workflow | Human authorization |

| Recovery Simulation | Safe recovery execution |

| PostgreSQL | Persistent incident storage |

| Audit History | Recording important system actions |



\## Recovery Workflow



```mermaid

flowchart TD

&#x20;   A\[Incident Detected] --> B\[AI Investigation]

&#x20;   B --> C\[Recovery Plan Generated]

&#x20;   C --> D{Human Approval}

&#x20;   D -->|Rejected| E\[Record Rejection]

&#x20;   D -->|Approved| F\[Recovery Simulation]

&#x20;   F --> G\[Record Execution Result]

&#x20;   E --> H\[Audit History]

&#x20;   G --> H

```



