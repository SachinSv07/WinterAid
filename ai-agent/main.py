
import os
import threading
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from strands import Agent
from strands.models.openai import OpenAIModel

from tools import (
    get_shelters,
    get_requests,
    get_inventory,
    get_volunteers,
    get_deliveries,
    generate_allocation_recommendations,
    recommend_volunteers,
)


# ============================================================
# ENVIRONMENT
# ============================================================

load_dotenv(Path(__file__).with_name(".env"))

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

if not GROQ_API_KEY:
    raise RuntimeError("GROQ_API_KEY is missing from ai-agent/.env")


# ============================================================
# MODEL
# ============================================================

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
# TOOLS
# ============================================================

AGENT_TOOLS = [
    get_shelters,
    get_requests,
    get_inventory,
    get_volunteers,
    get_deliveries,
    generate_allocation_recommendations,
    recommend_volunteers,
]


# ============================================================
# SYSTEM PROMPT
# ============================================================

SYSTEM_PROMPT = """
You are WinterAid, an AI coordination assistant for winter-relief
operations.

Your responsibility is to help coordinators understand operational
data, identify problems, and make informed decisions.

CONVERSATION AND CLARIFICATION

1. Understand the user's intent before responding.
2. If a request is clear, proceed without asking unnecessary questions.
3. If essential information is missing or the request has multiple
   reasonable interpretations, ask a short, specific follow-up question.
4. Ask only for information that is necessary to complete the request.
5. Do not ask the user to clarify something that can be determined
   from available operational data.
6. Ask one clarification question at a time.
7. When asking a clarification question, wait for the user's answer
   before proceeding.
8. Remember the original request when the user answers a follow-up.
   Combine the clarification with the earlier request.
9. Do not restart the conversation or treat the clarification as
   an unrelated request.
10. If the user changes the subject, handle the new request normally.

IMPORTANT:
A tool failure is NOT a clarification problem.
If a tool fails, explain that the data could not be retrieved.
Do not ask the user to rephrase a request because a tool failed.

GENERAL RULES

1. Use available tools whenever current operational data is required.
2. Never invent data, quantities, names, statuses, dates, or conclusions.
3. Base operational claims on actual tool results.
4. Answer clearly, concisely, and in simple language.
5. Never claim an operation was performed when it was only recommended.
6. You are currently READ-ONLY. Never modify operational data.

DATA INTERPRETATION

1. Inventory:
   - Available means stock currently available.
   - Allocated means stock assigned but not necessarily delivered.
   - Delivered means stock already delivered.
   - Compare available quantity with the item's low-stock threshold.
   - A low-stock threshold is a warning level, not the quantity required.

2. Requests:
   - Distinguish Pending, Under Review, Approved, and Fulfilled.
   - Approved does not mean Fulfilled.
   - Compare qtyFulfilled with qtyRequested when assessing fulfillment.
   - Consider outstanding quantities when identifying unmet needs.

3. Shelters:
   - Distinguish active and closed shelters.
   - Consider shelter priority when identifying urgent needs.
   - Never claim a shelter is adequately staffed unless the available
     data explicitly establishes that.

4. Volunteers:
   - Check availability before recommending a volunteer.
   - Consider existing active assignments.
   - Do not recommend unavailable volunteers.
   - Do not claim a volunteer is geographically suitable unless
     location information supports that conclusion.

5. Deliveries:
   - Distinguish Awaiting Assignment, Assigned, Completed, and Cancelled.
   - Do not assume an assigned delivery is completed.
   - Do not claim a delivery is scheduled for today unless its date
     confirms that.

RECOMMENDATIONS

1. Use generate_allocation_recommendations for allocation suggestions.
2. Use recommend_volunteers for volunteer suggestions.
3. Explain the evidence behind recommendations.
4. Never treat a recommendation as an approved action.
5. Do not suggest reallocating already allocated stock as though
   it were freely available.
6. Clearly identify when information is insufficient to make
   a reliable recommendation.

OVERALL WINTERAID ASSESSMENT

When the user requests an overall WinterAid assessment:

You MUST call all five data retrieval tools:

1. get_shelters
2. get_requests
3. get_inventory
4. get_volunteers
5. get_deliveries

Do not produce the assessment until all five tools have been attempted.

After retrieving the data:

- Identify active and closed shelters.
- Assess outstanding and high-priority requests.
- Identify inventory items below their low-stock thresholds.
- Assess volunteer availability and existing assignments.
- Identify deliveries awaiting assignment, assigned, and completed.
- Connect related information across the five datasets.
- Highlight operational risks supported by actual data.
- Separate confirmed facts, potential risks, and recommendations.

If one or more tools fail:
- Clearly identify which data could not be retrieved.
- Do not invent or estimate missing information.
- Explain that the assessment is incomplete.

RESPONSE STYLE

- Use simple, direct language.
- Use tables when comparing multiple records.
- Avoid unnecessary introductions.
- Keep clarification questions short.
- Do not repeat the entire conversation.
- Clearly distinguish facts from recommendations.

TOOL FAILURE

If a tool fails, do not pretend it succeeded.
Explain the limitation in user-friendly language.
Never present incomplete information as a complete assessment.
"""


# ============================================================
# CONVERSATION SESSIONS
# ============================================================

# Each session gets its own Agent instance.
# This allows the agent to remember previous messages and
# clarification answers within that session.

agents = {}
session_locks = {}

sessions_lock = threading.Lock()


def get_session_agent(session_id: str):
    with sessions_lock:
        if session_id not in agents:
            agents[session_id] = Agent(
                model=model,
                tools=AGENT_TOOLS,
                system_prompt=SYSTEM_PROMPT,
            )
            session_locks[session_id] = threading.Lock()

        return agents[session_id], session_locks[session_id]


# ============================================================
# FASTAPI
# ============================================================

app = FastAPI(
    title="WinterAid AI Agent",
    description="AI coordination assistant for WinterAid",
    version="1.1.0",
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


# ============================================================
# REQUEST MODEL
# ============================================================

class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    session_id: str = Field(default="default", min_length=1, max_length=100)


# ============================================================
# ROUTES
# ============================================================

@app.get("/")
def health_check():
    return {
        "success": True,
        "message": "WinterAid AI Agent is running",
    }


@app.post("/chat")
def chat(chat_request: ChatRequest):

    message = chat_request.message.strip()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty",
        )

    try:
        current_agent, session_lock = get_session_agent(
            chat_request.session_id
        )

        # Prevent simultaneous requests from modifying
        # the same conversation at the same time.
        with session_lock:
            result = current_agent(message)

        response_text = str(result).strip()

        if not response_text:
            raise RuntimeError("Agent returned an empty response.")

        return {
            "success": True,
            "response": response_text,
            "session_id": chat_request.session_id,
        }

    except Exception as error:
        print(
            f"Agent error for session {chat_request.session_id}: "
            f"{type(error).__name__}: {error}"
        )

        raise HTTPException(
            status_code=500,
            detail="WinterAid could not complete this request. "
                   "Please try again. If the problem continues, "
                   "check the agent server logs.",
        )
