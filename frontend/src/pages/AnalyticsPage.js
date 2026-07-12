import React, { useState, useEffect } from "react";
import api from "../utils/api";
import toast from "react-hot-toast";

function StatCard({ label, value, sub, color = "text-white" }) {
  return (
    <div className="bg-gray-800 border border-gray-700 rounded-xl p-5 text-center">
      <p className={`text-3xl font-bold ${color}`}>{value}</p>
      <p className="text-gray-400 text-xs mt-1">{label}</p>
      {sub && <p className="text-gray-500 text-xs mt-0.5">{sub}</p>}
    </div>
  );
}

function BarChart({ data, max }) {
  return (
    <div className="space-y-3">
      {data.map(d => (
        <div key={d.label} className="flex items-center gap-3">
          <span className="text-gray-400 text-xs w-24 text-right flex-shrink-0">{d.label}</span>
          <div className="flex-1 bg-gray-700 rounded-full h-5 overflow-hidden">
            <div className="h-5 rounded-full flex items-center justify-end pr-2 transition-all duration-500"
              style={{ width: `${Math.max(4, (d.value / max) * 100)}%`, background: d.color || "#7c3aed" }}>
              <span className="text-white text-xs font-medium">{d.value}%</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [quizHistory, setQuizHistory] = useState([]);
  const [recommendations, setRecommendations] = useState(null);
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [analyticsRes, quizRes, recRes] = await Promise.allSettled([
          api.get("/api/analytics/summary", { headers }),
          api.get("/api/quiz/history?limit=10", { headers }),
          api.get("/api/analytics/recommendations", { headers }),
        ]);
        if (analyticsRes.status === "fulfilled") setAnalytics(analyticsRes.value.data);
        if (quizRes.status === "fulfilled") setQuizHistory(quizRes.value.data.quizzes || []);
        if (recRes.status === "fulfilled") setRecommendations(recRes.value.data);
      } catch { toast.error("Failed to load analytics"); }
      finally { setLoading(false); }
    };
    fetchAll();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const subjectData = analytics?.subject_scores || [
    { label: "Mathematics", value: 85, color: "#7c3aed" },
    { label: "Science", value: 72, color: "#0891b2" },
    { label: "Social", value: 78, color: "#059669" },
    { label: "English", value: 68, color: "#d97706" },
    { label: "CS", value: 90, color: "#db2777" },
  ];

  const gradeBadge = (pct) => {
    if (pct >= 90) return "bg-green-900 text-green-300";
    if (pct >= 75) return "bg-blue-900 text-blue-300";
    if (pct >= 60) return "bg-yellow-900 text-yellow-300";
    return "bg-red-900 text-red-300";
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-white mb-1">Progress Analytics</h1>
      <p className="text-gray-400 text-sm mb-6">Track your learning journey and identify areas to improve</p>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total quizzes" value={analytics?.total_quizzes ?? quizHistory.length} color="text-white" />
        <StatCard label="Avg score" value={`${analytics?.avg_score ?? 0}%`} color="text-purple-400" />
        <StatCard label="Best subject" value={analytics?.best_subject ?? "—"} color="text-green-400" />
        <StatCard label="Study sessions" value={analytics?.total_sessions ?? "—"} color="text-blue-400" />
      </div>

      {/* Subject performance chart */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <h2 className="text-white font-semibold text-sm mb-4">Subject performance</h2>
        <BarChart data={subjectData} max={100} />
      </div>

      {/* Recommendations */}
      {recommendations && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {recommendations.weak_areas?.length > 0 && (
            <div className="bg-gray-800 border border-red-800 rounded-xl p-5">
              <h3 className="text-red-300 font-semibold text-sm mb-3 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                Needs improvement
              </h3>
              <div className="space-y-2">
                {recommendations.weak_areas.map((a, i) => (
                  <div key={i} className="flex items-center justify-between bg-gray-700 rounded-lg px-3 py-2">
                    <span className="text-gray-200 text-sm capitalize">{a.subject}</span>
                    <span className="text-red-400 text-sm font-semibold">{a.avg_score}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {recommendations.strong_areas?.length > 0 && (
            <div className="bg-gray-800 border border-green-800 rounded-xl p-5">
              <h3 className="text-green-300 font-semibold text-sm mb-3 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Strong areas
              </h3>
              <div className="space-y-2">
                {recommendations.strong_areas.map((a, i) => (
                  <div key={i} className="flex items-center justify-between bg-gray-700 rounded-lg px-3 py-2">
                    <span className="text-gray-200 text-sm capitalize">{a.subject}</span>
                    <span className="text-green-400 text-sm font-semibold">{a.avg_score}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI insights */}
      {recommendations?.insights?.length > 0 && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
          <h3 className="text-white font-semibold text-sm mb-3">AI insights</h3>
          <div className="space-y-2">
            {recommendations.insights.map((ins, i) => (
              <div key={i} className="bg-gray-700 rounded-lg px-4 py-3 text-gray-300 text-sm">{ins}</div>
            ))}
          </div>
        </div>
      )}

      {/* Quiz history table */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <h2 className="text-white font-semibold text-sm mb-4">Recent quiz history</h2>
        {quizHistory.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">No quizzes taken yet — go to the Quiz page to start!</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 text-xs border-b border-gray-700">
                  <th className="text-left py-2 pr-4">Topic</th>
                  <th className="text-left py-2 pr-4">Subject</th>
                  <th className="text-left py-2 pr-4">Difficulty</th>
                  <th className="text-left py-2 pr-4">Score</th>
                  <th className="text-left py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {quizHistory.map(q => (
                  <tr key={q._id} className="border-b border-gray-700 last:border-0">
                    <td className="py-3 pr-4 text-white font-medium capitalize">{q.topic}</td>
                    <td className="py-3 pr-4 text-gray-400 capitalize">{q.subject}</td>
                    <td className="py-3 pr-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                        q.difficulty === "easy" ? "bg-green-900 text-green-300" :
                        q.difficulty === "hard" ? "bg-red-900 text-red-300" :
                        "bg-yellow-900 text-yellow-300"}`}>{q.difficulty}</span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${gradeBadge(q.percentage || 0)}`}>
                        {q.percentage ?? 0}%
                      </span>
                    </td>
                    <td className="py-3 text-gray-500 text-xs">
                      {q.completed_at ? new Date(q.completed_at).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
