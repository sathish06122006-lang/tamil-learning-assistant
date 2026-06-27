import React, { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  LayoutDashboard, MessageSquare, Brain, FileText,
  Camera, BarChart2, FolderOpen, User, LogOut,
  Menu, X, Zap, Flame, ChevronRight
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/chat",      icon: MessageSquare,   label: "AI Chat" },
  { to: "/quiz",      icon: Brain,           label: "Quiz" },
  { to: "/notes",     icon: FileText,        label: "Smart Notes" },
  { to: "/ocr",       icon: Camera,          label: "OCR Learning" },
  { to: "/documents", icon: FolderOpen,      label: "Documents" },
  { to: "/analytics", icon: BarChart2,       label: "Analytics" },
  { to: "/profile",   icon: User,            label: "Profile" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-30 w-64 bg-gray-900 border-r border-gray-800
        flex flex-col transition-transform duration-300
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
      `}>
        {/* Logo */}
        <div className="p-5 border-b border-gray-800 flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-primary-500 to-tamil-orange rounded-xl flex items-center justify-center text-white font-bold text-lg">
            த
          </div>
          <div>
            <div className="font-bold text-white text-sm leading-tight">Tamil Learning</div>
            <div className="text-xs text-gray-500">AI Assistant</div>
          </div>
          <button className="ml-auto lg:hidden text-gray-400" onClick={() => setSidebarOpen(false)}>
            <X size={18} />
          </button>
        </div>

        {/* User XP badge */}
        {user && (
          <div className="mx-4 mt-4 p-3 bg-gray-800 rounded-xl border border-gray-700">
            <div className="flex items-center gap-2 mb-2">
              <Zap size={14} className="text-tamil-gold" />
              <span className="text-xs text-gray-400 font-medium">{user.name}</span>
              <span className="ml-auto text-xs text-primary-400 font-bold">{user.xp_points || 0} XP</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Flame size={13} className="text-orange-400" />
              <span className="text-xs text-orange-400 font-medium">{user.daily_streak || 0} day streak</span>
            </div>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 p-3 mt-2 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group
                 ${isActive
                   ? "bg-primary-600/20 text-primary-400 border border-primary-600/30"
                   : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
                 }`
              }
            >
              <Icon size={17} />
              <span>{label}</span>
              <ChevronRight size={13} className="ml-auto opacity-0 group-hover:opacity-50 transition-opacity" />
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div className="p-4 border-t border-gray-800">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-150"
          >
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile topbar */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 bg-gray-900 border-b border-gray-800">
          <button onClick={() => setSidebarOpen(true)} className="text-gray-400 hover:text-gray-200">
            <Menu size={22} />
          </button>
          <span className="font-semibold text-white">Tamil Learning Assistant</span>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
