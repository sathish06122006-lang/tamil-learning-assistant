"""
OCR Service — Tesseract + EasyOCR for text extraction from images and PDFs.
Supports Tamil and English text extraction.
"""

import os
import io
from pathlib import Path
from typing import Optional
from loguru import logger
from PIL import Image
import pytesseract

# EasyOCR is imported lazily (slow to load)
_easyocr_reader = None


def _get_easyocr():
    global _easyocr_reader
    if _easyocr_reader is None:
        import easyocr
        _easyocr_reader = easyocr.Reader(["ta", "en"], gpu=False)
        logger.info("EasyOCR reader initialized")
    return _easyocr_reader


class OCRService:

    async def extract_from_image(
        self,
        image_path: str,
        language: str = "tam+eng",
        use_easyocr: bool = False,
    ) -> dict:
        """
        Extract text from an image file.

        Args:
            image_path: Path to image file
            language: Tesseract language codes ('tam+eng', 'eng', 'tam')
            use_easyocr: Use EasyOCR instead of Tesseract (better for mixed scripts)
        """
        try:
            image = Image.open(image_path)

            # Pre-process for better OCR
            image = self._preprocess(image)

            if use_easyocr:
                return await self._extract_easyocr(image_path)
            else:
                return await self._extract_tesseract(image, language)

        except Exception as e:
            logger.error(f"OCR failed for {image_path}: {e}")
            raise

    async def _extract_tesseract(self, image: Image.Image, language: str) -> dict:
        """Use Tesseract OCR."""
        config = "--oem 3 --psm 6"
        text = pytesseract.image_to_string(image, lang=language, config=config)
        data = pytesseract.image_to_data(image, lang=language, output_type=pytesseract.Output.DICT)
        confidence = sum(
            int(c) for c in data["conf"] if c != "-1"
        ) / max(1, len([c for c in data["conf"] if c != "-1"]))

        return {
            "text": text.strip(),
            "confidence": round(confidence, 2),
            "engine": "tesseract",
            "language": language,
        }

    async def _extract_easyocr(self, image_path: str) -> dict:
        """Use EasyOCR (better for Tamil text)."""
        reader = _get_easyocr()
        results = reader.readtext(image_path)

        text_parts = []
        total_confidence = 0

        for (bbox, text, confidence) in results:
            text_parts.append(text)
            total_confidence += confidence

        avg_confidence = total_confidence / len(results) if results else 0

        return {
            "text": "\n".join(text_parts),
            "confidence": round(avg_confidence * 100, 2),
            "engine": "easyocr",
            "word_count": len(text_parts),
        }

    async def extract_from_pdf(self, pdf_path: str) -> dict:
        """Extract text from all pages of a PDF."""
        import fitz  # PyMuPDF

        doc = fitz.open(pdf_path)
        pages_text = []
        total_text = ""

        for page_num in range(len(doc)):
            page = doc[page_num]

            # Try direct text extraction first (faster, accurate for digital PDFs)
            text = page.get_text("text")

            if len(text.strip()) < 50:
                # Fallback to OCR for scanned PDFs
                mat = fitz.Matrix(2, 2)  # 2x zoom for better OCR
                pix = page.get_pixmap(matrix=mat)
                img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                processed = self._preprocess(img)
                text = pytesseract.image_to_string(processed, lang="tam+eng")

            pages_text.append({"page": page_num + 1, "text": text.strip()})
            total_text += f"\n\n--- Page {page_num + 1} ---\n{text}"

        doc.close()
        return {
            "text": total_text.strip(),
            "pages": pages_text,
            "total_pages": len(pages_text),
        }

    def _preprocess(self, image: Image.Image) -> Image.Image:
        """Preprocess image for better OCR accuracy."""
        # Convert to grayscale
        if image.mode != "L":
            image = image.convert("L")

        # Resize if too small
        w, h = image.size
        if w < 1000:
            scale = 1000 / w
            image = image.resize((int(w * scale), int(h * scale)), Image.LANCZOS)

        return image
