"""
Translation Service using Helsinki-NLP MarianMT (offline, no API key).
Supports Tamil ↔ English translation.
"""

from loguru import logger
from transformers import MarianMTModel, MarianTokenizer
import asyncio
from functools import lru_cache


MODEL_MAP = {
    ("en", "ta"): "Helsinki-NLP/opus-mt-en-mul",   # English → Tamil
    ("ta", "en"): "Helsinki-NLP/opus-mt-mul-en",   # Tamil → English
    ("en", "fr"): "Helsinki-NLP/opus-mt-en-fr",
}

_model_cache: dict = {}


def _load_model(src: str, tgt: str):
    key = (src, tgt)
    if key not in _model_cache:
        model_name = MODEL_MAP.get(key)
        if not model_name:
            raise ValueError(f"Translation not supported: {src} → {tgt}")

        logger.info(f"Loading translation model: {model_name}")
        tokenizer = MarianTokenizer.from_pretrained(model_name)
        model = MarianMTModel.from_pretrained(model_name)
        _model_cache[key] = (tokenizer, model)
        logger.info(f"✅ Translation model loaded: {model_name}")

    return _model_cache[key]


class TranslationService:

    async def translate(
        self, text: str, source_lang: str = "en", target_lang: str = "ta"
    ) -> str:
        """
        Translate text between languages using offline MarianMT.

        Args:
            text: Text to translate
            source_lang: Source language code ('en', 'ta')
            target_lang: Target language code ('en', 'ta')
        """
        if source_lang == target_lang:
            return text

        if len(text.strip()) < 2:
            return text

        # Run in thread pool (CPU-bound)
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            None, self._translate_sync, text, source_lang, target_lang
        )

    def _translate_sync(self, text: str, src: str, tgt: str) -> str:
        try:
            tokenizer, model = _load_model(src, tgt)

            # Handle long texts by splitting into sentences
            sentences = text.split(". ")
            translated_sentences = []

            for chunk in self._batch(sentences, 5):
                joined = ". ".join(chunk)
                inputs = tokenizer(
                    joined,
                    return_tensors="pt",
                    padding=True,
                    truncation=True,
                    max_length=512,
                )
                translated = model.generate(**inputs, max_new_tokens=512)
                result = tokenizer.decode(translated[0], skip_special_tokens=True)
                translated_sentences.append(result)

            return " ".join(translated_sentences)

        except Exception as e:
            logger.error(f"Translation error: {e}")
            # Graceful fallback: return original text
            return f"[Translation unavailable] {text}"

    @staticmethod
    def _batch(lst: list, size: int):
        for i in range(0, len(lst), size):
            yield lst[i: i + size]
