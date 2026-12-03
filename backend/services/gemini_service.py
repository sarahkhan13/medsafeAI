import asyncio
import json
import logging
import random
import uuid
from typing import Literal

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field

from config import settings
from schemas.safety import (
    ActiveSalt,
    ExtractedMedicine,
    ExtractionResponse,
    TranslateSummaryResponse,
)

logger = logging.getLogger(__name__)


class GeminiConfigError(Exception):
    """Raised when GEMINI_API_KEY is missing or invalid."""


class GeminiQuotaError(Exception):
    """Raised when Gemini API returns persistent 429 rate-limit errors."""


class _GeminiSaltItem(BaseModel):
    salt: str = Field(description="Standard generic active chemical salt name (e.g., Paracetamol)")
    strength_mg: float | None = Field(
        default=None, description="Numeric strength value (e.g., 650)"
    )
    unit: str = Field(default="mg", description="Unit such as mg, mcg, IU, ml")


class _GeminiMedicineItem(BaseModel):
    brand_name: str = Field(description="Brand or product name on strip or prescription")
    active_salts: list[_GeminiSaltItem] = Field(
        default_factory=list, description="Active chemical ingredients and strengths"
    )
    dosage_form: str = Field(
        default="Tablet", description="Tablet, Capsule, Syrup, Inhaler, Drops, or Injection"
    )
    expiry_date: str | None = Field(
        default=None,
        description="Expiry date normalized to YYYY-MM or YYYY-MM-DD if clearly visible, else null",
    )
    confidence_score: float = Field(
        default=0.9, ge=0.0, le=1.0, description="Confidence from 0.0 to 1.0"
    )
    schedule_slots: list[Literal["morning", "afternoon", "night"]] = Field(
        default_factory=list,
        description="Timing slots if written on prescription (e.g., 1-0-1 -> morning, night)",
    )
    food_timing: Literal["before_food", "after_food", "empty_stomach", "anytime"] | None = Field(
        default=None,
        description="Food timing hint if visible on strip/prescription",
    )
    image_index: int = Field(
        default=0, description="0-based index of the image this medicine came from"
    )


class _GeminiBatchExtraction(BaseModel):
    medicines: list[_GeminiMedicineItem] = Field(default_factory=list)
    notes: list[str] = Field(
        default_factory=list,
        description="Any helpful observation (e.g., blurry expiry, handwritten abbreviation decoded)",
    )


EXTRACTION_PROMPT = """You are MedSafe AI's clinical vision extractor.
Analyze ALL provided images (medicine blister strips, boxes, bottles, or handwritten doctor prescriptions) in this single request.

For EVERY distinct medicine visible across all images:
1. Extract `brand_name` accurately (e.g., "Dolo 650", "Sinarest", "Augmentin 625 Duo", "Glycomet 500 SR").
2. Extract `active_salts` as an array of `{salt, strength_mg, unit}` (use standard INN chemical names like Paracetamol instead of brand slang; if a strip shows Acetaminophen, still output Paracetamol or Acetaminophen cleanly).
3. Extract `dosage_form` (Tablet, Capsule, Syrup, Inhaler, Cream, etc.).
4. Extract `expiry_date` ONLY if clearly visible on the strip/box, normalized to `YYYY-MM` (or `YYYY-MM-DD`). If not visible or unreadable, return null—do NOT guess an expiry date.
5. Set `confidence_score` between 0.0 and 1.0 based on legibility.
6. If a handwritten prescription shows dosing notation like "1-0-1" (morning & night), "OD" (morning), "HS" (night), "BD" (morning & night), "TDS" (morning, afternoon, night), "BBF" / "empty stomach" / "after food", populate `schedule_slots` and `food_timing`.
7. Set `image_index` to the 0-based index of the image where that medicine appears.

Return strictly valid JSON matching the schema."""


def _get_client() -> genai.Client:
    api_key = settings.gemini_api_key.strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise GeminiConfigError(
            "GEMINI_API_KEY is not configured. Please add your Gemini API key in backend/.env "
            "(or root .env), or use 'Load Demo Strips' to test instantly."
        )
    return genai.Client(api_key=api_key)


async def _call_gemini_with_retry(func, max_retries: int = 3):
    """Run synchronous google-genai SDK call in a thread with exponential backoff on 429/503."""
    delay = 1.5
    last_exc: Exception | None = None
    for attempt in range(max_retries + 1):
        try:
            return await asyncio.to_thread(func)
        except genai_errors.APIError as exc:
            last_exc = exc
            status_code = getattr(exc, "code", None)
            msg = str(exc).lower()
            is_retryable = status_code in (429, 503) or "429" in msg or "resource_exhausted" in msg
            if is_retryable and attempt < max_retries:
                sleep_for = delay * (2**attempt) + random.uniform(0.1, 0.6)
                logger.warning(
                    "Gemini rate limit/transient error (attempt %s/%s). Retrying in %.2fs",
                    attempt + 1,
                    max_retries,
                    sleep_for,
                )
                await asyncio.sleep(sleep_for)
                continue
            if status_code == 429 or "resource_exhausted" in msg:
                raise GeminiQuotaError(
                    "Gemini API rate limit (429) reached after retries. Please wait a moment and try again."
                ) from exc
            raise
        except Exception as exc:
            last_exc = exc
            msg = str(exc).lower()
            if ("429" in msg or "rate" in msg or "quota" in msg) and attempt < max_retries:
                sleep_for = delay * (2**attempt) + random.uniform(0.1, 0.6)
                await asyncio.sleep(sleep_for)
                continue
            raise
    if last_exc:
        raise last_exc


async def extract_medicines_from_images(
    images: list[tuple[bytes, str, str]],
) -> ExtractionResponse:
    """
    Send 1..N uploaded strip/prescription images in a SINGLE batched Gemini Vision call.
    Returns structured ExtractedMedicine items ready for user review before safety audit.
    """
    client = _get_client()
    model_name = settings.gemini_model.strip() or "gemini-3.5-flash-lite"

    parts: list[types.Part | str] = [EXTRACTION_PROMPT]
    for idx, (raw_bytes, mime_type, filename) in enumerate(images):
        parts.append(f"Image {idx} (filename: {filename}):")
        parts.append(types.Part.from_bytes(data=raw_bytes, mime_type=mime_type))

    def _invoke():
        return client.models.generate_content(
            model=model_name,
            contents=parts,
            config=types.GenerateContentConfig(
                temperature=0.1,
                response_mime_type="application/json",
                response_schema=_GeminiBatchExtraction,
            ),
        )

    response = await _call_gemini_with_retry(_invoke)

    parsed: _GeminiBatchExtraction | None = getattr(response, "parsed", None)
    if parsed is None:
        raw_text = (response.text or "").strip()
        parsed = _GeminiBatchExtraction.model_validate_json(raw_text)

    medicines: list[ExtractedMedicine] = []
    for item in parsed.medicines:
        medicines.append(
            ExtractedMedicine(
                id=f"scan-{uuid.uuid4().hex[:8]}",
                brand_name=item.brand_name.strip(),
                active_salts=[
                    ActiveSalt(
                        salt=s.salt.strip(),
                        strength_mg=s.strength_mg,
                        unit=s.unit or "mg",
                    )
                    for s in item.active_salts
                    if s.salt.strip()
                ],
                dosage_form=item.dosage_form or "Tablet",
                expiry_date=item.expiry_date,
                confidence_score=item.confidence_score,
                schedule_slots=item.schedule_slots,
                food_timing=item.food_timing,
                source="scan",
                image_index=item.image_index,
            )
        )

    return ExtractionResponse(
        medicines=medicines,
        model_used=model_name,
        pipeline_notes=parsed.notes,
        used_demo_fallback=False,
    )


LANGUAGE_META = {
    "en": ("English", "en-IN"),
    "hi": ("Hindi (हिन्दी)", "hi-IN"),
    "kn": ("Kannada (ಕನ್ನಡ)", "kn-IN"),
}


def _fallback_translate(
    summary_text: str,
    target_language: Literal["en", "hi", "kn"],
    overall_risk: Literal["HIGH", "MODERATE", "SAFE"],
    key_highlights: list[str],
) -> str:
    """Clean, elderly-friendly fallback when GEMINI_API_KEY is not set or unavailable."""
    if target_language == "en":
        return summary_text

    if target_language == "hi":
        risk_header = {
            "HIGH": "महत्वपूर्ण सुरक्षा चेतावनी: आपकी दवाइयों में गंभीर टकराव या डुप्लिकेट सॉल्ट मिला है।",
            "MODERATE": "सावधानी सूचना: आपकी कुछ दवाइयों या भोजन के समय में ध्यान रखने की आवश्यकता है।",
            "SAFE": "अच्छी खबर: आपकी जांची गई दवाइयों में कोई बड़ा टकराव नहीं मिला है।",
        }[overall_risk]
        highlights = " ".join(key_highlights[:3])
        return (
            f"{risk_header} "
            "कृपया बिना अपने डॉक्टर या फार्मासिस्ट से पूछे कोई भी तय दवाई बंद न करें। "
            f"मुख्य बिंदु: {highlights if highlights else summary_text}"
        )

    # Kannada
    risk_header_kn = {
        "HIGH": "ಮುಖ್ಯ ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ: ನಿಮ್ಮ ಔಷಧಿಗಳಲ್ಲಿ ಗಂಭೀರ ಅಡ್ಡಪರಿಣಾಮ ಅಥವಾ ಒಂದೇ ರೀತಿಯ ಸಾಲ್ಟ್ ಕಂಡುಬಂದಿದೆ.",
        "MODERATE": "ಎಚ್ಚರಿಕೆ ಸೂಚನೆ: ಕೆಲವು ಔಷಧಿಗಳು ಮತ್ತು ಆಹಾರದ ಸಮಯದ ಬಗ್ಗೆ ಗಮನ ಅಗತ್ಯವಿದೆ.",
        "SAFE": "ಶುಭ ಸುದ್ದಿ: ಪರಿಶೀಲಿಸಿದ ನಿಮ್ಮ ಔಷಧಿಗಳಲ್ಲಿ ಯಾವುದೇ ದೊಡ್ಡ ಅಪಾಯ ಕಂಡುಬಂದಿಲ್ಲ.",
    }[overall_risk]
    highlights_kn = " ".join(key_highlights[:3])
    return (
        f"{risk_header_kn} "
        "ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರ ಸಲಹೆಯಿಲ್ಲದೆ ಯಾವುದೇ ನಿಯಮಿತ ಔಷಧಿಯನ್ನು ನಿಲ್ಲಿಸಬೇಡಿ. "
        f"ಮುಖ್ಯ ಮಾಹಿತಿ: {highlights_kn if highlights_kn else summary_text}"
    )


async def translate_safety_summary(
    summary_text: str,
    target_language: Literal["en", "hi", "kn"],
    overall_risk: Literal["HIGH", "MODERATE", "SAFE"] = "SAFE",
    key_highlights: list[str] | None = None,
) -> TranslateSummaryResponse:
    label, locale = LANGUAGE_META[target_language]
    highlights = key_highlights or []

    if target_language == "en" and not settings.gemini_api_key.strip():
        return TranslateSummaryResponse(
            language="en",
            language_label=label,
            speech_locale=locale,
            translated_text=summary_text,
            used_gemini=False,
        )

    try:
        client = _get_client()
    except GeminiConfigError:
        return TranslateSummaryResponse(
            language=target_language,
            language_label=label,
            speech_locale=locale,
            translated_text=_fallback_translate(
                summary_text, target_language, overall_risk, highlights
            ),
            used_gemini=False,
        )

    model_name = settings.gemini_model.strip() or "gemini-3.5-flash-lite"
    prompt = (
        f"Rewrite and translate this medication safety summary into warm, clear, everyday {label} "
        "that an elderly patient can easily understand when read aloud.\n"
        "Rules:\n"
        "- Keep medicine brand names clear.\n"
        "- Use short, calm sentences without complex medical jargon.\n"
        "- Include the reminder not to stop prescribed medicine without consulting a doctor.\n"
        "- Output ONLY the spoken summary text (no markdown, no bullet symbols).\n\n"
        f"Summary:\n{summary_text}"
    )

    def _invoke():
        return client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(temperature=0.2),
        )

    try:
        response = await _call_gemini_with_retry(_invoke, max_retries=2)
        translated = (response.text or "").strip()
        if not translated:
            raise ValueError("Empty translation returned")
        return TranslateSummaryResponse(
            language=target_language,
            language_label=label,
            speech_locale=locale,
            translated_text=translated,
            used_gemini=True,
        )
    except Exception as exc:
        logger.warning("Translation fell back to deterministic template: %s", exc)
        return TranslateSummaryResponse(
            language=target_language,
            language_label=label,
            speech_locale=locale,
            translated_text=_fallback_translate(
                summary_text, target_language, overall_risk, highlights
            ),
            used_gemini=False,
        )
