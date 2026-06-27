"""
AI Chat endpoint — uses RAG pipeline + local Ollama LLM.
Supports Tamil, English, and bilingual modes.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from datetime import datetime

from core.security import get_current_user
from core.database import history_col
from services.llm_service import LLMService
from services.translation_service import TranslationService

router = APIRouter()
llm = LLMService()
translator = TranslationService()


class ChatRequest(BaseModel):
    question: str
    language: str = "tamil"        # tamil | english | bilingual
    subject: str | None = None     # maths | science | social | english | cs
    level: str = "intermediate"    # simple | intermediate | academic
    use_rag: bool = True           # Use document context if available
    student_id: str | None = None


class ChatResponse(BaseModel):
    answer: str
    language: str
    sources: list[str] = []
    subject: str | None = None
    tokens_used: int = 0


# ── Prompt templates ──────────────────────────────────────────────────────────

SYSTEM_TAMIL = """நீங்கள் தமிழ் மாணவர்களுக்கான AI கற்றல் உதவியாளர். 
நீங்கள் தமிழ் மொழியில் தெளிவாகவும், எளிமையாகவும் விளக்கம் கொடுக்க வேண்டும்.
கேள்விகளுக்கு கல்வி ரீதியாகவும், படிக்க ஏதுவாகவும் பதில் அளிக்கவும்.
பதில்கள் {level} நிலையில் இருக்க வேண்டும்."""

SYSTEM_ENGLISH = """You are an AI learning assistant for Tamil-medium students.
Explain concepts clearly and in age-appropriate language.
Provide educational, accurate, and encouraging responses.
Use {level} level explanations."""

SYSTEM_BILINGUAL = """You are an AI learning assistant for Tamil-medium students.
Respond in both Tamil and English to help students understand better.
First explain in Tamil, then provide the key points in English.
Use {level} level explanations."""

LEVEL_MAP = {
    "simple": "simple/basic",
    "intermediate": "intermediate/standard",
    "academic": "advanced/academic",
}


def build_prompt(question: str, language: str, level: str, context: str = "") -> tuple[str, str]:
    """Build system prompt and user message for the LLM."""
    lvl = LEVEL_MAP.get(level, "intermediate")

    if language == "tamil":
        system = SYSTEM_TAMIL.format(level=lvl)
    elif language == "english":
        system = SYSTEM_ENGLISH.format(level=lvl)
    else:
        system = SYSTEM_BILINGUAL.format(level=lvl)

    user_msg = question
    if context:
        user_msg = f"""பின்வரும் சூழலை பயன்படுத்தி கேள்விக்கு பதிலளிக்கவும்:

சூழல் (Context):
{context}

கேள்வி (Question): {question}

தயவுசெய்து சூழலை அடிப்படையாக கொண்டு பதிலளிக்கவும். சூழலில் தகவல் இல்லை என்றால், உங்கள் அறிவை பயன்படுத்தவும்."""

    return system, user_msg


@router.post("/", response_model=ChatResponse)
async def chat(
    req: ChatRequest,
    current_user: dict = Depends(get_current_user),
):
    context = ""
    sources = []

    # RAG: retrieve relevant document chunks
    if req.use_rag:
        try:
            from rag.pipeline import rag_pipeline
            results = await rag_pipeline.retrieve(
                query=req.question,
                student_id=str(current_user["_id"]),
                subject=req.subject,
            )
            if results:
                context = "\n\n".join([r["text"] for r in results])
                sources = [r.get("source", "") for r in results if r.get("source")]
        except Exception as e:
            # RAG is optional; proceed without it
            pass

    system_prompt, user_message = build_prompt(
        req.question, req.language, req.level, context
    )

    try:
        answer = await llm.generate(
            system_prompt=system_prompt,
            user_message=user_message,
        )
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"LLM unavailable: {str(e)}")

    # Save to learning history
    await history_col().insert_one({
        "student_id": str(current_user["_id"]),
        "type": "chat",
        "question": req.question,
        "answer": answer[:500],  # Store preview
        "subject": req.subject,
        "language": req.language,
        "timestamp": datetime.utcnow(),
    })

    # Award XP
    from core.database import students_col
    await students_col().update_one(
        {"_id": current_user["_id"]},
        {"$inc": {"xp_points": 5}},
    )

    return ChatResponse(
        answer=answer,
        language=req.language,
        sources=list(set(sources)),
        subject=req.subject,
    )


@router.post("/translate")
async def translate_text(
    text: str,
    source_lang: str = "en",
    target_lang: str = "ta",
    current_user: dict = Depends(get_current_user),
):
    """Translate text between Tamil and English."""
    try:
        translated = await translator.translate(text, source_lang, target_lang)
        return {"original": text, "translated": translated, "target_language": target_lang}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
