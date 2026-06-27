import React, { useState } from "react";
import api from "../utils/api";
import toast from "react-hot-toast";
import { Brain, CheckCircle, XCircle, Trophy, RotateCcw } from "lucide-react";

const SUBJECTS = ["maths","science","social","english","cs","general"];
const DIFFICULTIES = ["easy","medium","hard"];
const QUIZ_TYPES = ["mcq","true_false","fill_blank","short_answer","mixed"];

const initConfig = { topic:"", subject:"general", difficulty:"medium", quiz_type:"mcq", count:5, language:"english", use_rag:true };

export default function QuizPage() {
  const [config, setConfig] = useState(initConfig);
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const generateQuiz = async () => {
    if (!config.topic.trim()) { toast.error("Enter a topic"); return; }
    setLoading(true);
    setQuiz(null); setResult(null); setAnswers({});
    try {
      const res = await api.post("/api/quiz/generate", config);
      setQuiz(res.data);
      toast.success(`${res.data.questions.length} questions generated!`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Quiz generation failed");
    } finally { setLoading(false); }
  };

  const submitQuiz = async () => {
    const ansArray = quiz.questions.map((_, i) => answers[i] || "");
    setSubmitting(true);
    try {
      const res = await api.post("/api/quiz/submit", { quiz_id: quiz.quiz_id, answers: ansArray });
      setResult(res.data);
      if (res.data.new_badges?.length) toast.success(`🏅 New badge: ${res.data.new_badges.join(", ")}`);
    } catch (err) {
      toast.error("Submission failed");
    } finally { setSubmitting(false); }
  };

  const cfg = (k, v) => setConfig(p => ({ ...p, [k]: v }));

  // ── Result view ──────────────────────────────────────────────────────────
  if (result) return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="card text-center">
        <div className={`text-6xl font-bold mb-2 ${result.percentage >= 60 ? "text-green-400" : "text-red-400"}`}>
          {result.percentage}%
        </div>
        <div className="text-2xl font-bold text-white mb-1">Grade: {result.grade}</div>
        <div className="text-gray-400">{result.score}/{result.total} correct · +{result.xp_earned} XP</div>
        <div className="flex gap-2 justify-center mt-4">
          <button onClick={() => { setQuiz(null); setResult(null); setConfig(initConfig); }} className="btn-secondary flex items-center gap-2">
            <RotateCcw size={15} /> New Quiz
          </button>
        </div>
      </div>
      {result.results.map((r, i) => (
        <div key={i} className={`card border ${r.is_correct ? "border-green-700/40" : "border-red-700/40"}`}>
          <div className="flex items-start gap-3">
            {r.is_correct ? <CheckCircle size={18} className="text-green-400 mt-0.5 flex-shrink-0" /> : <XCircle size={18} className="text-red-400 mt-0.5 flex-shrink-0" />}
            <div className="flex-1">
              <div className="text-sm font-medium text-white mb-1">Q{r.question_num}. {r.question}</div>
              <div className="text-xs text-gray-400">Your answer: <span className={r.is_correct ? "text-green-400" : "text-red-400"}>{r.your_answer || "(no answer)"}</span></div>
              {!r.is_correct && <div className="text-xs text-gray-400">Correct: <span className="text-green-400">{r.correct_answer}</span></div>}
              {r.explanation && <div className="text-xs text-gray-500 mt-1 italic">{r.explanation}</div>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  // ── Quiz play view ───────────────────────────────────────────────────────
  if (quiz) return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">{quiz.topic}</h1>
        <span className="text-sm text-gray-500">{quiz.total_questions} questions</span>
      </div>
      {quiz.questions.map((q, i) => (
        <div key={i} className="card">
          <div className="text-sm font-semibold text-white mb-3">Q{i+1}. {q.question}</div>
          {q.type === "mcq" && q.options ? (
            <div className="space-y-2">
              {q.options.map((opt, oi) => (
                <button key={oi} onClick={() => setAnswers(p => ({ ...p, [i]: opt }))}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-sm border transition-all
                    ${answers[i] === opt ? "border-primary-500 bg-primary-600/15 text-primary-300" : "border-gray-700 bg-gray-800 text-gray-300 hover:border-gray-600"}`}>
                  {opt}
                </button>
              ))}
            </div>
          ) : q.type === "true_false" ? (
            <div className="flex gap-3">
              {["True","False"].map(opt => (
                <button key={opt} onClick={() => setAnswers(p => ({ ...p, [i]: opt }))}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all
                    ${answers[i] === opt ? "border-primary-500 bg-primary-600/15 text-primary-300" : "border-gray-700 bg-gray-800 text-gray-300 hover:border-gray-600"}`}>
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <input type="text" value={answers[i] || ""} onChange={e => setAnswers(p => ({ ...p, [i]: e.target.value }))}
              placeholder="Type your answer..." className="input" />
          )}
        </div>
      ))}
      <button onClick={submitQuiz} disabled={submitting}
        className="btn-primary w-full py-3 flex items-center justify-center gap-2">
        {submitting ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Trophy size={17} /> Submit Answers</>}
      </button>
    </div>
  );

  // ── Config view ──────────────────────────────────────────────────────────
  return (
    <div className="max-w-xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Brain size={24} className="text-primary-400" />
        <h1 className="text-2xl font-bold text-white">Quiz Generator</h1>
      </div>
      <div className="card space-y-4">
        <div>
          <label className="label">Topic *</label>
          <input className="input" placeholder="e.g. Photosynthesis, Algebra, French Revolution..." value={config.topic} onChange={e => cfg("topic", e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Subject</label>
            <select className="input" value={config.subject} onChange={e => cfg("subject", e.target.value)}>
              {SUBJECTS.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
            </select>
          </div>
          <div><label className="label">Difficulty</label>
            <select className="input" value={config.difficulty} onChange={e => cfg("difficulty", e.target.value)}>
              {DIFFICULTIES.map(d => <option key={d} value={d} className="capitalize">{d}</option>)}
            </select>
          </div>
          <div><label className="label">Quiz Type</label>
            <select className="input" value={config.quiz_type} onChange={e => cfg("quiz_type", e.target.value)}>
              {QUIZ_TYPES.map(t => <option key={t} value={t}>{t.replace("_"," ")}</option>)}
            </select>
          </div>
          <div><label className="label">Questions</label>
            <input type="number" min="3" max="20" className="input" value={config.count} onChange={e => cfg("count", parseInt(e.target.value))} />
          </div>
          <div><label className="label">Language</label>
            <select className="input" value={config.language} onChange={e => cfg("language", e.target.value)}>
              <option value="english">English</option>
              <option value="tamil">Tamil</option>
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={config.use_rag} onChange={e => cfg("use_rag", e.target.checked)} className="w-4 h-4 rounded text-primary-600" />
          <span className="text-sm text-gray-400">Use my uploaded documents (RAG)</span>
        </label>
        <button onClick={generateQuiz} disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
          {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Brain size={17} /> Generate Quiz</>}
        </button>
      </div>
    </div>
  );
}
