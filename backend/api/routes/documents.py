"""
Documents API — handles file uploads, RAG ingestion, and document management.
"""

import os
import uuid
from datetime import datetime
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from bson import ObjectId

from core.security import get_current_user
from core.database import documents_col
from core.config import settings

router = APIRouter()

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".txt", ".docx"}
MAX_SIZE_BYTES = settings.MAX_FILE_SIZE_MB * 1024 * 1024


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    subject: str = Form("general"),
    current_user: dict = Depends(get_current_user),
):
    """Upload a document and ingest it into the RAG vector store."""
    suffix = Path(file.filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type not allowed. Allowed: {ALLOWED_EXTENSIONS}",
        )

    content = await file.read()
    if len(content) > MAX_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Max size: {settings.MAX_FILE_SIZE_MB}MB",
        )

    # Save file to disk
    doc_id = str(uuid.uuid4())
    safe_name = f"{doc_id}{suffix}"
    upload_path = os.path.join(settings.UPLOAD_DIR, safe_name)
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    with open(upload_path, "wb") as f:
        f.write(content)

    # Save metadata to MongoDB
    doc_record = {
        "document_id": doc_id,
        "student_id": str(current_user["_id"]),
        "file_name": file.filename,
        "stored_name": safe_name,
        "file_size": len(content),
        "file_type": suffix,
        "subject": subject,
        "upload_date": datetime.utcnow(),
        "status": "processing",
        "chunks_count": 0,
    }
    await documents_col().insert_one(doc_record)

    # Ingest into RAG pipeline (async, background)
    try:
        import sys
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), "../../.."))
        from rag.pipeline import rag_pipeline

        stats = await rag_pipeline.ingest_document(
            file_path=upload_path,
            student_id=str(current_user["_id"]),
            document_id=doc_id,
            subject=subject,
        )

        # Update MongoDB with chunk count
        await documents_col().update_one(
            {"document_id": doc_id},
            {"$set": {"status": "ready", "chunks_count": stats["chunks_stored"]}},
        )

        return {
            "message": "Document uploaded and indexed successfully",
            "document_id": doc_id,
            "file_name": file.filename,
            "chunks_indexed": stats["chunks_stored"],
            "subject": subject,
        }

    except Exception as e:
        await documents_col().update_one(
            {"document_id": doc_id},
            {"$set": {"status": "error", "error": str(e)}},
        )
        raise HTTPException(status_code=500, detail=f"RAG ingestion failed: {str(e)}")


@router.get("/")
async def list_documents(
    current_user: dict = Depends(get_current_user),
    subject: str | None = None,
):
    """List all documents for the current student."""
    query = {"student_id": str(current_user["_id"])}
    if subject:
        query["subject"] = subject

    docs = await documents_col().find(query).sort("upload_date", -1).to_list(50)
    for doc in docs:
        doc["_id"] = str(doc["_id"])
        doc.pop("stored_name", None)  # Don't expose internal paths

    return {"documents": docs, "count": len(docs)}


@router.delete("/{document_id}")
async def delete_document(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Delete a document and remove its chunks from the vector store."""
    doc = await documents_col().find_one({
        "document_id": document_id,
        "student_id": str(current_user["_id"]),
    })
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Remove from vector store
    try:
        from rag.pipeline import rag_pipeline
        await rag_pipeline.delete_document(document_id)
    except Exception:
        pass

    # Remove physical file
    stored = doc.get("stored_name")
    if stored:
        path = os.path.join(settings.UPLOAD_DIR, stored)
        if os.path.exists(path):
            os.remove(path)

    await documents_col().delete_one({"document_id": document_id})
    return {"message": "Document deleted successfully"}


@router.get("/rag/stats")
async def rag_stats(current_user: dict = Depends(get_current_user)):
    """Return RAG vector store statistics."""
    try:
        from rag.pipeline import rag_pipeline
        return rag_pipeline.get_stats()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
