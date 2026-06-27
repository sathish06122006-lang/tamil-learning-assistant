"""Speech API — Whisper ASR + Coqui TTS for voice learning."""

import os
import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse

from core.security import get_current_user
from core.config import settings

router = APIRouter()
_whisper_model = None
_tts_model = None


def get_whisper():
    global _whisper_model
    if _whisper_model is None:
        import whisper
        _whisper_model = whisper.load_model(settings.WHISPER_MODEL)
    return _whisper_model


def get_tts():
    global _tts_model
    if _tts_model is None:
        try:
            from TTS.api import TTS
            _tts_model = TTS("tts_models/en/ljspeech/tacotron2-DDC")
        except Exception:
            _tts_model = "pyttsx3"  # Fallback
    return _tts_model


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    language: str = Form("ta"),    # ta = Tamil, en = English
    current_user: dict = Depends(get_current_user),
):
    """Transcribe audio using Whisper (offline, no API key)."""
    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".mp3", ".wav", ".m4a", ".ogg", ".webm"}:
        raise HTTPException(status_code=400, detail="Unsupported audio format")

    tmp_name = f"{uuid.uuid4()}{suffix}"
    tmp_path = os.path.join(settings.UPLOAD_DIR, tmp_name)

    content = await file.read()
    with open(tmp_path, "wb") as f:
        f.write(content)

    try:
        import asyncio
        loop = asyncio.get_event_loop()

        def _transcribe():
            model = get_whisper()
            result = model.transcribe(tmp_path, language=language if language != "ta" else None)
            return result

        result = await loop.run_in_executor(None, _transcribe)
        return {
            "text": result["text"].strip(),
            "language": result.get("language", language),
            "segments": [
                {"start": s["start"], "end": s["end"], "text": s["text"]}
                for s in result.get("segments", [])
            ],
        }
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@router.post("/synthesize")
async def synthesize_speech(
    text: str = Form(...),
    language: str = Form("en"),
    current_user: dict = Depends(get_current_user),
):
    """Convert text to speech using Coqui TTS or pyttsx3 fallback."""
    out_name = f"{uuid.uuid4()}.wav"
    out_path = os.path.join(settings.UPLOAD_DIR, out_name)

    import asyncio
    loop = asyncio.get_event_loop()

    def _synthesize():
        tts = get_tts()
        if tts == "pyttsx3":
            import pyttsx3
            engine = pyttsx3.init()
            engine.save_to_file(text, out_path)
            engine.runAndWait()
        else:
            tts.tts_to_file(text=text[:500], file_path=out_path)

    await loop.run_in_executor(None, _synthesize)

    if not os.path.exists(out_path):
        raise HTTPException(status_code=500, detail="TTS generation failed")

    return FileResponse(out_path, media_type="audio/wav", filename="speech.wav")
