import React, { useState, useRef, useEffect } from "react";
import api from "../utils/api";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import { Send, Globe, BookOpen } from "lucide-react";

const SUBJECTS = ["general","maths","science","social","english","cs"];
const LEVELS = [
  { value: "simple", label: "Simple" },
  { value: "intermediate", label: "Intermediate" },
  { value: "academic", label: "Academic" },
];

export default function ChatPage() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "வணக்கம்! 🙏 நான் உங்கள் AI கற்றல் உதவியாளர். கணிதம், அறிவியல், சமூக அறிவியல் அல்லது வேறு எந்த விஷயத்திலும் கேள்வி கேளுங்கள்!\n\n(Hello! I'm your AI learning assistant. Ask me anything about Maths, Science, Social Science, or any subject!)",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [language, setLanguage] = useState("tamil");
  const [subject, setSubject] = useState("general");
  const [level, setLevel] = useState("intermediate");
  const [useRag, setUseRag] = useState(true);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text) => {
    if (!text.trim() || loading) return;
    setInput("");

    const userMsg = { role: "user", content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await api.post("/api/chat/", {
        question: text,
        language,
        subject: subject !== "general" ? subject : null,
        level,
        use_rag: useRag,
      });

      const asstMsg = {
        role: "assistant",
        content: res.data.answer,
        sources: res.data.sources,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, asstMsg]);
    } catch (err) {
      const errorMsg = err.response?.data?.detail || "AI is not responding. Please try again.";
      toast.error(errorMsg);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "⚠️ மன்னிக்கவும், AI பதில் தர இயலவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.\n\n(Sorry, AI could not respond. Please try again in a moment.)",
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)] lg:h-[calc(100vh-3rem)] max-w-4xl mx-auto">
      {/* Controls */}
      <div className="flex flex-wrap gap-2 mb-4">
        {/* Language toggle */}
        <div className="flex bg-gray-900 border border-gray-800 rounded-xl p-1 gap-1">
          {["tamil","english","bilingual"].map(l => (
            <button key={l}
              onClick={() => setLanguage(l)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize
                ${language === l ? "bg-primary-600 text-white" : "text-gray-400 hover:text-gray-200"}`}>
              {l === "bilingual" ? "Bilingual" : l === "tamil" ? "தமிழ்" : "English"}
            </button>
          ))}
        </div>

        {/* Subject */}
        <select value={subject} onChange={e => setSubject(e.target.value)}
          className="bg-gray-900 border border-gray-800 text-gray-300 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 capitalize">
          {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
        </select>

        {/* Level */}
        <select value={level} onChange={e => setLevel(e.target.value)}
          className="bg-gray-900 border border-gray-800 text-gray-300 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500">
          {LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>

        {/* RAG toggle */}
        <button onClick={() => setUseRag(!useRag)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all
            ${useRag ? "border-primary-600/50 bg-primary-600/10 text-primary-400" : "border-gray-700 text-gray-500"}`}>
          <BookOpen size={13} />
          {useRag ? "RAG On" : "RAG Off"}
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-1">
        {messages.map((msg, i) => (
          <div key={i} className={`chat-bubble flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
            {/* Avatar */}
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold
              ${msg.role === "user" ? "bg-primary-600 text-white" : "bg-gray-800 text-primary-400 border border-gray-700"}`}>
              {msg.role === "user" ? "U" : "AI"}
            </div>

            {/* Bubble */}
            <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm
              ${msg.role === "user"
                ? "bg-primary-600 text-white rounded-tr-sm"
                : "bg-gray-900 border border-gray-800 text-gray-100 rounded-tl-sm"}`}>
              <div className={`prose prose-sm max-w-none prose-invert font-tamil`}>
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
              {msg.sources?.length > 0 && (
                <div className="mt-2 pt-2 border-t border-gray-700">
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <Globe size={11} /> Sources: {msg.sources.join(", ")}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="chat-bubble flex gap-3">
            <div className="w-8 h-8 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-primary-400 text-sm font-bold">AI</div>
            <div className="bg-gray-900 border border-gray-800 rounded-2xl rounded-tl-sm px-4 py-3">
              <div className="flex gap-1.5 items-center">
                {[0,1,2].map(i => (
                  <div key={i} className="w-2 h-2 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: `${i*0.15}s` }} />
                ))}
                <span className="text-xs text-gray-500 ml-2">AI யோசிக்கிறது...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 bg-gray-900 border border-gray-800 rounded-2xl p-2">
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="கேள்வி கேளுங்கள்... / Ask a question..."
          rows={1}
          className="flex-1 bg-transparent text-gray-100 text-sm placeholder-gray-600 resize-none focus:outline-none px-2 py-1.5 font-tamil"
          style={{ maxHeight: "120px" }}
        />
        <button
          onClick={() => sendMessage(input)}
          disabled={loading || !input.trim()}
          className="w-10 h-10 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition-all flex-shrink-0"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
