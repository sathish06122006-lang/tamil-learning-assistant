import React, { useState } from "react";
import api from "../utils/api";
import toast from "react-hot-toast";
import { Upload, Copy, Loader } from "lucide-react";

export default function OCRPage() {
  const [image, setImage] = useState(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/api/ocr/extract", formData);
      setText(res.data.text);
      setImage(URL.createObjectURL(file));
      toast.success("Text extracted!");
    } catch (err) {
      toast.error("OCR failed");
    } finally {
      setLoading(false);
    }
  };

  const copyText = () => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Area */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 flex flex-col items-center justify-center min-h-96">
          <input
            type="file"
            onChange={handleUpload}
            accept="image/*"
            className="hidden"
            id="ocr-input"
          />
          
          <label htmlFor="ocr-input" className="cursor-pointer">
            <div className="flex flex-col items-center gap-4">
              <Upload size={40} className="text-primary-600" />
              <h3 className="text-white font-bold text-lg">Upload Image</h3>
              <p className="text-gray-400 text-sm">Click to select or drag image</p>
              {loading && <Loader size={24} className="text-primary-600 animate-spin" />}
            </div>
          </label>
          
          {image && (
            <img src={image} alt="Uploaded" className="mt-4 max-h-64 rounded-lg" />
          )}
        </div>

        {/* Extracted Text */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-bold">Extracted Text</h3>
            {text && (
              <button
                onClick={copyText}
                className="p-2 hover:bg-primary-600/20 rounded-lg"
              >
                <Copy size={18} className="text-primary-600" />
              </button>
            )}
          </div>
          
          <textarea
            value={text}
            readOnly
            rows={12}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white resize-none focus:outline-none"
            placeholder="Extracted text will appear here..."
          />
        </div>
      </div>
    </div>
  );
}