"""OCR API — extract text from images/PDFs and optionally explain/translate."""

import os
import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from core.security import get_current_user
from core.config import settings
from services.ocr_service import OCRService
from services.llm_service import LLMService

router = APIRouter()
ocr_svc = OCRService()
llm = LLMService()


@router.post("/extract")
async def extract_text(
    file: UploadFile = File(...),
    language: str = Form("tam+eng"),
    use_easyocr: bool = Form(False),
    explain: bool = Form(False),
    translate_to: str | None = Form(None),
    current_user: dict = Depends(get_current_user),
):
    """Extract text from an uploaded image or PDF."""
    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".png", ".jpg", ".jpeg", ".webp", ".pdf"}:
        raise HTTPException(status_code=400, detail="Only image/PDF files supported")

    # Save temporarily
    tmp_name = f"{uuid.uuid4()}{suffix}"
    tmp_path = os.path.join(settings.UPLOAD_DIR, tmp_name)
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    content = await file.read()
    with open(tmp_path, "wb") as f:
        f.write(content)

    try:
        if suffix == ".pdf":
            result = await ocr_svc.extract_from_pdf(tmp_path)
        else:
            result = await ocr_svc.extract_from_image(tmp_path, language, use_easyocr)

        extracted_text = result["text"]
        response = {"extracted_text": extracted_text, "ocr_info": result}

        # Optionally explain content
        if explain and extracted_text.strip():
            explanation = await llm.generate(
                system_prompt="You are an educational assistant. Explain the content clearly for Tamil medium students.",
                user_message=f"Explain the following content in simple terms:\n\n{extracted_text[:2000]}",
            )
            response["explanation"] = explanation

        # Optionally translate
        if translate_to and extracted_text.strip():
            from services.translation_service import TranslationService
            trans = TranslationService()
            src = "ta" if "tam" in language else "en"
            translated = await trans.translate(extracted_text[:2000], src, translate_to)
            response["translation"] = translated
            response["translated_to"] = translate_to

        return response

    finally:
        # Clean up temp file
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
