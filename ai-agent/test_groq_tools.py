
import os
import json
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).with_name(".env"))

client = OpenAI(
    api_key=os.getenv("GROQ_API_KEY"),
    base_url="https://api.groq.com/openai/v1",
)

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_inventory",
            "description": "Get current inventory levels.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
            },
        },
    }
]

messages = [
    {
        "role": "user",
        "content": "Check the inventory. Use get_inventory and then summarize the result."
    }
]

print("\nSTEP 1: Calling Groq model...")

first = client.chat.completions.create(
    model="openai/gpt-oss-20b",
    messages=messages,
    tools=tools,
    tool_choice="auto",
    max_tokens=1024,
    extra_body={"include_reasoning": False},
)

assistant_message = first.choices[0].message

print("First response:")
print("Content:", repr(assistant_message.content))
print("Tool calls:", assistant_message.tool_calls)

if not assistant_message.tool_calls:
    print("\nModel did not request a tool.")
    raise SystemExit(1)

messages.append(
    assistant_message.model_dump(exclude_none=True)
)

for tool_call in assistant_message.tool_calls:
    if tool_call.function.name == "get_inventory":

        # Simulated tool result for this integration test.
        inventory = [
            {"item": "Blankets", "available": 38, "threshold": 100},
            {"item": "Medical Kits", "available": 45, "threshold": 50},
            {"item": "Winter Jackets", "available": 13, "threshold": 60},
        ]

        messages.append({
            "role": "tool",
            "tool_call_id": tool_call.id,
            "content": json.dumps(inventory),
        })

print("\nSTEP 2: Requesting final answer...")

final = client.chat.completions.create(
    model="openai/gpt-oss-20b",
    messages=messages,
    max_tokens=1024,
    extra_body={"include_reasoning": False},
)

final_message = final.choices[0].message

print("\n========== FINAL RESULT ==========")
print("Content:", repr(final_message.content))
print("Finish reason:", final.choices[0].finish_reason)
print("Reasoning:", repr(getattr(final_message, "reasoning", None)))
print("==================================")
