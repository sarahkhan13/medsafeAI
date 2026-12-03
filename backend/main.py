from contextlib import asynccontextmanager
import logging

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db import (
    AsyncSessionLocal,
    CabinetMedicine,
    DrugBrand,
    FamilyProfile,
    get_db,
    init_db,
)
from db.seed_data import seed_database
from schemas.safety import (
    ActiveSalt,
    AuditRequest,
    AuditResponse,
    CabinetMedicineCreate,
    CabinetMedicineOut,
    ExtractionResponse,
    FamilyProfileCreate,
    FamilyProfileOut,
    TranslateSummaryRequest,
    TranslateSummaryResponse,
)
from services.gemini_service import (
    GeminiConfigError,
    GeminiQuotaError,
    extract_medicines_from_images,
    translate_safety_summary,
)
from services.safety_engine import run_safety_audit

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    async with AsyncSessionLocal() as session:
        await seed_database(session)
    yield


app = FastAPI(
    title="MedSafe AI API",
    description="Smart Medicine Strip & Prescription Safety Checker (Gemini Multimodal + Deterministic Safety Engine)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _cabinet_med_to_out(med: CabinetMedicine) -> CabinetMedicineOut:
    return CabinetMedicineOut(
        id=med.id,
        profile_id=med.profile_id,
        brand_name=med.brand_name,
        active_salts=[ActiveSalt(**s) for s in (med.active_salts_json or [])],
        dosage_form=med.dosage_form,
        expiry_date=med.expiry_date,
        schedule_slots=med.schedule_slots_json or ["morning"],
        food_timing=med.food_timing or "after_food",
        notes=med.notes,
        added_at=med.added_at,
    )


def _profile_to_out(profile: FamilyProfile) -> FamilyProfileOut:
    return FamilyProfileOut(
        id=profile.id,
        name=profile.name,
        relation=profile.relation,
        age_group=profile.age_group,
        conditions=profile.conditions,
        created_at=profile.created_at,
        medicines=[_cabinet_med_to_out(m) for m in (profile.medicines or [])],
    )


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "service": "MedSafe AI Backend",
        "gemini_model": settings.gemini_model,
        "gemini_configured": bool(
            settings.gemini_api_key.strip()
            and settings.gemini_api_key.strip() != "your_gemini_api_key_here"
        ),
    }


@app.post("/api/scan/extract", response_model=ExtractionResponse)
async def scan_extract_medicines(
    files: list[UploadFile] = File(..., description="1 to 5 medicine strip or prescription images"),
):
    if not files:
        raise HTTPException(status_code=400, detail="Please upload at least one image.")
    if len(files) > 5:
        raise HTTPException(status_code=400, detail="Maximum 5 images can be batched in one scan.")

    image_payloads: list[tuple[bytes, str, str]] = []
    for f in files:
        content = await f.read()
        if not content:
            continue
        mime = f.content_type or "image/jpeg"
        if not mime.startswith("image/"):
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type '{mime}' for {f.filename}. Upload PNG, JPEG, or WebP images.",
            )
        image_payloads.append((content, mime, f.filename or "strip.jpg"))

    if not image_payloads:
        raise HTTPException(status_code=400, detail="Uploaded files were empty.")

    try:
        return await extract_medicines_from_images(image_payloads)
    except GeminiConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except GeminiQuotaError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Gemini extraction failed")
        raise HTTPException(
            status_code=502,
            detail=f"Could not extract medicine data from image(s): {exc}",
        ) from exc


@app.post("/api/safety/audit", response_model=AuditResponse)
async def audit_medicines(
    payload: AuditRequest,
    db: AsyncSession = Depends(get_db),
):
    if not payload.medicines:
        raise HTTPException(status_code=400, detail="Provide at least one medicine to audit.")
    return await run_safety_audit(
        session=db,
        scanned_medicines=payload.medicines,
        profile_id=payload.profile_id,
        include_external_lookup=payload.include_external_lookup,
    )


@app.post("/api/translate-summary", response_model=TranslateSummaryResponse)
async def translate_summary(payload: TranslateSummaryRequest):
    return await translate_safety_summary(
        summary_text=payload.summary_text,
        target_language=payload.target_language,
        overall_risk=payload.overall_risk,
        key_highlights=payload.key_highlights,
    )


@app.get("/api/drugs/catalog")
async def search_drug_catalog(
    q: str = Query(default="", description="Optional search term for brand or generic salt"),
    db: AsyncSession = Depends(get_db),
):
    rows = (await db.execute(select(DrugBrand).order_by(DrugBrand.brand_name))).scalars().all()
    term = q.strip().lower()
    items = []
    for r in rows:
        if term and term not in r.brand_name.lower() and term not in r.generic_name.lower():
            continue
        items.append(
            {
                "id": r.id,
                "brand_name": r.brand_name,
                "generic_name": r.generic_name,
                "active_salts": r.active_salts_json,
                "dosage_form": r.dosage_form,
                "strip_size": r.strip_size,
                "branded_mrp": r.branded_mrp,
                "jan_aushadhi_price": r.jan_aushadhi_price,
                "therapeutic_class": r.therapeutic_class,
                "default_schedule": r.default_schedule,
                "food_timing": r.food_timing,
            }
        )
    return {"count": len(items), "items": items}


@app.get("/api/profiles", response_model=list[FamilyProfileOut])
async def list_profiles(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(FamilyProfile).order_by(FamilyProfile.id))).scalars().all()
    return [_profile_to_out(p) for p in rows]


@app.post("/api/profiles", response_model=FamilyProfileOut, status_code=201)
async def create_profile(
    payload: FamilyProfileCreate,
    db: AsyncSession = Depends(get_db),
):
    existing = (
        await db.execute(select(FamilyProfile).where(FamilyProfile.name == payload.name.strip()))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="A family profile with this name already exists.")
    profile = FamilyProfile(
        name=payload.name.strip(),
        relation=payload.relation.strip(),
        age_group=payload.age_group.strip(),
        conditions=payload.conditions.strip(),
    )
    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return _profile_to_out(profile)


@app.delete("/api/profiles/{profile_id}", status_code=204)
async def delete_profile(profile_id: int, db: AsyncSession = Depends(get_db)):
    profile = (
        await db.execute(select(FamilyProfile).where(FamilyProfile.id == profile_id))
    ).scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found.")
    await db.delete(profile)
    await db.commit()


@app.post(
    "/api/profiles/{profile_id}/cabinet",
    response_model=CabinetMedicineOut,
    status_code=201,
)
async def add_cabinet_medicine(
    profile_id: int,
    payload: CabinetMedicineCreate,
    db: AsyncSession = Depends(get_db),
):
    profile = (
        await db.execute(select(FamilyProfile).where(FamilyProfile.id == profile_id))
    ).scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Family profile not found.")

    med = CabinetMedicine(
        profile_id=profile_id,
        brand_name=payload.brand_name.strip(),
        active_salts_json=[s.model_dump() for s in payload.active_salts],
        dosage_form=payload.dosage_form,
        expiry_date=payload.expiry_date,
        schedule_slots_json=list(payload.schedule_slots),
        food_timing=payload.food_timing,
        notes=payload.notes,
    )
    db.add(med)
    await db.commit()
    await db.refresh(med)
    return _cabinet_med_to_out(med)


@app.delete("/api/profiles/{profile_id}/cabinet/{medicine_id}", status_code=204)
async def remove_cabinet_medicine(
    profile_id: int,
    medicine_id: int,
    db: AsyncSession = Depends(get_db),
):
    med = (
        await db.execute(
            select(CabinetMedicine).where(
                CabinetMedicine.id == medicine_id,
                CabinetMedicine.profile_id == profile_id,
            )
        )
    ).scalar_one_or_none()
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found in profile cabinet.")
    await db.delete(med)
    await db.commit()
