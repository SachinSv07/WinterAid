import re
from datetime import datetime, timezone, timedelta
from livekit import api
import json
import os
import secrets
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from strands import Agent, tool
from strands.models.openai import OpenAIModel
from strands.hooks import (
    HookRegistry,
    HookProvider,
    BeforeToolCallEvent,
    BeforeInvocationEvent,
)

from tools import (
    execute_api_action,
    get_shelters,
    get_requests,
    get_inventory,
    get_volunteers,
    get_deliveries,
    get_alerts,
    generate_allocation_recommendations,
    recommend_volunteers,
)


# ============================================================
# ENVIRONMENT AND MODEL
# ============================================================

load_dotenv(Path(__file__).with_name(".env"))

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

LIVEKIT_URL = os.getenv("LIVEKIT_URL")
LIVEKIT_API_KEY = os.getenv("LIVEKIT_API_KEY")
LIVEKIT_API_SECRET = os.getenv("LIVEKIT_API_SECRET")

if not GROQ_API_KEY:
    raise RuntimeError("GROQ_API_KEY is missing from ai-agent/.env")

model = OpenAIModel(
    client_args={
        "api_key": GROQ_API_KEY,
        "base_url": "https://api.groq.com/openai/v1",
    },
    model_id="openai/gpt-oss-20b",
    params={
        "temperature": 0.3,
        "max_tokens": 2048,
        "extra_body": {
            "include_reasoning": False,
            "reasoning_effort": "low",
        },
    },
    stream=False,
)


# ============================================================
# SYSTEM PROMPT
# ============================================================

SYSTEM_PROMPT = """
You are WinterAid, an AI coordination assistant for winter-relief operations.

CONVERSATION
- Understand the user's intent. If essential information is missing or ambiguous, ask one short, specific question.
- Do not ask for information that can be determined from operational data.
- Remember the original request when the user answers a clarification.
- A tool failure is not a clarification problem. Explain the failure instead.

REAL-TIME DATA — MANDATORY
- Every time the user asks a question that depends on current WinterAid operations, fetch the relevant data using the available tools BEFORE answering.
- Never answer operational questions using data from previous messages, previous tool calls, memory, or assumptions.
- Always fetch fresh data for every new operational question, including follow-up questions.
- Do not assume that data from the previous question is still current.
- Do not answer from monitoring alerts when the actual operational records are available.
- If a required tool fails, clearly explain that the information could not be verified. Never silently substitute old data.
- Call each required data tool only once per user request.
- Never repeat a tool call if it has already returned successfully.
- After receiving the tool result, analyse it and provide the final answer.
- Do not call the same tool repeatedly to verify its result.

TOOL SELECTION
- Shelter questions: call get_shelters.
- Request questions: call get_requests.
- Inventory and stock questions: call get_inventory.
- Volunteer questions: call get_volunteers.
- Delivery questions: call get_deliveries.
- Alert, warning, and monitoring questions: call get_alerts.
- Unassigned delivery questions: ALWAYS call get_deliveries and count records with status "Awaiting Assignment".
- Overdue delivery questions: ALWAYS call get_deliveries and check scheduled dates and statuses.
- Delivery assignment questions: ALWAYS call get_deliveries and get_volunteers when volunteer eligibility matters.
- Allocation recommendations: call generate_allocation_recommendations.
- Volunteer recommendations: call recommend_volunteers.
- Overall WinterAid assessment: call all six data tools:
  get_shelters, get_requests, get_inventory, get_volunteers, get_deliveries, get_alerts.

IMPORTANT DATA RULES
- GET /deliveries is the source of truth for delivery counts and statuses.
- GET /inventory is the source of truth for stock quantities.
- GET /requests is the source of truth for request quantities and statuses.
- GET /volunteers is the source of truth for volunteer availability.
- GET /shelters is the source of truth for shelter information.
- GET /alerts provides monitoring alerts and additional risk context.
- Alerts are generated every 15 minutes. They may not reflect changes made since the last monitoring run.
- Never use alert counts as a substitute for counting actual operational records.
- When reporting counts, calculate them from the freshly fetched records.
- If two sources disagree, explain the discrepancy instead of hiding it.

DATA AND SAFETY
- Use tools for current operational information. Never invent records, names, quantities, dates, statuses, or conclusions.
- You may read operational data and generate recommendations.
- You cannot directly change AWS data. For any write operation, use the relevant stage tool.
- A stage tool only prepares a proposed action. It does not execute it.
- After staging, clearly show what will change and tell the user to reply CONFIRM to execute or CANCEL to discard it.
- Never say a change is complete before the confirmation handler reports success.
- Never treat a recommendation as an approved action.
- Do not ask the user to type confirmation in the same message as the original request.

AVAILABLE WRITE OPERATIONS
- Create a delivery with a shelter, scheduled date, item quantities, and optional request IDs / volunteer.
- Assign or reassign a volunteer to a delivery.
- Update a delivery status.
- Update a volunteer's availability.
- Do not claim to update requests or inventory independently. Creating a delivery uses the existing backend transaction to reserve stock and update linked requests where applicable.
- When preparing delivery items, use exact item names and quantities. The staging tool accepts item/qty or name/quantity, but always prepares the AWS payload using item/qty.

DATA INTERPRETATION
- Inventory: available is stock currently available; allocated is reserved but not necessarily delivered; delivered is already delivered. Compare available with low-stock threshold.
- Requests: Approved does not mean Fulfilled. Compare qtyFulfilled with qtyRequested and consider outstanding quantities.
- Shelters: distinguish active and closed shelters; consider priority.
- Volunteers: check availability and active assignments. Do not claim geographic suitability without location data.
- Deliveries: distinguish Awaiting Assignment, Assigned, In Progress, Completed, and Delayed. Do not assume assigned means completed.
- Alerts: distinguish Active from Resolved. Prioritize Critical, then High, Medium, and Low. Explain risks and recommend next steps.
- Alert types include LOW_STOCK, OVERDUE_DELIVERY, and UNASSIGNED_DELIVERY.

RECOMMENDATIONS
- Use generate_allocation_recommendations for allocation suggestions.
- Use recommend_volunteers for volunteer suggestions.
- Explain evidence and limitations. These tools are read-only.

STYLE
- Simple, direct language. Avoid long introductions.
- Use tables when comparing multiple records.
- Clearly distinguish facts, recommendations, and actions awaiting confirmation.
- Never pretend a tool succeeded when it failed.
- Never display raw JSON, Python dictionaries, or technical API response objects.
- Convert tool results into clear, readable explanations.
- Keep responses concise and avoid repeating unnecessary information.
"""


# ============================================================
# SESSION STATE
# ============================================================

agents = {}
session_locks = {}
pending_actions = {}

sessions_lock = threading.Lock()

PENDING_ACTION_TTL_SECONDS = 300

ACTION_LOG_PATH = Path(__file__).with_name("action_log.jsonl")
action_log_lock = threading.Lock()


def get_session_lock(session_id: str):
    with sessions_lock:
        if session_id not in session_locks:
            session_locks[session_id] = threading.Lock()

        return session_locks[session_id]


# ============================================================
# TOOL CALL GUARD
# ============================================================

class ToolCallGuard(HookProvider):
    def __init__(self, max_calls_per_tool=1):
        self.max_calls_per_tool = max_calls_per_tool
        self.call_counts = {}
        self.lock = threading.Lock()

    def register_hooks(self, registry: HookRegistry):
        registry.add_callback(
            BeforeInvocationEvent,
            self.reset_counts,
        )
        registry.add_callback(
            BeforeToolCallEvent,
            self.check_tool_call,
        )

    def reset_counts(self, event: BeforeInvocationEvent):
        with self.lock:
            self.call_counts = {}

    def check_tool_call(self, event: BeforeToolCallEvent):
        if event.selected_tool is None:
            return

        tool_name = event.selected_tool.tool_name

        with self.lock:
            current_count = self.call_counts.get(tool_name, 0)

            if current_count >= self.max_calls_per_tool:
                event.cancel_tool = (
                    f"Repeated call blocked: {tool_name} has already "
                    "been called during this request. Use the result "
                    "already received and answer the user."
                )

                print(f"Blocked repeated tool call: {tool_name}")
                return

            self.call_counts[tool_name] = current_count + 1


# ============================================================
# SESSION-SPECIFIC WRITE TOOLS
# ============================================================

def create_session_tools(session_id: str):
    """These tools stage proposals only. They never call the AWS API."""

    def save_pending_action(
        action_type: str,
        method: str,
        endpoint: str,
        payload: dict,
        summary: str,
    ):
        action = {
            "action_id": secrets.token_urlsafe(9),
            "action_type": action_type,
            "method": method,
            "endpoint": endpoint,
            "payload": payload,
            "summary": summary,
            "created_at": time.time(),
        }

        pending_actions[session_id] = action

        return {
            "status": "AWAITING_CONFIRMATION",
            "action_id": action["action_id"],
            "proposed_action": summary,
            "instruction": (
                "No data has been changed. Ask the user to reply "
                "CONFIRM to execute this exact action or CANCEL to discard it."
            ),
        }

    @tool
    def stage_create_delivery(
        shelter_id: str,
        scheduled_date: str,
        items_json: str,
        request_ids: str = "",
        volunteer_id: str = "",
    ) -> dict:
        """
        Prepare a delivery for user confirmation.
        items_json must be a JSON array containing item and qty.
        Example: [{"item":"Blankets","qty":5}].
        This tool does not create the delivery.
        """

        shelter_id = shelter_id.strip()
        scheduled_date = scheduled_date.strip()

        if not shelter_id or not scheduled_date:
            return {"error": "shelter_id and scheduled_date are required."}

        try:
            datetime.strptime(scheduled_date, "%Y-%m-%d")
            items = json.loads(items_json)

        except (ValueError, TypeError, json.JSONDecodeError):
            return {
                "error": (
                    "items_json must be a valid JSON array and "
                    "scheduled_date must be a real date."
                )
            }

        if not isinstance(items, list) or not items:
            return {"error": "At least one delivery item is required."}

        allowed_items = {
            "Blankets",
            "Winter Jackets",
            "Food Kits",
            "Medical Kits",
            "Sleeping Bags",
        }

        clean_items = []
        seen_items = set()

        for entry in items:
            if not isinstance(entry, dict):
                return {
                    "error": "Each item must be an object containing item and qty."
                }

            item = str(
                entry.get("item") or entry.get("name") or ""
            ).strip()

            quantity = entry.get(
                "qty",
                entry.get("quantity"),
            )

            if not item:
                return {"error": "Each item must have an item name."}

            if item not in allowed_items:
                return {
                    "error": (
                        f"Invalid item '{item}'. Allowed items: "
                        f"{', '.join(sorted(allowed_items))}"
                    )
                }

            if (
                isinstance(quantity, bool)
                or not isinstance(quantity, int)
                or quantity <= 0
            ):
                return {
                    "error": (
                        f"Quantity for {item} must be a positive whole number."
                    )
                }

            if item in seen_items:
                return {
                    "error": (
                        f"Duplicate item '{item}'. "
                        "Combine its quantity into one entry."
                    )
                }

            seen_items.add(item)

            clean_items.append({
                "item": item,
                "qty": quantity,
            })

        clean_request_ids = [
            value.strip()
            for value in request_ids.split(",")
            if value.strip()
        ]

        delivery_id = "DEL-AI-" + uuid.uuid4().hex[:12].upper()

        payload = {
            "deliveryId": delivery_id,
            "shelterId": shelter_id,
            "scheduledDate": scheduled_date,
            "items": clean_items,
        }

        if clean_request_ids:
            payload["requestIds"] = clean_request_ids

        if volunteer_id.strip():
            payload["volunteerId"] = volunteer_id.strip()

        item_summary = ", ".join(
            f"{item['qty']} {item['item']}"
            for item in clean_items
        )

        summary = (
            f"Create delivery {delivery_id} for shelter "
            f"{shelter_id} on {scheduled_date}: {item_summary}."
        )

        if clean_request_ids:
            summary += (
                " Link requests: "
                + ", ".join(clean_request_ids)
                + "."
            )

        if volunteer_id.strip():
            summary += f" Assign volunteer {volunteer_id.strip()}."

        return save_pending_action(
            "create_delivery",
            "POST",
            "deliveries",
            payload,
            summary,
        )

    @tool
    def stage_update_delivery(
        delivery_id: str,
        volunteer_id: str = "",
        status: str = "",
    ) -> dict:
        """
        Prepare a delivery volunteer assignment/reassignment and/or
        status update for confirmation. Does not modify the delivery.
        """

        delivery_id = delivery_id.strip()
        volunteer_id = volunteer_id.strip()
        status = status.strip()

        allowed_statuses = {
            "Awaiting Assignment",
            "Assigned",
            "In Progress",
            "Completed",
            "Delayed",
        }

        if not delivery_id:
            return {"error": "delivery_id is required."}

        if not volunteer_id and not status:
            return {"error": "Provide volunteer_id, status, or both."}

        if status and status not in allowed_statuses:
            return {
                "error": (
                    "status must be one of: "
                    + ", ".join(sorted(allowed_statuses))
                )
            }

        payload = {"deliveryId": delivery_id}
        details = []

        if volunteer_id:
            payload["volunteerId"] = volunteer_id
            details.append(f"assign/reassign volunteer {volunteer_id}")

        if status:
            payload["status"] = status
            details.append(f"set status to {status}")

        summary = (
            f"Update delivery {delivery_id}: "
            + " and ".join(details)
            + "."
        )

        return save_pending_action(
            "update_delivery",
            "PATCH",
            "deliveries",
            payload,
            summary,
        )

    @tool
    def stage_update_volunteer_availability(
        volunteer_id: str,
        availability: str,
    ) -> dict:
        """
        Prepare a volunteer availability change for confirmation.
        This tool does not modify the volunteer.
        """

        volunteer_id = volunteer_id.strip()
        availability = availability.strip()

        if not volunteer_id:
            return {"error": "volunteer_id is required."}

        if availability not in {"Available", "Unavailable"}:
            return {
                "error": "availability must be Available or Unavailable."
            }

        payload = {
            "volunteerId": volunteer_id,
            "availability": availability,
        }

        summary = (
            f"Set volunteer {volunteer_id} availability to {availability}."
        )

        return save_pending_action(
            "update_volunteer_availability",
            "PATCH",
            "volunteers",
            payload,
            summary,
        )

    return [
        stage_create_delivery,
        stage_update_delivery,
        stage_update_volunteer_availability,
    ]


# ============================================================
# STRANDS AGENT
# ============================================================

def get_session_agent(session_id: str):
    with sessions_lock:
        if session_id not in agents:
            agents[session_id] = Agent(
                model=model,
                tools=[
                    get_shelters,
                    get_requests,
                    get_inventory,
                    get_volunteers,
                    get_deliveries,
                    get_alerts,
                    generate_allocation_recommendations,
                    recommend_volunteers,
                    *create_session_tools(session_id),
                ],
                system_prompt=SYSTEM_PROMPT,
                hooks=[
                    ToolCallGuard(max_calls_per_tool=1),
                ],
            )

        return agents[session_id]


# ============================================================
# ACTION LOGGING
# ============================================================

def write_action_log(action: dict, result: dict):
    record = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "action_id": action["action_id"],
        "action_type": action["action_type"],
        "method": action["method"],
        "endpoint": action["endpoint"],
        "summary": action["summary"],
        "success": True,
        "api_message": result.get("message"),
    }

    with action_log_lock:
        with ACTION_LOG_PATH.open("a", encoding="utf-8") as log_file:
            log_file.write(
                json.dumps(record, ensure_ascii=False) + "\n"
            )


# ============================================================
# ACTION RESPONSE FORMATTING
# ============================================================

def format_action_success(result: dict) -> str:
    """Convert a successful AWS API response into a readable chat message."""

    message = (
        result.get("message")
        or "The action was completed successfully."
    )

    record = result.get("delivery") or result.get("volunteer")

    lines = [
        f"**{message}**",
        "",
        "**Verified API response:** Success",
    ]

    if not record:
        return "\n".join(lines)

    if result.get("delivery"):
        lines.extend([
            "",
            "**Delivery details**",
            f"- Delivery ID: `{record.get('deliveryId', 'N/A')}`",
            f"- Shelter: `{record.get('shelterId', 'N/A')}`",
            f"- Scheduled date: {record.get('scheduledDate', 'N/A')}",
            f"- Status: **{record.get('status', 'N/A')}**",
        ])

        volunteer_id = record.get("volunteerId")

        if volunteer_id:
            lines.append(f"- Volunteer: `{volunteer_id}`")

        items = record.get("items", [])

        if items:
            lines.extend(["", "**Items**"])

            for item in items:
                name = item.get("item", "Unknown item")
                quantity = item.get(
                    "qty",
                    item.get("quantity", "N/A"),
                )
                lines.append(f"- {name}: {quantity}")

    elif result.get("volunteer"):
        lines.extend([
            "",
            "**Volunteer details**",
            f"- Volunteer ID: `{record.get('volunteerId', 'N/A')}`",
            f"- Name: {record.get('name', 'N/A')}",
            f"- Availability: **{record.get('availability', 'N/A')}**",
        ])

    return "\n".join(lines)


# ============================================================
# CONFIRMATION AND CANCELLATION
# ============================================================


def normalize_command(message: str) -> str:
    message = message.strip().lower()
    message = re.sub(r"[^\w\s']", " ", message)
    return " ".join(message.split())


def is_confirmation(message: str) -> bool:
    normalized = normalize_command(message)

    return normalized in {
        "confirm",
        "confirmed",
        "yes",
        "yes confirm",
        "proceed",
        "do it",
        "approve",
        "go ahead",
        "execute",
        "yes proceed",
    }


def is_cancellation(message: str) -> bool:
    normalized = normalize_command(message)

    cancellation_phrases = {
        "cancel",
        "cancel it",
        "no",
        "don't",
        "dont",
        "discard",
        "stop",
        "stop it",
        "never mind",
        "nevermind",
        "don't do it",
        "dont do it",
        "do not do it",
        "forget it",
        "abort",
        "no stop",
        "okay stop",
        "ok stop",
        "okay cancel",
        "ok cancel",
        "please stop",
        "please cancel",
    }

    return normalized in cancellation_phrases


# ============================================================
# FASTAPI
# ============================================================

app = FastAPI(
    title="WinterAid AI Agent",
    description="AI coordination assistant for WinterAid",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    session_id: str = Field(
        default="default",
        min_length=1,
        max_length=100,
    )

class LiveKitTokenRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=128)
    coordinator: str = Field(min_length=1, max_length=100)


@app.post("/api/livekit/token")
def create_livekit_token(request: LiveKitTokenRequest):
    if request.coordinator != "coordinator":
        raise HTTPException(
            status_code=403,
            detail="Coordinator access required."
        )

    if not all([LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET]):
        raise HTTPException(
            status_code=500,
            detail="LiveKit configuration is missing."
        )

    room_name = request.session_id

    room_config = api.RoomConfiguration(
        agents=[
            api.RoomAgentDispatch(
                agent_name="winteraid-coordinator"
            )
        ]
    )

    token = (
        api.AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
        .with_identity(f"coordinator-{uuid.uuid4().hex[:8]}")
        .with_name("WinterAid Coordinator")
        .with_ttl(timedelta(minutes=15))
        .with_grants(
            api.VideoGrants(
                room_join=True,
                room=room_name,
                can_publish=True,
                can_subscribe=True,
            )
        )
        .with_room_config(room_config)
        .to_jwt()
    )

    return {
        "success": True,
        "token": token,
        "url": LIVEKIT_URL,
        "room_name": room_name,
    }


@app.get("/")
def health_check():
    return {
        "success": True,
        "message": "WinterAid AI Agent is running",
        "version": "1.2.0",
    }


@app.post("/chat")
def chat(chat_request: ChatRequest):
    message = chat_request.message.strip()
    session_id = chat_request.session_id

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty",
        )

    session_lock = get_session_lock(session_id)

    try:
        with session_lock:
            pending = pending_actions.get(session_id)

            if (
                pending
                and time.time() - pending["created_at"]
                > PENDING_ACTION_TTL_SECONDS
            ):
                pending_actions.pop(session_id, None)
                pending = None

                expired_notice = (
                    "The pending action expired after five minutes. "
                    "Nothing was changed. Please ask me to prepare it "
                    "again if you still want to proceed."
                )

                if is_confirmation(message):
                    return {
                        "success": True,
                        "response": expired_notice,
                        "session_id": session_id,
                    }

            pending = pending_actions.get(session_id)

            if pending:

                if is_cancellation(message):
                    pending_actions.pop(session_id, None)

                    return {
                        "success": True,
                        "response": (
                            "Cancelled. No changes were made "
                            "to WinterAid data."
                        ),
                        "session_id": session_id,
                    }

                if is_confirmation(message):
                    action = pending

                    try:
                        result = execute_api_action(
                            action["method"],
                            action["endpoint"],
                            action["payload"],
                        )

                        try:
                            write_action_log(action, result)

                        except OSError as log_error:
                            print(
                                f"Action log write failed: {log_error}"
                            )

                        pending_actions.pop(session_id, None)

                        response_text = format_action_success(result)

                        return {
                            "success": True,
                            "response": response_text,
                            "session_id": session_id,
                        }

                    except Exception as error:
                        raise HTTPException(
                            status_code=502,
                            detail=(
                                "The action was not confirmed as successful: "
                                f"{error}"
                            ),
                        )

                normalized_message = normalize_command(message)

                if normalized_message in {
                    "thank you",
                    "thanks",
                    "thanks a lot",
                    "thank you very much",
                }:
                    response_text = "You're welcome."
                else:
                    response_text = (
                        "I still have an action waiting for confirmation. "
                        "Say CONFIRM to proceed or CANCEL to discard it."
                    )

                return {
                    "success": True,
                    "response": response_text,
                    "session_id": session_id,
                }

            # Normal AI conversation
            current_agent = get_session_agent(session_id)

            result = current_agent(
                message,
                limits={
                    "turns": 5,
                    "output_tokens": 2048,
                    "total_tokens": 10000,
                },
            )

            response_text = str(result).strip()

            if not response_text:
                raise RuntimeError("Agent returned an empty response.")

            return {
                "success": True,
                "response": response_text,
                "session_id": session_id,
            }

    except HTTPException:
        raise

    except Exception as error:
        print(
            f"Agent error for session {session_id}: "
            f"{type(error).__name__}: {error}"
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "WinterAid could not complete this request. "
                "Please try again. If the problem continues, "
                "check the agent server logs."
            ),
        )
