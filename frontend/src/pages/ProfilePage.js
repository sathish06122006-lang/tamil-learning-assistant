import React, { useState, useEffect } from "react";
import api from "../utils/api";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

const LANGUAGES = [
  { value: "tamil",    label: "Tamil" },
  { value: "english",  label: "English" },
  { value: "bilingual",label: "Tamil + English" },
];
const CLASSES = ["6","7","8","9","10","11","12","College"];
const LEVEL_MAP = [
  { min: 0,    label: "Beginner",  color: "text-gray-400" },
  { min: 100,  label: "Explorer",  color: "text-blue-400" },
  { min: 300,  label: "Learner",   color: "text-green-400" },
  { min: 600,  label: "Scholar",   color: "text-yellow-400" },
  { min: 1000, label: "Master",    color: "text-orange-400" },
  { min: 2000, label: "Champion",  color: "text-purple-400" },
];

function getLevel(xp) {
  return LEVEL_MAP.reduce((cur, l) => xp >= l.min ? l : cur, LEVEL_MAP[0]);
}
function getNextLevel(xp) {
  return LEVEL_MAP.find(l => xp < l.min) || null;
}

export default function ProfilePage() {
  const { logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [editing, setEditing]   = useState(false);
  const [form, setForm]         = useState({});
  const [saving, setSaving]     = useState(false);
  const [pwForm, setPwForm]     = useState({ new_password: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [showPw, setShowPw]     = useState(false);

  useEffect(() => {
    api.get("/api/auth/me")
      .then(res => {
        const data = res.data;
        setProfile(data);
        setForm({
          name: data.name || "",
          student_class: data.student_class || "10",
          language_preference: data.language_preference || "tamil",
        });
      })
      .catch(() => toast.error("Failed to load profile"));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put("/api/auth/profile", form);
      setProfile(p => ({ ...p, ...form }));
      setEditing(false);
      toast.success("Profile updated!");
    } catch { toast.error("Update failed"); }
    finally { setSaving(false); }
  };

  const handlePasswordReset = async () => {
    if (!pwForm.new_password || pwForm.new_password !== pwForm.confirm) {
      toast.error("Passwords do not match"); return;
    }
    if (pwForm.new_password.length < 6) {
      toast.error("Password must be at least 6 characters"); return;
    }
    setPwSaving(true);
    try {
      await api.post("/api/auth/reset-password", {
        email: profile.email,
        new_password: pwForm.new_password,
      });
      toast.success("Password changed!");
      setPwForm({ new_password: "", confirm: "" });
      setShowPw(false);
    } catch { toast.error("Password reset failed"); }
    finally { setPwSaving(false); }
  };

  if (!profile) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"/>
    </div>
  );

  const xp = profile.xp_points || 0;
  const level = getLevel(xp);
  const nextLevel = getNextLevel(xp);
  const xpPct = nextLevel
    ? Math.min(100, Math.round((xp - level.min) / (nextLevel.min - level.min) * 100))
    : 100;
  const initials = (profile.name || "?").split(" ").map(w => w[0]).join("").toUpperCase().slice(0,2);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="text-2xl font-bold text-white mb-1">My Profile</h1>

      {/* Avatar + XP */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 flex items-center gap-5">
        <div className="w-16 h-16 rounded-full bg-purple-700 flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-white font-bold text-lg truncate">{profile.name}</h2>
          <p className="text-gray-400 text-sm">{profile.email}</p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className={`text-sm font-semibold ${level.color}`}>{level.label}</span>
            <span className="text-gray-600">·</span>
            <span className="text-gray-400 text-sm">{xp} XP</span>
            {(profile.daily_streak || 0) > 0 && (
              <><span className="text-gray-600">·</span>
              <span className="text-orange-400 text-sm">🔥 {profile.daily_streak} day streak</span></>
            )}
          </div>
          {nextLevel && (
            <div className="mt-2">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>Progress to {nextLevel.label}</span>
                <span>{nextLevel.min - xp} XP to go</span>
              </div>
              <div className="h-2 bg-gray-700 rounded-full">
                <div className="h-2 bg-purple-500 rounded-full transition-all" style={{width:`${xpPct}%`}}/>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Badges */}
      {(profile.badges || []).length > 0 && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
          <h3 className="text-white font-semibold text-sm mb-3">Badges earned</h3>
          <div className="flex gap-2 flex-wrap">
            {profile.badges.map((b, i) => (
              <span key={i} className="bg-purple-900 text-purple-300 px-3 py-1 rounded-full text-sm">{b}</span>
            ))}
          </div>
        </div>
      )}

      {/* Edit profile */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold text-sm">Profile information</h3>
          {!editing
            ? <button onClick={() => setEditing(true)} className="text-purple-400 hover:text-purple-300 text-sm font-medium">Edit</button>
            : <button onClick={() => setEditing(false)} className="text-gray-400 hover:text-gray-300 text-sm">Cancel</button>
          }
        </div>

        {editing ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Full name</label>
              <input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))}
                className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500"/>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Class / Grade</label>
              <select value={form.student_class} onChange={e => setForm(f => ({...f, student_class: e.target.value}))}
                className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm">
                {CLASSES.map(c => <option key={c} value={c}>Class {c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Language preference</label>
              <select value={form.language_preference} onChange={e => setForm(f => ({...f, language_preference: e.target.value}))}
                className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm">
                {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>
            <button onClick={handleSave} disabled={saving}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold rounded-lg py-2.5 text-sm flex items-center justify-center gap-2 transition">
              {saving ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/>Saving...</> : "Save changes"}
            </button>
          </div>
        ) : (
          <div className="space-y-0">
            {[
              ["Name", profile.name],
              ["Email", profile.email],
              ["Class", `Class ${profile.student_class || "—"}`],
              ["Language", LANGUAGES.find(l => l.value === profile.language_preference)?.label || profile.language_preference || "Tamil"],
              ["Member since", profile.created_at ? new Date(profile.created_at).toLocaleDateString() : "—"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between py-2.5 border-b border-gray-700 last:border-0">
                <span className="text-gray-400 text-sm">{label}</span>
                <span className="text-white text-sm">{value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Change password */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <button onClick={() => setShowPw(!showPw)} className="flex items-center justify-between w-full text-left">
          <h3 className="text-white font-semibold text-sm">Change password</h3>
          <svg className={`w-4 h-4 text-gray-400 transition-transform ${showPw ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
          </svg>
        </button>
        {showPw && (
          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">New password</label>
              <input type="password" value={pwForm.new_password} placeholder="Min. 6 characters"
                onChange={e => setPwForm(f => ({...f, new_password: e.target.value}))}
                className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500"/>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Confirm new password</label>
              <input type="password" value={pwForm.confirm} placeholder="Repeat password"
                onChange={e => setPwForm(f => ({...f, confirm: e.target.value}))}
                className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500"/>
            </div>
            <button onClick={handlePasswordReset} disabled={pwSaving}
              className="w-full bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white font-semibold rounded-lg py-2.5 text-sm flex items-center justify-center gap-2 transition">
              {pwSaving ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/>Changing...</> : "Change password"}
            </button>
          </div>
        )}
      </div>

      {/* Sign out */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <h3 className="text-white font-semibold text-sm mb-3">Account</h3>
        <button onClick={logout}
          className="w-full bg-red-900 hover:bg-red-800 border border-red-700 text-red-300 font-semibold rounded-lg py-2.5 text-sm flex items-center justify-center gap-2 transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
          Sign out
        </button>
      </div>
    </div>
  );
}

