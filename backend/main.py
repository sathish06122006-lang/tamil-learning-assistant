"""
Tamil Learning Assistant — FastAPI Backend
Zero API cost, fully local AI using Ollama + RAG
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import os

from core.config import settings
from core.database import connect_db, close_db
from api.routes import auth, documents, quiz, notes, chat, ocr, analytics, speech


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    await connect_db()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.CHROMA_PERSIST_DIR, exist_ok=True)
    yield
    await close_db()


app = FastAPI(
    title="Tamil Learning Assistant API",
    description="AI-powered RAG-based learning platform for Tamil medium students",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Routers
app.include_router(auth.router,      prefix="/api/auth",      tags=["Authentication"])
app.include_router(documents.router, prefix="/api/documents", tags=["Documents"])
app.include_router(quiz.router,      prefix="/api/quiz",      tags=["Quiz"])
app.include_router(notes.router,     prefix="/api/notes",     tags=["Notes"])
app.include_router(chat.router,      prefix="/api/chat",      tags=["AI Chat"])
app.include_router(ocr.router,       prefix="/api/ocr",       tags=["OCR"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["Analytics"])
app.include_router(speech.router,    prefix="/api/speech",    tags=["Speech"])


@app.get("/")
async def root():
    return {
        "app": "Tamil Learning Assistant",
        "status": "running",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}
