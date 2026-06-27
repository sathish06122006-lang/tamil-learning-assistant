"""
Quiz Service — generates MCQ questions using local LLM via Ollama.
"""

import json
import re
from loguru import logger
from services.llm_service import LLMService

llm = LLMService()

QUIZ_PROMPT = """Generate exactly {count} multiple choice questions about "{topic}" for {subject} subject.
Difficulty: {difficulty}
Language: {language}

You MUST return ONLY a valid JSON array. No extra text before or after.
No markdown. No explanation. Just the JSON array.

Example format:
[
  {{
    "type": "mcq",
    "question": "What is 2 + 2?",
    "options": ["A) 3", "B) 4", "C) 5", "D) 6"],
    "answer": "B) 4",
    "explanation": "2 plus 2 equals 4"
  }}
]

Now generate {count} questions about "{topic}":"""


class QuizService:

    async def generate_quiz(
        self,
        topic: str,
        subject: str,
        difficulty: str = "medium",
        quiz_type: str = "mcq",
        count: int = 5,
        language: str = "english",
        context: str = "",
    ) -> list[dict]:
        return await self._generate_type(
            topic, subject, difficulty, "mcq", count, language, context
        )

    async def _generate_type(
        self,
        topic: str,
        subject: str,
        difficulty: str,
        quiz_type: str,
        count: int,
        language: str,
        context: str,
    ) -> list[dict]:
        prompt = QUIZ_PROMPT.format(
            count=count,
            quiz_type=quiz_type,
            topic=topic,
            subject=subject,
            difficulty=difficulty,
            language=language,
        )

        if context:
            prompt = f"Use this context:\n{context[:500]}\n\n{prompt}"

        try:
            raw = await llm.generate(
                system_prompt="You are a quiz creator. Output ONLY valid JSON arrays. No extra text.",
                user_message=prompt,
            )
            logger.info(f"LLM raw response: {raw[:200]}")
            questions = self._parse_json(raw, quiz_type)
            if questions:
                return questions
            else:
                logger.warning("No questions parsed, using fallback")
                return self._fallback_questions(topic, subject, count)
        except Exception as e:
            logger.error(f"Quiz generation failed: {e}")
            return self._fallback_questions(topic, subject, count)

    def _parse_json(self, raw: str, quiz_type: str) -> list[dict]:
        """Parse JSON from LLM output — handles incomplete JSON."""
        clean = re.sub(r"```(?:json)?", "", raw).strip()
        clean = clean.replace("```", "").strip()

        start = clean.find("[")
        if start == -1:
            raise ValueError("No JSON array found")

        json_str = clean[start:]

        try:
            end = json_str.rfind("]") + 1
            if end > 0:
                questions = json.loads(json_str[:end])
                return self._validate(questions, quiz_type)
        except json.JSONDecodeError:
            pass

        questions = []
        depth = 0
        current = ""
        in_string = False
        escape = False

        for char in json_str:
            if escape:
                current += char
                escape = False
                continue
            if char == "\\":
                escape = True
                current += char
                continue
            if char == '"' and not escape:
                in_string = not in_string
            if not in_string:
                if char == "{":
                    depth += 1
                elif char == "}":
                    depth -= 1
            current += char
            if depth == 0 and current.strip().startswith("{"):
                try:
                    q = json.loads(current.strip().rstrip(","))
                    if "question" in q and "answer" in q:
                        questions.append(q)
                except Exception:
                    pass
                current = ""

        return self._validate(questions, quiz_type)

    def _validate(self, questions: list, quiz_type: str) -> list[dict]:
        validated = []
        for q in questions:
            if "question" in q and "answer" in q:
                q.setdefault("type", quiz_type)
                q.setdefault("explanation", "")
                if "options" not in q:
                    q["options"] = ["A) Option 1", "B) Option 2", "C) Option 3", "D) Option 4"]
                validated.append(q)
        return validated

    def _fallback_questions(self, topic: str, subject: str, count: int) -> list[dict]:
        """Return basic questions if LLM fails."""
        basic_questions = {
            "maths": [
                {"question": "What is 15 x 4?", "options": ["A) 50", "B) 60", "C) 55", "D) 45"], "answer": "B) 60", "explanation": "15 multiplied by 4 equals 60"},
                {"question": "What is the square root of 144?", "options": ["A) 10", "B) 14", "C) 12", "D) 11"], "answer": "C) 12", "explanation": "12 x 12 = 144"},
                {"question": "What is 25% of 200?", "options": ["A) 25", "B) 75", "C) 100", "D) 50"], "answer": "D) 50", "explanation": "25% of 200 = 50"},
                {"question": "What is 7 squared?", "options": ["A) 14", "B) 49", "C) 42", "D) 56"], "answer": "B) 49", "explanation": "7 squared = 49"},
                {"question": "What is 100 divided by 4?", "options": ["A) 20", "B) 30", "C) 25", "D) 40"], "answer": "C) 25", "explanation": "100 divided by 4 = 25"},
            ],
            "science": [
                {"question": "What is the chemical symbol for water?", "options": ["A) WA", "B) H2O", "C) HO2", "D) W"], "answer": "B) H2O", "explanation": "Water is H2O"},
                {"question": "What planet is closest to the Sun?", "options": ["A) Venus", "B) Earth", "C) Mercury", "D) Mars"], "answer": "C) Mercury", "explanation": "Mercury is closest to Sun"},
                {"question": "What is the powerhouse of the cell?", "options": ["A) Nucleus", "B) Ribosome", "C) Mitochondria", "D) Vacuole"], "answer": "C) Mitochondria", "explanation": "Mitochondria produce energy"},
                {"question": "How many bones in human body?", "options": ["A) 206", "B) 196", "C) 216", "D) 186"], "answer": "A) 206", "explanation": "Adult body has 206 bones"},
                {"question": "What gas do plants absorb?", "options": ["A) Oxygen", "B) Nitrogen", "C) Carbon Dioxide", "D) Hydrogen"], "answer": "C) Carbon Dioxide", "explanation": "Plants absorb CO2"},
            ],
            "social": [
                {"question": "Who is the father of the Indian nation?", "options": ["A) Nehru", "B) Gandhi", "C) Bose", "D) Patel"], "answer": "B) Gandhi", "explanation": "Mahatma Gandhi is father of nation"},
                {"question": "What is the capital of India?", "options": ["A) Mumbai", "B) Chennai", "C) New Delhi", "D) Kolkata"], "answer": "C) New Delhi", "explanation": "New Delhi is capital of India"},
                {"question": "How many states are in India?", "options": ["A) 28", "B) 29", "C) 30", "D) 27"], "answer": "A) 28", "explanation": "India has 28 states"},
                {"question": "Which is the longest river in India?", "options": ["A) Yamuna", "B) Ganga", "C) Godavari", "D) Krishna"], "answer": "B) Ganga", "explanation": "Ganga is longest river"},
                {"question": "Who was the first President of India?", "options": ["A) Nehru", "B) Gandhi", "C) Rajendra Prasad", "D) Patel"], "answer": "C) Rajendra Prasad", "explanation": "Dr. Rajendra Prasad was first President"},
            ],
            "english": [
                {"question": "What is a noun?", "options": ["A) Action word", "B) Naming word", "C) Describing word", "D) Connecting word"], "answer": "B) Naming word", "explanation": "A noun is a naming word"},
                {"question": "What is a verb?", "options": ["A) Naming word", "B) Describing word", "C) Action word", "D) Connecting word"], "answer": "C) Action word", "explanation": "A verb is an action word"},
                {"question": "What is an adjective?", "options": ["A) Action word", "B) Naming word", "C) Connecting word", "D) Describing word"], "answer": "D) Describing word", "explanation": "An adjective describes a noun"},
                {"question": "How many letters are in the English alphabet?", "options": ["A) 24", "B) 26", "C) 28", "D) 25"], "answer": "B) 26", "explanation": "English alphabet has 26 letters"},
                {"question": "What is a synonym?", "options": ["A) Opposite word", "B) Same meaning word", "C) Action word", "D) Naming word"], "answer": "B) Same meaning word", "explanation": "Synonym means same meaning"},
            ],
            "cs": [
                {"question": "What does CPU stand for?", "options": ["A) Central Process Unit", "B) Computer Processing Unit", "C) Central Processing Unit", "D) Core Processing Unit"], "answer": "C) Central Processing Unit", "explanation": "CPU stands for Central Processing Unit"},
                {"question": "What is RAM?", "options": ["A) Read Access Memory", "B) Random Access Memory", "C) Read And Memory", "D) Random And Memory"], "answer": "B) Random Access Memory", "explanation": "RAM is Random Access Memory"},
                {"question": "What does HTML stand for?", "options": ["A) Hyper Text Markup Language", "B) High Text Markup Language", "C) Hyper Text Making Language", "D) High Text Making Language"], "answer": "A) Hyper Text Markup Language", "explanation": "HTML is Hyper Text Markup Language"},
                {"question": "What is a loop in programming?", "options": ["A) A variable", "B) A function", "C) Repeated execution of code", "D) A condition"], "answer": "C) Repeated execution of code", "explanation": "A loop repeats code execution"},
                {"question": "What does AI stand for?", "options": ["A) Automated Intelligence", "B) Artificial Intelligence", "C) Advanced Intelligence", "D) Applied Intelligence"], "answer": "B) Artificial Intelligence", "explanation": "AI stands for Artificial Intelligence"},
            ],
        }

        subject_key = subject.lower() if subject.lower() in basic_questions else "maths"
        questions = basic_questions.get(subject_key, basic_questions["maths"])

        return [
            {
                "type": "mcq",
                "question": q["question"],
                "options": q["options"],
                "answer": q["answer"],
                "explanation": q["explanation"],
            }
            for q in questions[:count]
        ]

    def score_quiz(self, questions: list[dict], student_answers: list[str]) -> dict:
        """Score a completed quiz."""
        correct = 0
        results = []
        for i, (q, ans) in enumerate(zip(questions, student_answers)):
            is_correct = ans.strip().lower() == q["answer"].strip().lower()
            if is_correct:
                correct += 1
            results.append({
                "question_num": i + 1,
                "question": q["question"],
                "your_answer": ans,
                "correct_answer": q["answer"],
                "is_correct": is_correct,
                "explanation": q.get("explanation", ""),
            })

        total = len(questions)
        score_pct = round((correct / total * 100) if total > 0 else 0, 1)
        xp_earned = correct * 10

        return {
            "score": correct,
            "total": total,
            "percentage": score_pct,
            "xp_earned": xp_earned,
            "grade": self._grade(score_pct),
            "results": results,
        }

    def _grade(self, pct: float) -> str:
        if pct >= 90:
            return "A+"
        elif pct >= 80:
            return "A"
        elif pct >= 70:
            return "B"
        elif pct >= 60:
            return "C"
        elif pct >= 50:
            return "D"
        else:
            return "F"