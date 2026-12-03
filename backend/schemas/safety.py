from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ActiveSalt(BaseModel):
    salt: str = Field(..., description="Active chemical salt name, e.g., Paracetamol")
    strength_mg: float | None = Field(
        default=None, description="Numeric strength in mg if visible"
    )
    unit: str = Field(default="mg", description="Strength unit, e.g., mg, mcg, IU")


class ExtractedMedicine(BaseModel):
    id: str = Field(default="", description="Client-side or generated item identifier")
    brand_name: str = Field(..., description="Brand name shown on strip or prescription")
    active_salts: list[ActiveSalt] = Field(
        default_factory=list, description="List of active chemical salts + strength"
    )
    dosage_form: str = Field(default="Tablet", description="Tablet, Capsule, Syrup, etc.")
    expiry_date: str | None = Field(
        default=None, description="Expiry date in YYYY-MM or YYYY-MM-DD if visible"
    )
    confidence_score: float = Field(
        default=0.95, ge=0.0, le=1.0, description="Extraction confidence score"
    )
    schedule_slots: list[Literal["morning", "afternoon", "night"]] = Field(
        default_factory=list, description="Optional timing hints from prescription"
    )
    food_timing: Literal["before_food", "after_food", "empty_stomach", "anytime"] | None = (
        Field(default=None, description="Meal timing hint if visible or known")
    )
    source: Literal["scan", "cabinet", "demo", "manual"] = Field(default="scan")
    image_index: int | None = Field(default=None, description="Index of uploaded image")


class ExtractionResponse(BaseModel):
    medicines: list[ExtractedMedicine]
    model_used: str
    pipeline_notes: list[str] = Field(default_factory=list)
    used_demo_fallback: bool = False


class DuplicateSaltAlert(BaseModel):
    salt: str
    severity: Literal["HIGH", "MODERATE"] = "HIGH"
    medicines: list[str]
    combined_strength_mg: float | None = None
    max_daily_mg: float | None = None
    title: str
    explanation: str
    doctor_questions: list[str] = Field(default_factory=list)


class InteractionAlert(BaseModel):
    medicine_a: str
    medicine_b: str
    salt_a: str
    salt_b: str
    severity: Literal["HIGH", "MODERATE", "SAFE"]
    involves_cabinet: bool = False
    summary: str
    explanation: str
    mechanism: str = ""
    doctor_questions: list[str] = Field(default_factory=list)


class DrugFoodAlert(BaseModel):
    medicine: str
    salt: str
    trigger: str
    severity: Literal["HIGH", "MODERATE", "INFO"]
    rule_type: Literal["avoid", "timing", "caution"]
    warning: str
    doctor_questions: list[str] = Field(default_factory=list)


class ExpiryAlert(BaseModel):
    medicine: str
    expiry_date: str
    status: Literal["EXPIRED", "EXPIRING_SOON", "VALID"]
    days_remaining: int
    message: str


class JanAushadhiComparison(BaseModel):
    brand_name: str
    generic_salt: str
    dosage_form: str
    strip_size: int
    branded_mrp: float
    jan_aushadhi_price: float
    monthly_branded_cost: float
    monthly_jan_aushadhi_cost: float
    monthly_savings_inr: float
    savings_percent: float
    is_estimated: bool = False


class ScheduleSlotItem(BaseModel):
    brand_name: str
    generic_salts: str
    dosage_form: str
    food_timing: Literal["before_food", "after_food", "empty_stomach", "anytime"]
    food_label: str
    source: str
    notes: str = ""


class DailySchedule(BaseModel):
    morning: list[ScheduleSlotItem] = Field(default_factory=list)
    afternoon: list[ScheduleSlotItem] = Field(default_factory=list)
    night: list[ScheduleSlotItem] = Field(default_factory=list)


class ExternalReferenceInfo(BaseModel):
    salt: str
    rxnorm_rxcui: str | None = None
    openfda_warning_snippet: str | None = None
    source: str


class AuditRequest(BaseModel):
    medicines: list[ExtractedMedicine]
    profile_id: int | None = None
    include_external_lookup: bool = False


class AuditResponse(BaseModel):
    overall_risk: Literal["HIGH", "MODERATE", "SAFE"]
    risk_score: int = Field(ge=0, le=100)
    checked_medicines: list[ExtractedMedicine]
    cabinet_medicines_included: list[ExtractedMedicine] = Field(default_factory=list)
    duplicate_salts: list[DuplicateSaltAlert] = Field(default_factory=list)
    interactions: list[InteractionAlert] = Field(default_factory=list)
    food_warnings: list[DrugFoodAlert] = Field(default_factory=list)
    expiry_alerts: list[ExpiryAlert] = Field(default_factory=list)
    jan_aushadhi_savings: list[JanAushadhiComparison] = Field(default_factory=list)
    total_monthly_branded_cost: float = 0.0
    total_monthly_jan_aushadhi_cost: float = 0.0
    total_monthly_savings_inr: float = 0.0
    total_savings_percent: float = 0.0
    daily_schedule: DailySchedule
    plain_english_summary: str
    external_references: list[ExternalReferenceInfo] = Field(default_factory=list)
    disclaimer: str = (
        "MedSafe AI is an educational safety & awareness assistant, not a diagnostic tool. "
        "Never stop prescribed medication without consulting your doctor or pharmacist."
    )


class TranslateSummaryRequest(BaseModel):
    summary_text: str
    target_language: Literal["en", "hi", "kn"] = "en"
    overall_risk: Literal["HIGH", "MODERATE", "SAFE"] = "SAFE"
    key_highlights: list[str] = Field(default_factory=list)


class TranslateSummaryResponse(BaseModel):
    language: Literal["en", "hi", "kn"]
    language_label: str
    speech_locale: str
    translated_text: str
    used_gemini: bool


class FamilyProfileCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    relation: str = Field(default="Family Member", max_length=60)
    age_group: str = Field(default="Adult", max_length=40)
    conditions: str = Field(default="", max_length=240)


class CabinetMedicineCreate(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=160)
    active_salts: list[ActiveSalt] = Field(default_factory=list)
    dosage_form: str = Field(default="Tablet", max_length=60)
    expiry_date: str | None = None
    schedule_slots: list[Literal["morning", "afternoon", "night"]] = Field(
        default_factory=lambda: ["morning"]
    )
    food_timing: Literal["before_food", "after_food", "empty_stomach", "anytime"] = (
        "after_food"
    )
    notes: str | None = None


class CabinetMedicineOut(BaseModel):
    id: int
    profile_id: int
    brand_name: str
    active_salts: list[ActiveSalt]
    dosage_form: str
    expiry_date: str | None
    schedule_slots: list[str]
    food_timing: str
    notes: str | None
    added_at: datetime


class FamilyProfileOut(BaseModel):
    id: int
    name: str
    relation: str
    age_group: str
    conditions: str
    created_at: datetime
    medicines: list[CabinetMedicineOut] = Field(default_factory=list)
