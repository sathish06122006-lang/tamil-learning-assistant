import React, { useState, useRef } from "react";
import api from "../utils/api";
import toast from "react-hot-toast";

export default function OCRPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [useEasyOCR, setUseEasyOCR] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [actionLoading, setActionLoading] = useState("");
  const [actionResult, setActionResult] = useState(null);
  const fileRef = useRef();

  const handleFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const allowed = [".png", ".jpg", ".jpeg", ".pdf"];
    const ext = "." + f.name.split(".").pop().toLowerCase();
    if (!allowed.includes(ext)) { toast.error("Only image (PNG/JPG) or PDF files"); return; }
    setFile(f);
    setResult(null);
    setActionResult(null);
    if (ext !== ".pdf") {
      const url = URL.createObjectURL(f);
      setPreview(url);
    } else {
      setPreview(null);
    }
  };

  const handleExtract = async () => {
    if (!file) { toast.error("Please select a file"); return; }
    setLoading(true);
    setResult(null);
    setActionResult(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("use_easyocr", useEasyOCR);
      const token = localStorage.getItem("token");
      const res = await api.post("/api/ocr/extract", form, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });
      setResult(res.data);
      toast.success("Text extracted successfully!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "OCR extraction failed");
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (action) => {
    if (!result?.text) return;
    setActionLoading(action);
    setActionResult(null);
    try {
      const token = localStorage.getItem("token");
      let prompt = "";
      if (action === "translate") prompt = `Translate the following text to Tamil:\n\n${result.text}`;
      if (action === "summarize") prompt = `Summarize the following text in Tamil and English:\n\n${result.text}`;
      if (action === "explain") prompt = `Explain the following content simply for a student:\n\n${result.text}`;
      if (action === "quiz") prompt = `Generate 5 MCQ questions based on the following content:\n\n${result.text}`;

      const res = await api.post("/api/chat/", {
        question: prompt,
        language: action === "translate" ? "tamil" : "bilingual",
        use_rag: false,
      }, { headers: { Authorization: `Bearer ${token}` } });
      setActionResult({ action, text: res.data.answer });
      toast.success("Done!");
    } catch (err) {
      toast.error("Action failed — is Ollama running?");
    } finally {
      setActionLoading("");
    }
  };

  const actionButtons = [
    { id: "translate", label: "Translate to Tamil", icon: "🌐" },
    { id: "summarize", label: "Summarize", icon: "📋" },
    { id: "explain", label: "Explain simply", icon: "💡" },
    { id: "quiz", label: "Generate quiz", icon: "❓" },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-1">OCR Learning</h1>
      <p className="text-gray-400 text-sm mb-6">Upload a textbook photo or handwritten notes — AI extracts, translates & explains the text</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
        {/* Upload panel */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
          <h2 className="text-white font-semibold mb-4 text-sm">Upload image or PDF</h2>

          <div onClick={() => fileRef.current.click()}
            className="border-2 border-dashed border-gray-600 hover:border-purple-500 rounded-xl p-6 text-center cursor-pointer transition mb-4">
            {preview ? (
              <img src={preview} alt="preview" className="max-h-48 mx-auto rounded-lg object-contain" />
            ) : (
              <>
                <svg className="w-10 h-10 text-gray-500 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                <p className="text-gray-300 text-sm font-medium">{file ? file.name : "Click to upload"}</p>
                <p className="text-gray-500 text-xs mt-1">PNG · JPG · PDF</p>
              </>
            )}
          </div>
          <input ref={fileRef} type="file" className="hidden" accept=".png,.jpg,.jpeg,.pdf" onChange={handleFile} />

          <div className="flex items-center gap-3 mb-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <div onClick={() => setUseEasyOCR(!useEasyOCR)}
                className={`w-10 h-5 rounded-full transition-colors relative ${useEasyOCR ? "bg-purple-600" : "bg-gray-600"}`}>
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform ${useEasyOCR ? "translate-x-5" : "translate-x-0.5"}`} />
              </div>
              <span className="text-gray-300 text-sm">EasyOCR (better for Tamil)</span>
            </label>
          </div>

          <button onClick={handleExtract} disabled={!file || loading}
            className="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg py-2.5 flex items-center justify-center gap-2 text-sm transition">
            {loading
              ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Extracting text...</>
              : <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>Extract Text</>
            }
          </button>
        </div>

        {/* Extracted text panel */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-semibold text-sm">Extracted text</h2>
            {result && (
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${result.confidence >= 80 ? "bg-green-900 text-green-300" : "bg-yellow-900 text-yellow-300"}`}>
                {result.confidence?.toFixed(0)}% confidence
              </span>
            )}
          </div>

          {!result && !loading && (
            <div className="h-48 flex items-center justify-center text-gray-500 text-sm text-center">
              <div><svg className="w-8 h-8 mx-auto mb-2 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>Extracted text will appear here</div>
            </div>
          )}

          {loading && (
            <div className="h-48 flex items-center justify-center">
              <div className="text-center">
                <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-gray-400 text-sm">Running OCR...</p>
              </div>
            </div>
          )}

          {result && (
            <>
              <textarea readOnly value={result.text}
                className="w-full bg-gray-700 border border-gray-600 text-gray-200 rounded-lg p-3 text-sm font-mono h-44 resize-none"
              />
              <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
                <span>Engine: {result.engine}</span>
                <button onClick={() => { navigator.clipboard.writeText(result.text); toast.success("Copied!"); }}
                  className="text-purple-400 hover:text-purple-300">Copy text</button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* AI action buttons */}
      {result && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-5 mb-5">
          <h2 className="text-white font-semibold text-sm mb-3">AI actions on extracted text</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {actionButtons.map(btn => (
              <button key={btn.id} onClick={() => handleAction(btn.id)}
                disabled={!!actionLoading}
                className={`py-2.5 px-3 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition border ${
                  actionLoading === btn.id
                    ? "bg-purple-800 border-purple-600 text-white"
                    : "bg-gray-700 hover:bg-gray-600 border-gray-600 text-gray-200"
                } disabled:opacity-60`}>
                {actionLoading === btn.id
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <span>{btn.icon}</span>
                }
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Action result */}
      {actionResult && (
        <div className="bg-gray-800 border border-purple-700 rounded-xl p-5">
          <h3 className="text-purple-300 font-semibold text-sm mb-3 capitalize">{actionResult.action} result</h3>
          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{actionResult.text}</p>
        </div>
      )}
    </div>
  );
}

