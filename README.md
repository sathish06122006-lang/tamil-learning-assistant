# 🎓 Tamil Learning Assistant
### AI-Powered RAG-Based Learning Platform for Tamil Medium Students

> **Zero API Cost** · **No External API Keys** · **Fully Local AI** · **Open Source**

---

## 🌟 Overview

Tamil Learning Assistant is a production-ready full-stack web application that uses **Retrieval-Augmented Generation (RAG)** with **locally running open-source LLMs** to provide personalized AI learning assistance to Tamil-medium students — completely free, completely private, no cloud dependencies.

---

## 🏗️ Architecture

```
Student Upload (PDF/Image/Notes)
        ↓
   OCR Extraction (Tesseract / EasyOCR)
        ↓
   Text Cleaning & Chunking
        ↓
   Embedding Generation (HuggingFace sentence-transformers)
        ↓
   Vector Storage (ChromaDB / FAISS)
        ↓
   User Question → Similarity Search → Context Retrieval
        ↓
   Prompt Construction (LangChain)
        ↓
   Local LLM Response (Ollama: Llama3 / Mistral / Phi-3)
        ↓
   Answer in Tamil or English
```

---

## 🛠️ Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React.js, Tailwind CSS, React Router, Axios, Chart.js |
| **Backend** | FastAPI (Python) |
| **Database** | MongoDB Atlas |
| **Vector DB** | ChromaDB |
| **Local LLM** | Ollama (Llama 3 / Mistral / Phi-3) |
| **Embeddings** | HuggingFace `all-MiniLM-L6-v2` |
| **OCR** | Tesseract OCR + EasyOCR |
| **Translation** | Helsinki-NLP MarianMT / IndicTrans2 |
| **Speech** | Whisper (ASR) + Coqui TTS |
| **Auth** | JWT (python-jose) |
| **RAG Framework** | LangChain |

---

## 📁 Folder Structure

```
tamil-learning-assistant/
├── frontend/                    # React.js Frontend
│   ├── public/
│   └── src/
│       ├── components/
│       │   ├── auth/            # Login, Register, PasswordReset
│       │   ├── dashboard/       # StudentDashboard, TeacherDashboard, ParentDashboard
│       │   ├── chat/            # ChatInterface, MessageBubble, VoiceInput
│       │   ├── quiz/            # QuizGenerator, QuizPlayer, Leaderboard
│       │   ├── notes/           # NotesUploader, FlashcardViewer, SummaryViewer
│       │   ├── ocr/             # OCRUploader, ExtractedTextViewer
│       │   ├── analytics/       # ProgressCharts, StreakTracker, BadgeDisplay
│       │   └── gamification/    # XPTracker, Badges, DailyStreak
│       ├── pages/               # Route pages
│       ├── hooks/               # Custom React hooks
│       ├── utils/               # API client, helpers
│       └── context/             # Auth context, Theme context
│
├── backend/                     # FastAPI Backend
│   ├── main.py                  # App entry point
│   ├── requirements.txt
│   ├── api/routes/              # API route handlers
│   │   ├── auth.py
│   │   ├── documents.py
│   │   ├── quiz.py
│   │   ├── notes.py
│   │   ├── chat.py
│   │   ├── ocr.py
│   │   ├── analytics.py
│   │   └── speech.py
│   ├── core/
│   │   ├── config.py            # App configuration
│   │   ├── database.py          # MongoDB connection
│   │   └── security.py         # JWT utilities
│   ├── models/                  # Pydantic models
│   │   ├── student.py
│   │   ├── quiz.py
│   │   ├── document.py
│   │   └── history.py
│   ├── services/                # Business logic
│   │   ├── llm_service.py       # Ollama integration
│   │   ├── ocr_service.py       # OCR processing
│   │   ├── translation_service.py
│   │   ├── quiz_service.py
│   │   ├── recommendation_service.py
│   │   └── tts_service.py
│   └── middleware/
│       └── auth_middleware.py
│
├── rag/                         # RAG Pipeline
│   ├── pipeline.py              # Main RAG pipeline
│   ├── document_loader.py       # Document ingestion
│   ├── chunker.py               # Text chunking strategies
│   ├── embeddings/
│   │   └── embedder.py          # HuggingFace embeddings
│   └── vector_db/
│       ├── chroma_store.py      # ChromaDB integration
│       └── faiss_store.py       # FAISS fallback
│
├── uploads/                     # Uploaded files (gitignored)
├── docs/                        # Documentation
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── SETUP.md
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

```bash
# 1. Install Ollama
curl -fsSL https://ollama.ai/install.sh | sh

# 2. Pull a local LLM
ollama pull llama3          # Recommended (8B params)
# OR
ollama pull mistral         # Alternative (7B params)
# OR
ollama pull phi3            # Lightweight (3.8B params)

# 3. Install Tesseract OCR
sudo apt-get install tesseract-ocr tesseract-ocr-tam  # Linux
# brew install tesseract                              # macOS

# 4. Python 3.10+
python --version

# 5. Node.js 18+
node --version
```

### Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Create .env file
cp .env.example .env
# Edit .env with your MongoDB Atlas URI

# Start backend
uvicorn main:app --reload --port 8000
```

### Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local with REACT_APP_API_URL=http://localhost:8000

npm start
```

### Start Ollama (keep running in background)

```bash
ollama serve
# In another terminal:
ollama run llama3
```

---

## 🔑 Environment Variables

### Backend `.env`
```env
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/tamil_learning
SECRET_KEY=your-super-secret-jwt-key-change-this
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
CHROMA_PERSIST_DIR=./chroma_db
UPLOAD_DIR=../uploads
```

### Frontend `.env.local`
```env
REACT_APP_API_URL=http://localhost:8000
REACT_APP_APP_NAME=Tamil Learning Assistant
```

---

## 📊 MongoDB Collections

| Collection | Purpose |
|-----------|---------|
| `students` | User accounts, profiles, preferences |
| `learning_history` | Topic sessions, scores, timestamps |
| `quizzes` | Generated quiz questions and results |
| `notes` | AI-generated summaries, flashcards |
| `documents` | Uploaded file metadata |
| `teachers` | Teacher accounts |
| `parents` | Parent accounts linked to students |

---

## 🌐 Deployment

| Service | Platform |
|---------|---------|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| Vector DB | ChromaDB (self-hosted) |
| Local LLM | Ollama (local machine) |

See `docs/DEPLOYMENT.md` for detailed deployment steps.

---

## ✨ Features

- 🤖 **AI Chat** — Ask questions in Tamil or English, get contextual answers
- 📄 **Smart Notes** — Upload PDFs/images → get summaries, flashcards, revision notes
- 🧠 **Quiz Generator** — Auto-generate MCQ, True/False, Fill-in-the-blanks
- 📸 **OCR Learning** — Extract text from textbook photos & handwritten notes
- 🗣️ **Voice Learning** — Tamil speech recognition + text-to-speech answers
- 📈 **Progress Analytics** — Charts, streaks, improvement tracking
- 🏆 **Gamification** — XP points, badges, daily streaks, leaderboard
- 👨‍🏫 **Teacher Dashboard** — Assign tasks, upload materials, monitor students
- 👨‍👩‍👧 **Parent Dashboard** — View child's progress and performance reports
- 🔒 **Secure Auth** — JWT authentication, password reset

---

## 📄 License

MIT License — Free to use, modify, and distribute.

---

*Built with ❤️ for Tamil medium students across Tamil Nadu*
