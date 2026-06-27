"""
RAG Pipeline — Document Loader → OCR → Chunking → Embedding → Vector Store → Retrieval
Uses LangChain + ChromaDB + HuggingFace sentence-transformers (all offline, no API cost).
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import asyncio
from pathlib import Path
from loguru import logger
from typing import Optional

from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
import chromadb
from chromadb.config import Settings as ChromaSettings


# ── Embedding model (downloads once, then runs locally) ───────────────────────
_embeddings_model = None

def get_embeddings():
    global _embeddings_model
    if _embeddings_model is None:
        logger.info("Loading HuggingFace embeddings model...")
        _embeddings_model = HuggingFaceEmbeddings(
            model_name="all-MiniLM-L6-v2",
            model_kwargs={"device": "cpu"},
            encode_kwargs={"normalize_embeddings": True},
        )
        logger.info("✅ Embeddings model loaded")
    return _embeddings_model


class RAGPipeline:
    """
    Complete RAG pipeline:
    Upload → OCR → Clean → Chunk → Embed → Store → Retrieve → Answer
    """

    def __init__(self, persist_dir: str = "./chroma_db", collection_name: str = "tamil_docs"):
        self.persist_dir = persist_dir
        self.collection_name = collection_name

        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=500,
            chunk_overlap=50,
            separators=["\n\n", "\n", ".", "!", "?", " ", ""],
        )

        # ChromaDB client
        os.makedirs(persist_dir, exist_ok=True)
        self._chroma_client = chromadb.PersistentClient(
            path=persist_dir,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self._collection = None

    def _get_collection(self):
        if self._collection is None:
            self._collection = self._chroma_client.get_or_create_collection(
                name=self.collection_name,
                metadata={"hnsw:space": "cosine"},
            )
        return self._collection

    # ── Ingestion ─────────────────────────────────────────────────────────────

    async def ingest_document(
        self,
        file_path: str,
        student_id: str,
        document_id: str,
        subject: Optional[str] = None,
        metadata: dict = {},
    ) -> dict:
        """
        Full ingestion pipeline for a single document.
        Returns ingestion stats.
        """
        path = Path(file_path)
        suffix = path.suffix.lower()

        logger.info(f"Ingesting document: {path.name} for student {student_id}")

        # Step 1: Extract text
        raw_text = await self._extract_text(file_path, suffix)
        if not raw_text.strip():
            raise ValueError("No text could be extracted from the document")

        # Step 2: Clean text
        cleaned = self._clean_text(raw_text)

        # Step 3: Chunk
        chunks = self.text_splitter.split_text(cleaned)
        logger.info(f"Split into {len(chunks)} chunks")

        # Step 4: Embed and store
        loop = asyncio.get_event_loop()
        stats = await loop.run_in_executor(
            None,
            self._embed_and_store,
            chunks,
            document_id,
            student_id,
            path.name,
            subject,
            metadata,
        )

        logger.info(f"✅ Ingested {stats['chunks_stored']} chunks from {path.name}")
        return stats

    async def _extract_text(self, file_path: str, suffix: str) -> str:
        """Extract text based on file type."""
        if suffix == ".txt":
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()

        elif suffix == ".pdf":
            from services.ocr_service import OCRService
            ocr = OCRService()
            result = await ocr.extract_from_pdf(file_path)
            return result["text"]

        elif suffix in [".png", ".jpg", ".jpeg", ".webp"]:
            from services.ocr_service import OCRService
            ocr = OCRService()
            result = await ocr.extract_from_image(file_path, use_easyocr=True)
            return result["text"]

        elif suffix == ".docx":
            from docx import Document
            doc = Document(file_path)
            return "\n".join([para.text for para in doc.paragraphs])

        else:
            raise ValueError(f"Unsupported file type: {suffix}")

    def _clean_text(self, text: str) -> str:
        """Basic text cleaning."""
        import re
        # Remove excessive whitespace
        text = re.sub(r"\n{3,}", "\n\n", text)
        text = re.sub(r" {2,}", " ", text)
        # Remove page headers/footers patterns
        text = re.sub(r"--- Page \d+ ---", "", text)
        return text.strip()

    def _embed_and_store(
        self,
        chunks: list[str],
        document_id: str,
        student_id: str,
        filename: str,
        subject: Optional[str],
        extra_meta: dict,
    ) -> dict:
        """Generate embeddings and store in ChromaDB (sync, runs in thread pool)."""
        embedder = get_embeddings()
        collection = self._get_collection()

        # Generate embeddings
        embeddings = embedder.embed_documents(chunks)

        # Prepare ChromaDB data
        ids = [f"{document_id}_chunk_{i}" for i in range(len(chunks))]
        metadatas = [
            {
                "student_id": student_id,
                "document_id": document_id,
                "source": filename,
                "subject": subject or "general",
                "chunk_index": i,
                **{k: str(v) for k, v in extra_meta.items()},
            }
            for i in range(len(chunks))
        ]

        # Upsert (handles re-uploads)
        collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=chunks,
            metadatas=metadatas,
        )

        return {
            "document_id": document_id,
            "chunks_stored": len(chunks),
            "filename": filename,
        }

    # ── Retrieval ─────────────────────────────────────────────────────────────

    async def retrieve(
        self,
        query: str,
        student_id: str,
        subject: Optional[str] = None,
        top_k: int = 5,
    ) -> list[dict]:
        """
        Retrieve the most relevant document chunks for a query.
        Filters by student_id (and optionally subject).
        """
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            None,
            self._retrieve_sync,
            query,
            student_id,
            subject,
            top_k,
        )

    def _retrieve_sync(
        self,
        query: str,
        student_id: str,
        subject: Optional[str],
        top_k: int,
    ) -> list[dict]:
        try:
            embedder = get_embeddings()
            collection = self._get_collection()

            query_embedding = embedder.embed_query(query)

            where_filter = {"student_id": student_id}
            if subject:
                where_filter["subject"] = subject

            results = collection.query(
                query_embeddings=[query_embedding],
                n_results=top_k,
                where=where_filter if collection.count() > 0 else None,
            )

            if not results or not results.get("documents"):
                return []

            docs = results["documents"][0]
            metas = results["metadatas"][0]
            distances = results["distances"][0]

            return [
                {
                    "text": doc,
                    "source": meta.get("source", ""),
                    "subject": meta.get("subject", ""),
                    "relevance_score": round(1 - dist, 3),
                    "chunk_index": meta.get("chunk_index", 0),
                }
                for doc, meta, dist in zip(docs, metas, distances)
                if 1 - dist > 0.3  # Minimum relevance threshold
            ]

        except Exception as e:
            logger.error(f"RAG retrieval error: {e}")
            return []

    async def delete_document(self, document_id: str):
        """Remove all chunks for a document from the vector store."""
        collection = self._get_collection()
        # Get all chunk IDs for this document
        results = collection.get(where={"document_id": document_id})
        if results and results.get("ids"):
            collection.delete(ids=results["ids"])
            logger.info(f"Deleted {len(results['ids'])} chunks for document {document_id}")

    def get_stats(self) -> dict:
        """Return vector store statistics."""
        collection = self._get_collection()
        return {
            "total_chunks": collection.count(),
            "collection": self.collection_name,
            "persist_dir": self.persist_dir,
        }


# Singleton instance
rag_pipeline = RAGPipeline(
    persist_dir=os.environ.get("CHROMA_PERSIST_DIR", "./chroma_db"),
    collection_name="tamil_docs",
)
