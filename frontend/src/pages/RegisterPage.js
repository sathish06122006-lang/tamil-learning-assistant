import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";
import { UserPlus } from "lucide-react";

const CLASSES = ["6","7","8","9","10","11","12"];
const LANG_PREFS = [
  { value: "tamil", label: "Tamil" },
  { value: "english", label: "English" },
  { value: "bilingual", label: "Bilingual (Tamil + English)" },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "", email: "", password: "",
    student_class: "10", language_preference: "tamil",
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    try {
      await register(form);
      navigate("/dashboard");
      toast.success("Welcome to Tamil Learning Assistant!");
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map(d => d.msg).join(", ")
        : (typeof detail === "string" ? detail : JSON.stringify(detail) || "Registration failed");
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-br from-primary-500 to-tamil-orange rounded-2xl flex items-center justify-center text-white font-bold text-3xl mx-auto mb-4">
            த
          </div>
          <h1 className="text-2xl font-bold text-white">Create Account</h1>
          <p className="text-gray-400 mt-1 text-sm">Join thousands of Tamil medium students</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input className="input" placeholder="உங்கள் பெயர்"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" placeholder="your@email.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required />
            </div>
            <div>
              <label className="label">Password</label>
              <input type="password" className="input" placeholder="Min. 6 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Class</label>
                <select className="input" value={form.student_class}
                  onChange={(e) => setForm({ ...form, student_class: e.target.value })}>
                  {CLASSES.map(c => <option key={c} value={c}>Class {c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Language</label>
                <select className="input" value={form.language_preference}
                  onChange={(e) => setForm({ ...form, language_preference: e.target.value })}>
                  {LANG_PREFS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5">
              {loading
                ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <><UserPlus size={17} /> Create Account</>}
            </button>
          </form>
          <div className="mt-5 text-center text-sm text-gray-500">
            Already have an account?{" "}
            <Link to="/login" className="text-primary-400 hover:text-primary-300 font-medium">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
