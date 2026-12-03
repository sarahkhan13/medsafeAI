from schemas.safety import ActiveSalt, ExtractedMedicine
from services.safety_engine import run_safety_audit


def _med(
    brand: str,
    salts: list[tuple[str, float | None, str]],
    expiry: str | None = None,
) -> ExtractedMedicine:
    return ExtractedMedicine(
        id=f"test-{brand.lower().replace(' ', '-')}",
        brand_name=brand,
        active_salts=[
            ActiveSalt(salt=s, strength_mg=mg, unit=u) for s, mg, u in salts
        ],
        dosage_form="Tablet",
        expiry_date=expiry,
        source="demo",
    )


async def test_duplicate_paracetamol_dolo_sinarest(db_session):
    meds = [
        _med("Dolo 650", [("Paracetamol", 650.0, "mg")], expiry="2028-04"),
        _med("Sinarest", [("Paracetamol", 500.0, "mg"), ("Phenylephrine", 10.0, "mg")]),
    ]
    res = await run_safety_audit(db_session, meds)
    assert res.overall_risk == "HIGH"
    assert len(res.duplicate_salts) == 1
    assert res.duplicate_salts[0].salt == "Paracetamol"
    assert res.duplicate_salts[0].combined_strength_mg == 1150.0
    assert res.total_monthly_savings_inr > 0


async def test_elderly_clash_aspirin_ibuprofen_metformin(db_session):
    meds = [
        _med("Ecosprin 75", [("Aspirin", 75.0, "mg")]),
        _med("Brufen 400", [("Ibuprofen", 400.0, "mg")]),
        _med("Glycomet 500 SR", [("Metformin", 500.0, "mg")]),
    ]
    res = await run_safety_audit(db_session, meds)
    assert res.overall_risk == "HIGH"
    severities = {i.severity for i in res.interactions}
    assert "HIGH" in severities
    assert "MODERATE" in severities
    assert any(len(i.doctor_questions) > 0 for i in res.interactions if i.severity == "HIGH")


async def test_safe_routine_and_expired_alert(db_session):
    meds = [
        _med("Pan-D", [("Pantoprazole", 40.0, "mg"), ("Domperidone", 30.0, "mg")], expiry="2023-01"),
        _med("Neurobion Forte", [("Methylcobalamin", 15.0, "mcg")], expiry="2028-10"),
    ]
    res = await run_safety_audit(db_session, meds)
    assert res.overall_risk == "HIGH"
    assert any(e.status == "EXPIRED" and e.medicine == "Pan-D" for e in res.expiry_alerts)
    assert len(res.daily_schedule.morning) >= 2


async def test_cabinet_cross_check_with_dad_profile(db_session):
    # Dad profile (id=2 in seed) has Telma 40 (Telmisartan) and Glycomet 500 SR (Metformin)
    # Scanning Brufen 400 (Ibuprofen) should clash with BOTH Telma 40 and Glycomet 500 SR in Dad's cabinet!
    from sqlalchemy import select
    from db.models import FamilyProfile

    dad = (
        await db_session.execute(
            select(FamilyProfile).where(FamilyProfile.name == "Dad (BP & Diabetes)")
        )
    ).scalar_one()
    meds = [_med("Brufen 400", [("Ibuprofen", 400.0, "mg")])]
    res = await run_safety_audit(db_session, meds, profile_id=dad.id)
    assert res.overall_risk == "MODERATE"
    assert len(res.cabinet_medicines_included) == 2
    assert any(i.involves_cabinet for i in res.interactions)
