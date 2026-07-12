import React, { useState, useRef } from "react";
import api from "../utils/api";
import toast from "react-hot-toast";

const SUBJECTS = ["general","maths","science","social","english","cs"];

export default function NotesPage() {
  const [file, setFile] = useState(null);
  const [subject, setSubject] = useState("general");
  const [language, setLanguage] = useState("tamil");
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState(null);
  const [flipped, setFlipped] = useState({});
  const fileRef = useRef();

  const handleFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const ext = "." + f.name.split(".").pop().toLowerCase();
    const allowed = [".pdf",".png",".jpg",".jpeg",".txt",".docx"];
    if (!allowed.includes(ext)) { toast.error("Only PDF, image, or text files allowed"); return; }
    if (f.size > 50 * 1024 * 1024) { toast.error("File too large (max 50MB)"); return; }
    setFile(f);
    setNotes(null);
  };

  const handleGenerate = async () => {
    if (!file) { toast.error("Please select a file first"); return; }
    setLoading(true);
    setNotes(null);
    setFlipped({});
    try {
      // Step 1: Upload document → get document_id back
      const form = new FormData();
      form.append("file", file);
      form.append("subject", subject);
      const uploadRes = await api.post("/api/documents/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const docId = uploadRes.data.document_id;

      // Step 2: Generate notes via dedicated notes endpoint
      const notesRes = await api.post("/api/notes/generate", {
        document_id: docId,
        topic: file.name.replace(/\.[^.]+$/, ""),
        subject,
        language,
        note_types: ["summary", "key_points", "flashcards", "revision_notes"],
      });

      setNotes(notesRes.data);
      toast.success("Notes generated!");
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || "Failed — is Ollama running?";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const flashcards = Array.isArray(notes?.notes?.flashcards)
    ? notes.notes.flashcards
    : [];

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-1">Smart Notes Generator</h1>
      <p className="text-gray-400 text-sm mb-6">
        Upload PDF / image / text → AI generates Tamil summary, flashcards &amp; revision notes
      </p>

      {/* Config + upload card */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Subject</label>
            <select value={subject} onChange={e => setSubject(e.target.value)}
              className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm">
              {SUBJECTS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Output language</label>
            <select value={language} onChange={e => setLanguage(e.target.value)}
              className="w-full bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm">
              <option value="tamil">Tamil</option>
              <option value="english">English</option>
              <option value="bilingual">Tamil + English</option>
            </select>
          </div>
          <div className="flex items-end">
            <button onClick={() => fileRef.current.click()}
              className="w-full bg-gray-700 hover:bg-gray-600 border border-gray-600 text-white rounded-lg px-4 py-2 text-sm flex items-center justify-center gap-2 transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/>
              </svg>
              Choose file
            </button>
            <input ref={fileRef} type="file" className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.txt,.docx" onChange={handleFile}/>
          </div>
        </div>

        {file ? (
          <div className="bg-gray-700 rounded-lg px-4 py-3 mb-4 flex items-center gap-3">
            <svg className="w-5 h-5 text-purple-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-medium truncate">{file.name}</p>
              <p className="text-gray-400 text-xs">{(file.size/1024/1024).toFixed(2)} MB</p>
            </div>
            <button onClick={() => { setFile(null); setNotes(null); fileRef.current.value=""; }}
              className="text-gray-400 hover:text-white text-xl leading-none">×</button>
          </div>
        ) : (
          <div onClick={() => fileRef.current.click()}
            className="border-2 border-dashed border-gray-600 hover:border-purple-500 rounded-xl p-10 text-center cursor-pointer transition mb-4">
            <svg className="w-10 h-10 text-gray-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
            </svg>
            <p className="text-gray-300 font-medium">Drop your file here or click to browse</p>
            <p className="text-gray-500 text-xs mt-1">PDF · PNG · JPG · TXT · DOCX — max 50MB</p>
          </div>
        )}

        <button onClick={handleGenerate} disabled={!file || loading}
          className="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg py-3 flex items-center justify-center gap-2 transition">
          {loading ? (
            <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/>Generating with AI (may take 30–60 sec)...</>
          ) : (
            <><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>
            </svg>Generate Notes with AI</>
          )}
        </button>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          {[1,2,3].map(i => (
            <div key={i} className="bg-gray-800 border border-gray-700 rounded-xl p-6 animate-pulse">
              <div className="h-4 bg-gray-700 rounded w-1/3 mb-4"/>
              <div className="space-y-2">
                <div className="h-3 bg-gray-700 rounded"/>
                <div className="h-3 bg-gray-700 rounded w-5/6"/>
                <div className="h-3 bg-gray-700 rounded w-4/6"/>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Generated notes */}
      {notes && !loading && (
        <div className="space-y-5">
          {/* Summary */}
          {notes.notes?.summary && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                Summary
                <span className="ml-auto text-xs bg-purple-900 text-purple-300 px-2 py-0.5 rounded-full">{notes.language}</span>
              </h3>
              <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{notes.notes.summary}</p>
            </div>
          )}

          {/* Key points */}
          {notes.notes?.key_points && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
                </svg>
                Key Points
              </h3>
              <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{notes.notes.key_points}</p>
            </div>
          )}

          {/* Flashcards */}
          {flashcards.length > 0 && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
                </svg>
                Flashcards <span className="text-xs text-gray-400 font-normal">(click to flip)</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {flashcards.map((fc, i) => (
                  <div key={i} onClick={() => setFlipped(f => ({...f, [i]: !f[i]}))}
                    className="cursor-pointer min-h-20 rounded-lg border border-gray-600 flex items-center justify-center p-4 text-center transition-all hover:border-purple-500"
                    style={{background: flipped[i] ? "#581c87" : "#374151"}}>
                    <p className="text-sm text-white">
                      {flipped[i]
                        ? <><span className="text-purple-300 text-xs block mb-1">A:</span>{fc.back || fc.answer}</>
                        : <><span className="text-gray-400 text-xs block mb-1">Q:</span>{fc.front || fc.question}</>
                      }
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Revision notes */}
          {notes.notes?.revision_notes && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
                </svg>
                Revision Notes
              </h3>
              <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{notes.notes.revision_notes}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <button onClick={() => {
              const text = Object.entries(notes.notes || {}).map(([k,v]) =>
                typeof v === "string" ? `--- ${k.toUpperCase()} ---\n${v}` : ""
              ).join("\n\n");
              navigator.clipboard.writeText(text);
              toast.success("Notes copied!");
            }} className="flex-1 bg-gray-700 hover:bg-gray-600 text-white rounded-lg py-2.5 text-sm font-medium flex items-center justify-center gap-2 transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/>
              </svg>
              Copy all notes
            </button>
            <button onClick={() => { setFile(null); setNotes(null); fileRef.current.value=""; }}
              className="flex-1 bg-purple-700 hover:bg-purple-600 text-white rounded-lg py-2.5 text-sm font-medium flex items-center justify-center gap-2 transition">
              Upload another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

