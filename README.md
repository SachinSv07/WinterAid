# WinterAid

**WinterAid** is a winter-relief coordination platform that helps relief coordinators manage shelters, resource requests, donations, inventory, volunteers and deliveries. It combines a coordinator dashboard, a volunteer portal, an AI operations assistant and scheduled monitoring alerts.

Repository: https://github.com/SachinSv07/WinterAid

## Features

### Coordinator dashboard
- View operational summaries and recent activity.
- Manage shelters and resource requests.
- Record and verify donations; track inventory.
- Generate deterministic allocation recommendations based on request priority, outstanding quantities and available stock.
- Approve recommendations to create deliveries and reserve inventory.
- Assign volunteers and track delivery progress.
- Review monitoring alerts and persistent activity records.
- Ask the AI assistant questions about current operations.

### Volunteer portal
- Sign in using a volunteer ID (hackathon demo flow).
- View assigned deliveries and delivery details.
- Update delivery progress and availability.
- View delivery history and profile information.
- Report a delivery issue.

### AI operations assistant
- Python FastAPI service using the Strands Agents SDK.
- Groq's OpenAI-compatible API with `openai/gpt-oss-20b`.
- Reads operational records through the WinterAid API.
- Provides operational summaries and read-only recommendations.
- Can stage delivery creation, delivery updates and volunteer availability changes.
- Requires explicit `CONFIRM` before a staged write is sent to the operational API. `CANCEL` discards it.
- Unconfirmed actions expire after five minutes.

### Scheduled monitoring
An AWS Lambda function checks inventory, requests and deliveries for low inventory, urgent outstanding requests, unassigned deliveries and overdue deliveries. It stores and synchronizes alerts in DynamoDB. EventBridge Scheduler invokes the monitor every 15 minutes.

Monitoring alerts are periodic, not real-time. For current counts and statuses, use the operational records.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Lucide |
| AI agent API | Python, FastAPI, Strands Agents SDK, Uvicorn |
| Model API | Groq API, `openai/gpt-oss-20b` |
| Operational API | Amazon API Gateway HTTP API, AWS Lambda |
| Database | Amazon DynamoDB |
| Monitoring | AWS Lambda, EventBridge Scheduler |

## Architecture

```mermaid
flowchart TD
    C[Coordinator] --> UI[React Coordinator Dashboard]
    V[Volunteer] --> VP[React Volunteer Portal]
    UI --> APIGW[Amazon API Gateway]
    VP --> APIGW
    APIGW --> L[Operational AWS Lambda]
    L --> DB[(Amazon DynamoDB)]

    UI --> FA[FastAPI AI Agent]
    FA --> ST[Strands Agent]
    ST --> G[Groq GPT-OSS-20B]
    ST --> TOOLS[Read tools and staged action tools]
    TOOLS --> APIGW

    EB[EventBridge Scheduler - every 15 minutes] --> ML[Monitoring Lambda]
    ML --> APIGW
    ML --> DB
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for component responsibilities, data flows, API routes and operational notes.

## Repository structure

```text
WinterAid/
├── ai-agent/
│   ├── main.py                 # FastAPI app, Strands agent and confirmation flow
│   ├── tools.py                # Read-only tools and operational API client
│   ├── monitor.py              # Alert detection and DynamoDB synchronization
│   ├── requirements.txt
│   └── test_groq_tools.py
├── backend/
│   └── shelters/
│       └── lambda_function.py  # Operational API Lambda handler
├── scripts/                    # Selected AWS setup, seed and deploy scripts
├── src/
│   ├── components/             # Shared dashboard UI
│   ├── context/                # App state and deterministic business rules
│   ├── lib/api.ts              # Frontend API client
│   ├── pages/                  # Coordinator pages and assistant
│   ├── pages/auth/             # Welcome and coordinator demo login
│   ├── pages/volunteer/        # Volunteer portal
│   └── types/
└── docs/
    └── ARCHITECTURE.md
```

## Run locally

### Prerequisites
- Node.js and npm.
- Python 3.10 or newer (the monitoring Lambda uses Python 3.12).
- A configured AWS deployment containing the WinterAid API and DynamoDB resources.
- A Groq API key for the AI assistant.

### 1. Configure the frontend

Create `.env.local` in the repository root:

```env
VITE_API_BASE_URL=https://rfozojdan3.execute-api.ap-southeast-2.amazonaws.com
VITE_AGENT_API_URL=http://127.0.0.1:8000
```

Replace the API URL if using another deployment.

### 2. Install and run the frontend

```powershell
cd D:\Projects\WinterAid
npm install
npm run dev
```

Vite normally serves the app at http://localhost:5173.

### 3. Configure the AI agent

Create `ai-agent/.env`:

```env
GROQ_API_KEY=your_groq_api_key
```

Never commit real API keys.

### 4. Install and run the AI agent

The virtual environment is created at the repository root:

```powershell
cd D:\Projects\WinterAid
python -m venv agent-venv
.\agent-venv\Scripts\Activate.ps1
pip install -r .\ai-agent\requirements.txt
python -m uvicorn main:app --reload --port 8000 --app-dir ai-agent
```

Health endpoint: http://127.0.0.1:8000/  
Interactive API docs: http://127.0.0.1:8000/docs

Keep the agent terminal running while using the AI assistant. Stop it with `Ctrl+C`.

### 5. Build the frontend

```powershell
cd D:\Projects\WinterAid
npm run build
```

The production build is written to `dist/`. Run `npm run preview` to preview it locally.

## Demo access

- **Coordinator:** the current demo username and password are defined in `src/pages/auth/coordinatorSession.ts` and displayed on the sign-in screen.
- **Volunteer:** enter a volunteer ID that exists in the volunteers table (for example, `V-01` if that record exists).

These are demonstration flows, not production authentication. Coordinator credentials are hardcoded in frontend code; volunteer access is an ID lookup without a password or identity provider.

## Operational API

Base URL currently configured in the project:

`https://rfozojdan3.execute-api.ap-southeast-2.amazonaws.com`

| Method | Route | Purpose |
|---|---|---|
| GET | `/shelters` | List shelters |
| POST | `/shelters` | Create a shelter |
| GET | `/requests` | List requests |
| POST | `/requests` | Create a request |
| GET | `/donations` | List donations |
| POST | `/donations` | Record a donation |
| PATCH | `/donations` | Verify a donation |
| GET | `/inventory` | List inventory |
| GET | `/volunteers` | List volunteers |
| PATCH | `/volunteers` | Update volunteer availability |
| GET | `/deliveries` | List deliveries |
| POST | `/deliveries` | Create a delivery |
| PATCH | `/deliveries` | Assign a volunteer or update delivery status |
| GET | `/alerts` | List monitoring alerts |
| GET | `/activity` | List persistent activity records |

The operational handler is `backend/shelters/lambda_function.py`. API Gateway routes invoke the Lambda using the expected HTTP API payload format.

The AI FastAPI service exposes `GET /` for health and `POST /chat` for chat requests. Example:

```json
{
  "message": "How many deliveries are awaiting assignment?",
  "session_id": "demo-session-01"
}
```

## AWS resources

Current deployment region: `ap-southeast-2`.

DynamoDB tables:
- `WinterAid_Shelters`
- `WinterAid_Requests`
- `WinterAid_Donations`
- `WinterAid_Inventory`
- `WinterAid_Volunteers`
- `WinterAid_Deliveries`
- `WinterAid_Alerts`
- `WinterAid_Activity`

Operational Lambda: `winteraid-get-shelters`  
Monitoring Lambda: `winteraid-monitoring`

The PowerShell scripts cover selected setup, seeding and deployment tasks. They are not a complete infrastructure-as-code deployment. API Gateway routes, all IAM permissions, monitoring Lambda resources and EventBridge schedule must also be provisioned.

## Important implementation notes

- Allocation recommendations are deterministic priority-and-stock rules, not LLM-generated decisions.
- AI write tools only stage proposals. FastAPI executes the stored API action after explicit confirmation.
- Agent instances, locks and pending actions are held in process memory. Restarting the agent clears them.
- The AI action log (`ai-agent/action_log.jsonl`) is a local JSONL file; the activity log is persisted separately in DynamoDB.
- Monitoring runs every 15 minutes, so alerts can lag behind operational changes.
- The AI FastAPI CORS allowlist currently contains local Vite development origins. Add the deployed frontend origin before using a remotely hosted frontend with the agent.
- Historical activity is not automatically backfilled; activity records begin when activity logging was deployed.

## Security and production considerations

This is a hackathon demonstration, not a production-ready deployment. Before real-world use:
- Replace demo login flows with a proper identity provider and server-side authorization.
- Never expose AWS credentials, Groq keys or privileged credentials in the browser or repository.
- Restrict API access and authorize every read and write operation server-side.
- Use persistent shared session/action storage if the agent runs with multiple workers or instances.
- Add rate limiting, automated tests, backups, structured logging and monitoring.
- Review IAM policies and remove temporary or overly broad permissions.
- Configure CORS for the exact deployed frontend origin.

## License

No license file is currently included. Contact the repository owner before reusing or redistributing the project.
