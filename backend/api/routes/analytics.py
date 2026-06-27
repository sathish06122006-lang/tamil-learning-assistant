"""Analytics API — learning progress, charts data, and recommendations."""

from fastapi import APIRouter, Depends
from datetime import datetime, timedelta
from collections import defaultdict

from core.security import get_current_user
from core.database import history_col, quizzes_col, students_col, documents_col
from services.recommendation_service import RecommendationService

router = APIRouter()
rec_svc = RecommendationService()


@router.get("/dashboard")
async def get_dashboard(current_user: dict = Depends(get_current_user)):
    """Full student dashboard data — progress, stats, recommendations."""
    student_id = str(current_user["_id"])

    # Recent quiz scores (last 7 days)
    week_ago = datetime.utcnow() - timedelta(days=7)
    recent_quizzes = await quizzes_col().find(
        {"student_id": student_id, "status": "completed", "completed_at": {"$gte": week_ago}}
    ).to_list(20)

    # Learning history (last 30 days)
    month_ago = datetime.utcnow() - timedelta(days=30)
    history = await history_col().find(
        {"student_id": student_id, "timestamp": {"$gte": month_ago}}
    ).sort("timestamp", -1).to_list(100)

    # Docs count
    doc_count = await documents_col().count_documents({"student_id": student_id})

    # Quiz stats
    avg_score = 0
    if recent_quizzes:
        avg_score = sum(q.get("percentage", 0) for q in recent_quizzes) / len(recent_quizzes)

    # Daily activity (last 7 days for chart)
    daily_activity = _daily_activity(history)

    # Subject performance
    subject_perf = _subject_performance(recent_quizzes)

    # Recommendations
    recommendations = await rec_svc.get_recommendations(student_id)

    # User level
    xp = current_user.get("xp_points", 0)
    level = rec_svc.get_level(xp)

    return {
        "student": {
            "name": current_user["name"],
            "xp_points": xp,
            "level": level,
            "daily_streak": current_user.get("daily_streak", 0),
            "badges": current_user.get("badges", []),
        },
        "stats": {
            "total_quizzes": len(recent_quizzes),
            "avg_quiz_score": round(avg_score, 1),
            "total_documents": doc_count,
            "chat_sessions": sum(1 for h in history if h.get("type") == "chat"),
        },
        "charts": {
            "daily_activity": daily_activity,
            "subject_performance": subject_perf,
        },
        "recommendations": recommendations,
    }


@router.get("/progress")
async def get_progress(
    days: int = 30,
    current_user: dict = Depends(get_current_user),
):
    """Detailed learning progress over time."""
    student_id = str(current_user["_id"])
    since = datetime.utcnow() - timedelta(days=days)

    quizzes = await quizzes_col().find(
        {"student_id": student_id, "status": "completed", "completed_at": {"$gte": since}}
    ).sort("completed_at", 1).to_list(100)

    # Build time series
    series = [
        {
            "date": q["completed_at"].strftime("%Y-%m-%d"),
            "score": q.get("percentage", 0),
            "subject": q.get("subject", "general"),
            "topic": q.get("topic", ""),
        }
        for q in quizzes
    ]

    # Improvement trend
    if len(series) >= 2:
        first_half = series[: len(series) // 2]
        second_half = series[len(series) // 2 :]
        first_avg = sum(s["score"] for s in first_half) / len(first_half)
        second_avg = sum(s["score"] for s in second_half) / len(second_half)
        trend = "improving" if second_avg > first_avg else "declining" if second_avg < first_avg else "stable"
    else:
        trend = "insufficient_data"

    return {"series": series, "trend": trend, "days": days}


@router.get("/leaderboard")
async def get_leaderboard(limit: int = 10):
    """Top students by XP points."""
    top = await students_col().find(
        {}, {"name": 1, "xp_points": 1, "daily_streak": 1, "badges": 1}
    ).sort("xp_points", -1).limit(limit).to_list(limit)

    return [
        {
            "rank": i + 1,
            "name": s["name"],
            "xp_points": s.get("xp_points", 0),
            "daily_streak": s.get("daily_streak", 0),
            "badge_count": len(s.get("badges", [])),
        }
        for i, s in enumerate(top)
    ]


def _daily_activity(history: list) -> list[dict]:
    counts = defaultdict(int)
    for h in history:
        ts = h.get("timestamp")
        if ts:
            counts[ts.strftime("%Y-%m-%d")] += 1

    # Fill last 7 days
    result = []
    for i in range(6, -1, -1):
        day = (datetime.utcnow() - timedelta(days=i)).strftime("%Y-%m-%d")
        result.append({"date": day, "sessions": counts.get(day, 0)})
    return result


def _subject_performance(quizzes: list) -> list[dict]:
    subject_scores = defaultdict(list)
    for q in quizzes:
        subject_scores[q.get("subject", "general")].append(q.get("percentage", 0))

    return [
        {
            "subject": subject,
            "avg_score": round(sum(scores) / len(scores), 1),
            "count": len(scores),
        }
        for subject, scores in subject_scores.items()
    ]
