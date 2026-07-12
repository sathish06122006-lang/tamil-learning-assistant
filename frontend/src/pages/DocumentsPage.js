import React, { useState, useEffect, useRef } from "react";
import api from "../utils/api";
import toast from "react-hot-toast";

const subjects = ["general","maths","science","social","english","cs"];
const icons = { pdf: "📄", png: "🖼️", jpg: "🖼️", jpeg: "🖼️", txt: "📝", docx: "📘", default: "📁" };

function StatusBadge({ status }) {
  const map = {
    ready:      "bg-green-900 text-green-300",
    processing: "bg-yellow-900 text-yellow-300",
    error:      "bg-red-900 text-red-300",
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[status] || "bg-gray-700 text-gray-300"}`}>{status}</span>;
}

export default function DocumentsPage() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [filterSubject, setFilterSubject] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [stats, setStats] = useState(null);
  const fileRef = useRef();
  const [subject, setSubject] = useState("general");

  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  const fetchDocs = async () => {
    try {
      const params = filterSubject ? `?subject=${filterSubject}` : "";
      const res = await api.get(`/api/documents/${params}`, { headers });
      setDocs(res.data.documents || []);
    } catch { toast.error("Failed to load documents"); }
    finally { setLoading(false); }
  };

  const fetchStats = async () => {
    try {
      const res = await api.get("/api/documents/rag/stats", { headers });
      setStats(res.data);
    } catch { /* stats are optional */ }
  };

  useEffect(() => { fetchDocs(); fetchStats(); }, [filterSubject]);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const ext = "." + file.name.split(".").pop().toLowerCase();
    const allowed = [".pdf",".png",".jpg",".jpeg",".txt",".docx"];
    if (!allowed.includes(ext)) { toast.error("File type not allowed"); return; }

    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    form.append("subject", subject);
    try {
      await api.post("/api/documents/upload", form, {
        headers: { ...headers, "Content-Type": "multipart/form-data" },
      });
      toast.success("Document uploaded and indexed!");
      fetchDocs();
      fetchStats();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
      fileRef.current.value = "";
    }
  };

  const handleDelete = async (docId) => {
    if (!window.confirm("Delete this document? This will also remove it from the AI search index.")) return;
    setDeleting(docId);
    try {
      await api.delete(`/api/documents/${docId}`, { headers });
      toast.success("Document deleted");
      setDocs(d => d.filter(x => x.document_id !== docId));
      fetchStats();
    } catch { toast.error("Delete failed"); }
    finally { setDeleting(null); }
  };

  const ext = (name) => name?.split(".").pop()?.toLowerCase() || "default";

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-1">My Documents</h1>
      <p className="text-gray-400 text-sm mb-6">Upload study materials — they are automatically indexed for AI chat and quiz generation</p>

      {/* Stats bar */}
      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-white">{docs.length}</p>
            <p className="text-gray-400 text-xs mt-1">Documents</p>
          </div>
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-purple-400">{stats.total_chunks || 0}</p>
            <p className="text-gray-400 text-xs mt-1">Indexed chunks</p>
          </div>
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-green-400">{docs.filter(d => d.status === "ready").length}</p>
            <p className="text-gray-400 text-xs mt-1">Ready for AI</p>
          </div>
        </div>
      )}

      {/* Upload row */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5 mb-6">
        <h2 className="text-white font-semibold text-sm mb-3">Upload new document</h2>
        <div className="flex gap-3 flex-wrap">
          <select value={subject} onChange={e => setSubject(e.target.value)}
            className="bg-gray-700 border border-gray-600 text-white rounded-lg px-3 py-2 text-sm">
            {subjects.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
          </select>
          <button onClick={() => fileRef.current.click()} disabled={uploading}
            className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg px-5 py-2 text-sm font-semibold flex items-center gap-2 transition">
            {uploading
              ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Uploading & indexing...</>
              : <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>Choose file to upload</>
            }
          </button>
          <input ref={fileRef} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.txt,.docx" onChange={handleUpload} />
          <span className="text-gray-500 text-xs self-center">PDF · PNG · JPG · TXT · DOCX · max 50MB</span>
        </div>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3 mb-4">
        <span className="text-gray-400 text-sm">Filter:</span>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setFilterSubject("")}
            className={`px-3 py-1 rounded-full text-xs font-medium transition ${!filterSubject ? "bg-purple-600 text-white" : "bg-gray-700 text-gray-300 hover:bg-gray-600"}`}>
            All
          </button>
          {subjects.map(s => (
            <button key={s} onClick={() => setFilterSubject(s === filterSubject ? "" : s)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${filterSubject === s ? "bg-purple-600 text-white" : "bg-gray-700 text-gray-300 hover:bg-gray-600"}`}>
              {s.charAt(0).toUpperCase()+s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Document list */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => (
            <div key={i} className="bg-gray-800 border border-gray-700 rounded-xl p-4 animate-pulse">
              <div className="flex gap-3 items-center">
                <div className="w-10 h-10 bg-gray-700 rounded-lg"></div>
                <div className="flex-1"><div className="h-3 bg-gray-700 rounded w-1/2 mb-2"></div><div className="h-3 bg-gray-700 rounded w-1/4"></div></div>
              </div>
            </div>
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          <p className="font-medium">No documents yet</p>
          <p className="text-sm mt-1">Upload a PDF or image to get started</p>
        </div>
      ) : (
        <div className="space-y-3">
          {docs.map(doc => (
            <div key={doc.document_id} className="bg-gray-800 border border-gray-700 hover:border-gray-600 rounded-xl p-4 flex items-center gap-4 transition">
              <div className="text-2xl w-10 text-center flex-shrink-0">
                {icons[ext(doc.file_name)] || icons.default}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium text-sm truncate">{doc.file_name}</p>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  <span className="text-gray-500 text-xs">{(doc.file_size / 1024).toFixed(0)} KB</span>
                  <span className="text-gray-500 text-xs">•</span>
                  <span className="text-gray-500 text-xs capitalize">{doc.subject}</span>
                  {doc.chunks_count > 0 && <>
                    <span className="text-gray-500 text-xs">•</span>
                    <span className="text-purple-400 text-xs">{doc.chunks_count} chunks indexed</span>
                  </>}
                  <span className="text-gray-500 text-xs">•</span>
                  <span className="text-gray-500 text-xs">{new Date(doc.upload_date).toLocaleDateString()}</span>
                </div>
              </div>
              <StatusBadge status={doc.status} />
              <button onClick={() => handleDelete(doc.document_id)}
                disabled={deleting === doc.document_id}
                className="text-gray-500 hover:text-red-400 transition p-1 flex-shrink-0">
                {deleting === doc.document_id
                  ? <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                  : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                }
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

