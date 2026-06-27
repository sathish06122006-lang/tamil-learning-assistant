"""
Recommendation Engine — suggests topics, questions, and study plans
based on quiz scores, weak areas, study time, and learning history.
"""

from datetime import datetime, timedelta
from collections import defaultdict
from core.database import history_col, quizzes_col
from loguru import logger


SUBJECT_TOPICS = {
    "maths": ["Algebra", "Geometry", "Trigonometry", "Statistics", "Number Theory"],
    "science": {
        "physics": ["Motion", "Light", "Electricity", "Heat", "Sound"],
        "chemistry": ["Atoms", "Chemical Reactions", "Periodic Table", "Acids and Bases"],
        "biology": ["Cell Biology", "Photosynthesis", "Human Body", "Ecology", "Genetics"],
    },
    "social": ["History", "Geography", "Civics", "Economics"],
    "english": ["Grammar", "Vocabulary", "Reading Comprehension", "Writing"],
    "cs": ["Programming Basics", "Python", "Algorithms", "AI Fundamentals"],
}

XP_THRESHOLDS = {
    "Beginner": 0,
    "Explorer": 100,
    "Learner": 300,
    "Scholar": 600,
    "Master": 1000,
    "Champion": 2000,
}


class RecommendationService:

    async def get_recommendations(self, student_id: str) -> dict:
        """Generate personalized recommendations for a student."""
        cutoff = datetime.utcnow() - timedelta(days=30)
        quizzes = await quizzes_col().find(
            {"student_id": student_id, "timestamp": {"$gte": cutoff}}
        ).to_list(50)

        history = await history_col().find(
            {"student_id": student_id}
        ).sort("timestamp", -1).limit(100).to_list(100)

        weak_areas = self._find_weak_areas(quizzes)
        strong_areas = self._find_strong_areas(quizzes)
        recent_topics = self._get_recent_topics(history)
        study_time = self._calc_study_time(history)

        next_topics = self._recommend_topics(weak_areas, recent_topics)
        daily_plan = self._generate_daily_plan(weak_areas, strong_areas, study_time)
        practice_qs = self._recommend_practice(weak_areas)

        return {
            "weak_areas": weak_areas,
            "strong_areas": strong_areas,
            "recommended_topics": next_topics,
            "daily_study_plan": daily_plan,
            "practice_suggestions": practice_qs,
            "study_time_today_mins": study_time,
            "insights": self._generate_insights(weak_areas, strong_areas, study_time),
        }

    def _find_weak_areas(self, quizzes: list) -> list[dict]:
        subject_scores = defaultdict(list)
        for quiz in quizzes:
            subject = quiz.get("subject", "general")
            pct = quiz.get("percentage", 0)
            subject_scores[subject].append(pct)

        weak = []
        for subject, scores in subject_scores.items():
            avg = sum(scores) / len(scores)
            if avg < 60:
                weak.append({
                    "subject": subject,
                    "avg_score": round(avg, 1),
                    "attempts": len(scores),
                    "priority": "high" if avg < 40 else "medium",
                })
        return sorted(weak, key=lambda x: x["avg_score"])

    def _find_strong_areas(self, quizzes: list) -> list[dict]:
        subject_scores = defaultdict(list)
        for quiz in quizzes:
            subject = quiz.get("subject", "general")
            pct = quiz.get("percentage", 0)
            subject_scores[subject].append(pct)

        strong = []
        for subject, scores in subject_scores.items():
            avg = sum(scores) / len(scores)
            if avg >= 75:
                strong.append({
                    "subject": subject,
                    "avg_score": round(avg, 1),
                    "attempts": len(scores),
                })
        return sorted(strong, key=lambda x: x["avg_score"], reverse=True)

    def _get_recent_topics(self, history: list) -> list[str]:
        topics = []
        for h in history[:20]:
            topic = h.get("subject") or h.get("topic")
            if topic and topic not in topics:
                topics.append(topic)
        return topics

    def _calc_study_time(self, history: list) -> int:
        today = datetime.utcnow().date()
        today_sessions = [
            h for h in history
            if h.get("timestamp") and h["timestamp"].date() == today
        ]
        return len(today_sessions) * 3

    def _recommend_topics(self, weak_areas: list, recent_topics: list) -> list[dict]:
        recommendations = []

        for area in weak_areas[:3]:
            subject = area["subject"]
            topics = SUBJECT_TOPICS.get(subject, [])
            if isinstance(topics, dict):
                all_t = []
                for sub_topics in topics.values():
                    all_t.extend(sub_topics)
                topics = all_t

            for topic in topics[:2]:
                if topic not in recent_topics:
                    recommendations.append({
                        "topic": topic,
                        "subject": subject,
                        "reason": f"Strengthen your {subject} skills",
                        "priority": area["priority"],
                    })

        if len(recommendations) < 5:
            recommendations.append({
                "topic": "Revision — Today's Lessons",
                "subject": "general",
                "reason": "Daily revision improves retention",
                "priority": "low",
            })

        return recommendations[:5]

    def _generate_daily_plan(self, weak_areas: list, strong_areas: list, study_time: int) -> list[dict]:
        plan = []
        remaining_mins = max(0, 90 - study_time)

        if weak_areas:
            plan.append({
                "time": "30 min",
                "activity": f"Focus study: {weak_areas[0]['subject'].title()}",
                "type": "weak_area",
            })
            remaining_mins -= 30

        plan.append({
            "time": "20 min",
            "activity": "Practice quiz on today's topic",
            "type": "quiz",
        })

        if strong_areas and remaining_mins > 15:
            plan.append({
                "time": "20 min",
                "activity": f"Advanced practice: {strong_areas[0]['subject'].title()}",
                "type": "advanced",
            })

        plan.append({
            "time": "10 min",
            "activity": "Review flashcards",
            "type": "revision",
        })

        return plan

    def _recommend_practice(self, weak_areas: list) -> list[str]:
        suggestions = []
        for area in weak_areas[:3]:
            suggestions.append(
                f"Take a {area['subject'].title()} quiz to improve your {area['avg_score']}% score"
            )
        if not suggestions:
            suggestions = [
                "Take a mixed quiz to test your knowledge",
                "Upload your textbook for AI-powered notes",
                "Practice with yesterday's topics",
            ]
        return suggestions

    def _generate_insights(self, weak_areas: list, strong_areas: list, study_time: int) -> list[str]:
        insights = []
        if study_time < 30:
            insights.append("📚 You've studied less than 30 minutes today. Try to reach 90 minutes!")
        elif study_time >= 90:
            insights.append("🌟 Excellent! You've hit your 90-minute daily goal!")

        if weak_areas:
            insights.append(
                f"⚠️ Focus on {weak_areas[0]['subject'].title()} — your average score is {weak_areas[0]['avg_score']}%"
            )
        if strong_areas:
            insights.append(
                f"✅ You're doing great in {strong_areas[0]['subject'].title()} with {strong_areas[0]['avg_score']}%!"
            )
        return insights

    def get_level(self, xp: int) -> str:
        level = "Beginner"
        for lvl, threshold in XP_THRESHOLDS.items():
            if xp >= threshold:
                level = lvl
        return level

    def check_badges(self, student: dict) -> list[str]:
        """Check and return newly earned badges."""
        if student is None:
            return []
        new_badges = []
        existing = set(student.get("badges", []))
        xp = student.get("xp_points", 0)
        streak = student.get("daily_streak", 0)

        badge_rules = {
            "First Step 🎯": xp >= 10,
            "Week Warrior 🔥": streak >= 7,
            "Month Master 📅": streak >= 30,
            "Scholar 📖": xp >= 600,
            "Champion 🏆": xp >= 2000,
        }

        for badge, condition in badge_rules.items():
            if condition and badge not in existing:
                new_badges.append(badge)

        return new_badges
