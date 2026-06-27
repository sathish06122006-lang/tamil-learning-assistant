"""
Notes API — AI-generated summaries, flashcards, and revision notes from uploaded documents.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from datetime import datetime

from core.security import get_current_user
from core.database import notes_col, students_col
from services.llm_service import LLMService

router = APIRouter()
llm = LLMService()


class GenerateNotesRequest(BaseModel):
    document_id: str | None = None
    topic: str | None = None
    subject: str = "general"
    language: str = "tamil"       # tamil | english | bilingual
    note_types: list[str] = ["summary", "key_points", "flashcards"]


NOTES_PROMPTS = {
    "summary": """Create a clear {lang} summary of the following content.
Make it concise, easy to understand for students.

Content:
{context}

Provide a well-structured summary:""",

    "key_points": """Extract the most important key points from the content below.
Format as a numbered list in {lang}.

Content:
{context}

Key Points:""",

    "flashcards": """Create 5-8 flashcards from the content below.
Return ONLY a JSON array like:
[{{"front": "Question", "back": "Answer"}}]

Content:
{context}

JSON flashcards:""",

    "revision_notes": """Create revision notes suitable for exam preparation in {lang}.
Include: main concepts, formulas (if any), important dates/names, and tips.

Content:
{context}

Revision Notes:""",
}

LANG_LABELS = {"tamil": "Tamil", "english": "English", "bilingual": "Tamil and English"}


@router.post("/generate")
async def generate_notes(
    req: GenerateNotesRequest,
    current_user: dict = Depends(get_current_user),
):
    """Generate AI-powered notes from a document or topic."""
    context = ""

    if req.document_id:
        try:
            from rag.pipeline import rag_pipeline
            results = await rag_pipeline.retrieve(
                query=req.topic or "main concepts summary",
                student_id=str(current_user["_id"]),
                top_k=8,
            )
            context = "\n\n".join([r["text"] for r in results])
        except Exception:
            pass

    if not context and req.topic:
        context = f"Topic: {req.topic}\nSubject: {req.subject}"

    if not context:
        raise HTTPException(status_code=400, detail="Provide a document_id or topic")

    lang = LANG_LABELS.get(req.language, "English")
    generated = {}

    for note_type in req.note_types:
        if note_type not in NOTES_PROMPTS:
            continue
        prompt = NOTES_PROMPTS[note_type].format(context=context[:3000], lang=lang)
        try:
            result = await llm.generate(
                system_prompt="You are an expert educational content creator for Tamil medium students.",
                user_message=prompt,
            )
            generated[note_type] = result
        except Exception as e:
            generated[note_type] = f"Error generating {note_type}: {str(e)}"

    # Parse flashcards JSON
    if "flashcards" in generated:
        import json, re
        raw = generated["flashcards"]
        try:
            clean = re.sub(r"```(?:json)?", "", raw).strip()
            start, end = clean.find("["), clean.rfind("]") + 1
            generated["flashcards"] = json.loads(clean[start:end]) if start != -1 else []
        except Exception:
            generated["flashcards"] = []

    # Save to DB
    note_record = {
        "student_id": str(current_user["_id"]),
        "document_id": req.document_id,
        "topic": req.topic,
        "subject": req.subject,
        "language": req.language,
        "notes": generated,
        "created_at": datetime.utcnow(),
    }
    result = await notes_col().insert_one(note_record)

    # Award XP
    await students_col().update_one(
        {"_id": current_user["_id"]}, {"$inc": {"xp_points": 15}}
    )

    return {
        "note_id": str(result.inserted_id),
        "topic": req.topic,
        "subject": req.subject,
        "language": req.language,
        "notes": generated,
    }


@router.get("/")
async def list_notes(current_user: dict = Depends(get_current_user)):
    notes = await notes_col().find(
        {"student_id": str(current_user["_id"])}
    ).sort("created_at", -1).limit(20).to_list(20)
    for n in notes:
        n["_id"] = str(n["_id"])
    return {"notes": notes, "count": len(notes)}


@router.get("/{note_id}")
async def get_note(note_id: str, current_user: dict = Depends(get_current_user)):
    from bson import ObjectId
    note = await notes_col().find_one({
        "_id": ObjectId(note_id),
        "student_id": str(current_user["_id"]),
    })
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    note["_id"] = str(note["_id"])
    return note
