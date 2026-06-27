from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from datetime import datetime

from core.security import get_current_user
from core.database import quizzes_col, students_col
from services.quiz_service import QuizService

router = APIRouter()
quiz_svc = QuizService()


class GenerateQuizRequest(BaseModel):
    topic: str
    subject: str = "general"
    difficulty: str = "medium"        # easy | medium | hard
    quiz_type: str = "mcq"            # mcq | true_false | fill_blank | short_answer | mixed
    count: int = 5
    language: str = "english"
    use_rag: bool = True              # Use uploaded documents as context


class SubmitAnswersRequest(BaseModel):
    quiz_id: str
    answers: list[str]


@router.post("/generate")
async def generate_quiz(
    req: GenerateQuizRequest,
    current_user: dict = Depends(get_current_user),
):
    """Generate a quiz using local LLM + optional RAG context."""
    context = ""

    # Get RAG context if enabled
    if req.use_rag:
        try:
            from rag.pipeline import rag_pipeline
            results = await rag_pipeline.retrieve(
                query=f"{req.topic} {req.subject}",
                student_id=str(current_user["_id"]),
                subject=req.subject,
            )
            if results:
                context = "\n\n".join([r["text"] for r in results[:3]])
        except Exception:
            pass

    questions = await quiz_svc.generate_quiz(
        topic=req.topic,
        subject=req.subject,
        difficulty=req.difficulty,
        quiz_type=req.quiz_type,
        count=req.count,
        language=req.language,
        context=context,
    )

    # Save quiz to DB
    quiz_record = {
        "student_id": str(current_user["_id"]),
        "topic": req.topic,
        "subject": req.subject,
        "difficulty": req.difficulty,
        "quiz_type": req.quiz_type,
        "language": req.language,
        "questions": questions,
        "status": "pending",
        "created_at": datetime.utcnow(),
    }
    result = await quizzes_col().insert_one(quiz_record)

    return {
        "quiz_id": str(result.inserted_id),
        "topic": req.topic,
        "questions": [
            {k: v for k, v in q.items() if k != "answer"}
            for q in questions
        ],  # Don't send answers to client
        "total_questions": len(questions),
    }


@router.post("/submit")
async def submit_quiz(
    req: SubmitAnswersRequest,
    current_user: dict = Depends(get_current_user),
):
    """Submit answers and get scored results."""
    from bson import ObjectId

    quiz = await quizzes_col().find_one({
        "_id": ObjectId(req.quiz_id),
        "student_id": str(current_user["_id"]),
    })
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    result = quiz_svc.score_quiz(quiz["questions"], req.answers)

    # Update quiz record
    await quizzes_col().update_one(
        {"_id": ObjectId(req.quiz_id)},
        {
            "$set": {
                "status": "completed",
                "score": result["score"],
                "percentage": result["percentage"],
                "completed_at": datetime.utcnow(),
            }
        },
    )

    # Award XP
    xp = result["xp_earned"]
    await students_col().update_one(
        {"_id": current_user["_id"]},
        {"$inc": {"xp_points": xp}},
    )

    # Check new badges
    from services.recommendation_service import RecommendationService
    rec = RecommendationService()
    updated_user = await students_col().find_one({"_id": current_user["_id"]})
    new_badges = rec.check_badges(updated_user)
    if new_badges:
        await students_col().update_one(
            {"_id": current_user["_id"]},
            {"$addToSet": {"badges": {"$each": new_badges}}},
        )

    return {**result, "new_badges": new_badges, "xp_earned": xp}


@router.get("/history")
async def quiz_history(
    current_user: dict = Depends(get_current_user),
    subject: str | None = None,
    limit: int = 10,
):
    query = {"student_id": str(current_user["_id"]), "status": "completed"}
    if subject:
        query["subject"] = subject

    quizzes = await quizzes_col().find(query).sort("completed_at", -1).limit(limit).to_list(limit)
    for q in quizzes:
        q["_id"] = str(q["_id"])
        q.pop("questions", None)  # Omit full questions from list view
    return {"quizzes": quizzes}
