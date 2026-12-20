# WinterAid Architecture

This document describes the implementation present in the repository and the configured AWS deployment.

## 1. System overview

WinterAid has four main components:

1. **Coordinator dashboard** — React application for managing relief operations.
2. **Volunteer portal** — a role-specific experience in the same React application.
3. **AI operations assistant** — Python FastAPI service hosting a Strands agent using Groq.
4. **Monitoring worker** — AWS Lambda invoked by EventBridge Scheduler every 15 minutes.

The coordinator dashboard, volunteer portal and AI agent use the operational API. The monitoring Lambda reads operational data through that API and writes alert records to DynamoDB.

## 2. Component responsibilities

### React frontend

- `src/App.tsx` selects the welcome page, coordinator login/dashboard or volunteer portal.
- `src/context/AppContext.tsx` coordinates application state and API-backed coordinator operations.
- `src/context/rules.ts` contains deterministic business rules, including allocation recommendation generation.
- `src/lib/api.ts` normalizes operational API responses for frontend use.
- `src/pages/volunteer/` contains volunteer-specific context, layout, pages and components.
- `src/pages/Assistant/index.tsx` sends chat requests to FastAPI and stores chat history in browser local storage.

### Operational API

- API Gateway exposes the HTTP routes listed in the root README.
- Routes invoke the `winteraid-get-shelters` Lambda.
- `backend/shelters/lambda_function.py` routes requests by HTTP method and path, validates inputs, accesses DynamoDB and returns JSON.
- Delivery creation reserves inventory and updates linked request allocation quantities where applicable.
- Delivery updates support volunteer assignment and delivery status changes.
- Volunteer updates change availability.
- Supported operational changes write activity records to `WinterAid_Activity`.

### AI agent service

- `ai-agent/main.py` exposes FastAPI health and chat endpoints.
- Strands Agents SDK runs the agent with Groq's OpenAI-compatible API using `openai/gpt-oss-20b`.
- `ai-agent/tools.py` provides read tools for shelters, requests, inventory, volunteers, deliveries and alerts, plus allocation and volunteer recommendation tools.
- Session-specific tools stage delivery creation, delivery updates and volunteer availability changes.
- FastAPI executes the stored action only after an explicit confirmation message.
- Pending actions expire after five minutes. Agent instances, locks and pending actions are held in process memory.
- The AI action log is written to `ai-agent/action_log.jsonl` on the agent host.

### Monitoring worker

- `ai-agent/monitor.py` contains the monitoring logic and is packaged for the monitoring Lambda.
- EventBridge Scheduler invokes `winteraid-monitoring` every 15 minutes.
- The monitor fetches inventory, requests and deliveries from the operational API.
- It evaluates deterministic rules and synchronizes active/resolved alerts in `WinterAid_Alerts`.
- Alert IDs are deterministic by alert type and related record.
- Alerts no longer detected are marked Resolved; resolved alerts are reopened if the condition returns.

## 3. Data flows

### Read flow

1. A coordinator or volunteer opens a page.
2. The frontend calls the relevant route through `src/lib/api.ts`.
3. API Gateway invokes the operational Lambda.
4. The Lambda reads DynamoDB and returns JSON.
5. The frontend normalizes the response and updates the view.

The AI assistant follows the same operational API path: the Strands agent selects a read tool, the tool fetches current API data, and the model explains the result.

### Allocation and delivery flow

1. The coordinator requests allocation recommendations.
2. Deterministic rules sort eligible requests by priority and age, then allocate from a working copy of available stock so stock is not recommended more than once.
3. The coordinator reviews and approves or modifies a recommendation.
4. The frontend creates a delivery through the operational API.
5. The Lambda validates stock and linked requests, reserves inventory and creates the delivery.
6. A coordinator assigns a volunteer.
7. The volunteer sees the delivery and updates its progress.
8. The coordinator sees the updated status after refresh; supported changes are recorded in the activity table.

### AI write flow

1. The user asks the AI assistant to create or update a delivery, or change volunteer availability.
2. The model invokes a session-specific staging tool.
3. The staging tool validates proposed values and stores the exact API method, route and payload in pending-action state.
4. The assistant explains the proposal and requests `CONFIRM` or `CANCEL`.
5. On `CONFIRM`, FastAPI sends the stored payload to the operational API and reports its response.
6. On `CANCEL`, no operational API write is performed.

The confirmation handler executes the saved payload; it does not ask the model to reconstruct the action.

### Monitoring flow

1. EventBridge Scheduler invokes the monitoring Lambda every 15 minutes.
2. The monitor fetches inventory, requests and deliveries.
3. It detects low stock, urgent outstanding requests, unassigned deliveries and overdue deliveries.
4. It creates or updates matching alert records in DynamoDB.
5. Alerts whose conditions are no longer present are marked Resolved.
6. The frontend and AI assistant can read alerts through `GET /alerts`.

Alerts are periodic and can lag behind operational changes by up to one schedule interval.

## 4. DynamoDB tables

| Table | Partition key | Purpose |
|---|---|---|
| `WinterAid_Shelters` | `shelterId` | Shelter details, location, status and priority |
| `WinterAid_Requests` | `requestId` | Resource requests, quantities, priority and fulfilment |
| `WinterAid_Donations` | `donationId` | Donation records and verification status |
| `WinterAid_Inventory` | `item` | Collected, available, allocated and delivered stock |
| `WinterAid_Volunteers` | `volunteerId` | Volunteer profile, availability and completed deliveries |
| `WinterAid_Deliveries` | `deliveryId` | Shelter deliveries, items, schedule, volunteer and status |
| `WinterAid_Alerts` | `alertId` | Active and resolved monitoring alerts |
| `WinterAid_Activity` | `activityId` | Persistent operational activity records |

Confirm table key schemas in the AWS account before recreating the environment.

## 5. API route map

All routes are served from the configured API Gateway base URL.

| Method | Path | Operation |
|---|---|---|
| GET, POST | `/shelters` | List and create shelters |
| GET, POST | `/requests` | List and create requests |
| GET, POST, PATCH | `/donations` | List, record and verify donations |
| GET | `/inventory` | Read inventory |
| GET, PATCH | `/volunteers` | Read volunteers and update availability |
| GET, POST, PATCH | `/deliveries` | Read, create and update deliveries |
| GET | `/alerts` | Read monitoring alerts |
| GET | `/activity` | Read persistent activity records |

AI service:

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Agent health check |
| POST | `/chat` | Send a chat message |

Example chat body:

```json
{
  "message": "How many deliveries are awaiting assignment?",
  "session_id": "demo-session-01"
}
```

## 6. Monitoring rules

- **Low inventory:** alert when available quantity is below the low-stock threshold. Severity is Critical at or below 25% of the threshold; otherwise High.
- **Urgent request:** alert for Critical or High priority requests with outstanding quantity, excluding Fulfilled and Closed requests.
- **Unassigned delivery:** alert when status is `Awaiting Assignment`.
- **Overdue delivery:** alert when scheduled date is before the current India date and status is not `Completed`.

## 7. Configuration

Frontend root `.env.local`:

```env
VITE_API_BASE_URL=https://your-api-gateway-url
VITE_AGENT_API_URL=http://127.0.0.1:8000
```

AI service `ai-agent/.env`:

```env
GROQ_API_KEY=your_groq_api_key
```

Never commit real keys. The agent currently allows local Vite origins in CORS; add the exact deployed frontend origin before using a remotely hosted frontend with a hosted agent.

## 8. Local development

From the repository root in Windows PowerShell:

```powershell
npm install
npm run dev
```

In a second terminal:

```powershell
python -m venv agent-venv
.\agent-venv\Scripts\Activate.ps1
pip install -r .\ai-agent\requirements.txt
python -m uvicorn main:app --reload --port 8000 --app-dir ai-agent
```

Build the frontend:

```powershell
npm run build
```

## 9. Known limitations and security notes

- Coordinator credentials are hardcoded in client-side code and a local-storage flag represents the demo session. This is not secure authentication.
- Volunteer login checks a volunteer ID but does not use a password or identity provider.
- The demo login flow does not provide server-side role-based authorization for API operations.
- AI agent sessions and pending actions are in memory and are lost on process restart. Multiple agent instances do not share pending actions.
- The AI action log is a local JSONL file; the activity log is persisted separately in DynamoDB.
- Monitoring alerts may be one schedule interval behind operational records.
- PowerShell setup scripts cover selected resources only; there is no complete infrastructure-as-code template.
- Historical activity is not automatically backfilled.
- No automated end-to-end test suite is currently included in the repository.
