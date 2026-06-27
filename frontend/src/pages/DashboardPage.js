import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { Bar } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from "chart.js";
import { MessageSquare, Brain, FileText, Camera, Zap, Flame, Trophy, TrendingUp, BookOpen } from "lucide-react";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const QUICK_ACTIONS = [
  { to: "/chat",  icon: MessageSquare, label: "AI Chat",    color: "from-blue-600 to-blue-700" },
  { to: "/quiz",  icon: Brain,         label: "Take Quiz",  color: "from-green-600 to-green-700" },
  { to: "/notes", icon: FileText,      label: "Get Notes",  color: "from-purple-600 to-purple-700" },
  { to: "/ocr",   icon: Camera,        label: "OCR Scan",   color: "from-orange-600 to-orange-700" },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/api/analytics/dashboard")
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const chartData = data ? {
    labels: data.charts.daily_activity.map(d => d.date.slice(5)),
    datasets: [{
      label: "Sessions",
      data: data.charts.daily_activity.map(d => d.sessions),
      backgroundColor: "rgba(163,33,208,0.6)",
      borderColor: "rgba(163,33,208,1)",
      borderWidth: 2,
      borderRadius: 6,
    }],
  } : null;

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Greeting */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            வணக்கம், {user?.name?.split(" ")[0]}! 👋
          </h1>
          <p className="text-gray-400 mt-0.5 text-sm">Ready to learn something new today?</p>
        </div>
        {data?.student && (
          <div className="hidden sm:flex items-center gap-2 bg-gray-900 border border-gray-800 rounded-xl px-4 py-2">
            <Flame size={16} className="text-orange-400" />
            <span className="text-sm font-semibold text-orange-400">{data.student.daily_streak} day streak</span>
          </div>
        )}
      </div>

      {/* XP & Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "XP Points", value: data?.student?.xp_points ?? 0, icon: Zap, color: "text-yellow-400" },
          { label: "Level", value: data?.student?.level ?? "Beginner", icon: Trophy, color: "text-primary-400" },
          { label: "Avg Score", value: `${data?.stats?.avg_quiz_score ?? 0}%`, icon: TrendingUp, color: "text-green-400" },
          { label: "Documents", value: data?.stats?.total_documents ?? 0, icon: BookOpen, color: "text-blue-400" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card flex items-center gap-3">
            <Icon size={20} className={color} />
            <div>
              <div className="text-lg font-bold text-white">{value}</div>
              <div className="text-xs text-gray-500">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {QUICK_ACTIONS.map(({ to, icon: Icon, label, color }) => (
            <Link key={to} to={to}
              className={`bg-gradient-to-br ${color} rounded-2xl p-4 flex flex-col items-center gap-2 
                         text-white font-semibold text-sm text-center hover:opacity-90 
                         transition-all duration-200 hover:scale-[1.02] shadow-lg`}>
              <Icon size={24} />
              {label}
            </Link>
          ))}
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Activity chart */}
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-4">Weekly Activity</h2>
          {chartData ? (
            <Bar data={chartData} options={{
              responsive: true,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: "#9ca3af" }, grid: { color: "#1f2937" } },
                y: { ticks: { color: "#9ca3af" }, grid: { color: "#1f2937" } },
              },
            }} />
          ) : <p className="text-gray-500 text-sm">No activity data yet</p>}
        </div>

        {/* Recommendations */}
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-4">Recommended Topics</h2>
          {data?.recommendations?.recommended_topics?.length > 0 ? (
            <div className="space-y-2">
              {data.recommendations.recommended_topics.map((rec, i) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-gray-800 rounded-xl">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    rec.priority === "high" ? "bg-red-400" : rec.priority === "medium" ? "bg-yellow-400" : "bg-green-400"
                  }`} />
                  <div>
                    <div className="text-sm text-white font-medium">{rec.topic}</div>
                    <div className="text-xs text-gray-500">{rec.reason}</div>
                  </div>
                  <Link to="/chat" className="ml-auto text-xs text-primary-400 hover:text-primary-300">Study →</Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">Upload documents and take quizzes to get personalized recommendations!</p>
          )}
        </div>
      </div>

      {/* Insights */}
      {data?.recommendations?.insights?.length > 0 && (
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-3">Insights</h2>
          <div className="space-y-2">
            {data.recommendations.insights.map((insight, i) => (
              <div key={i} className="text-sm text-gray-300 p-2 bg-gray-800/50 rounded-lg">{insight}</div>
            ))}
          </div>
        </div>
      )}

      {/* Badges */}
      {data?.student?.badges?.length > 0 && (
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-300 mb-3">Earned Badges</h2>
          <div className="flex flex-wrap gap-2">
            {data.student.badges.map((badge, i) => (
              <span key={i} className="badge bg-primary-600/20 text-primary-300 border border-primary-600/30 text-sm px-3 py-1">
                {badge}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
