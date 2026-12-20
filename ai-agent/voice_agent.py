
import logging
import os
from pathlib import Path

import httpx
from dotenv import load_dotenv

from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    StopResponse,
    cli,
)
from livekit.plugins import groq, silero

from livo_piper_tts import PiperTTS


BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("winteraid.voice")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
WINTERAID_CHAT_URL = os.getenv(
    "WINTERAID_CHAT_URL",
    "http://127.0.0.1:8000/chat",
)

if not GROQ_API_KEY:
    raise RuntimeError("GROQ_API_KEY is missing from ai-agent/.env")


server = AgentServer()


class WinterAidVoiceAgent(Agent):
    def __init__(self, session_id: str):
        self.session_id = session_id

        super().__init__(
            instructions=(
                "You are the voice interface for WinterAid. "
                "Do not answer users yourself. "
                "All user requests are processed by the WinterAid backend."
            )
        )

    async def on_user_turn_completed(self, turn_ctx, new_message):
        message = (new_message.text_content or "").strip()

        if not message:
            raise StopResponse()

        logger.info("User said: %s", message)

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(
                    WINTERAID_CHAT_URL,
                    json={
                        "message": message,
                        "session_id": self.session_id,
                    },
                )

                response.raise_for_status()
                data = response.json()

            answer = data.get("response")

            if not answer:
                logger.error("Unexpected backend response: %s", data)
                self.session.say(
                    "I couldn't get a response from WinterAid. Please try again."
                )
                raise StopResponse()

            logger.info("WinterAid backend response received.")

            # Speak the backend response directly without another LLM call.
            self.session.say(str(answer))

        except httpx.HTTPError:
            logger.exception("WinterAid backend request failed.")

            self.session.say(
                "I'm having trouble connecting to WinterAid. Please try again."
            )

        except Exception:
            logger.exception("Unexpected voice agent error.")

            self.session.say(
                "Something went wrong while processing your request."
            )

        raise StopResponse()


@server.rtc_session(agent_name="winteraid-coordinator")
async def entrypoint(ctx: JobContext):
    await ctx.connect()

    room_name = ctx.room.name
    session_id = room_name

    logger.info(
        "Starting WinterAid voice agent. Room=%s Session=%s",
        room_name,
        session_id,
    )

    session = AgentSession(
        stt=groq.STT(
            model="whisper-large-v3-turbo",
            api_key=GROQ_API_KEY,
            language="en",
        ),
        llm=None,
        vad=silero.VAD.load(),
        tts=PiperTTS(model_name="en_GB-alba-medium"),
    )

    await session.start(
        room=ctx.room,
        agent=WinterAidVoiceAgent(session_id=session_id),
    )

    logger.info("WinterAid voice agent is ready.")

    session.say(
        "Hello! I'm WinterAid's Coordinator Assistant. I'm ready to help."
    )


if __name__ == "__main__":
    cli.run_app(server)
