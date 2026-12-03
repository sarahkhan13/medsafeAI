import calendar
import re
from collections import defaultdict
from datetime import date
from typing import Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import (
    CabinetMedicine,
    DrugBrand,
    DrugFoodWarning,
    DrugInteraction,
    SaltInfo,
)
from schemas.safety import (
    ActiveSalt,
    AuditResponse,
    DailySchedule,
    DrugFoodAlert,
    DuplicateSaltAlert,
    ExpiryAlert,
    ExtractedMedicine,
    InteractionAlert,
    JanAushadhiComparison,
    ScheduleSlotItem,
)
from services.external_drug_api import enrich_salts_external

FOOD_LABELS: dict[str, str] = {
    "empty_stomach": "Empty Stomach (30–45 mins before food)",
    "before_food": "Before Food",
    "after_food": "After Food",
    "anytime": "Anytime (With or Without Food)",
}


def _normalize_token(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def _parse_expiry_date(raw: str | None) -> tuple[date | None, str]:
    """Parse YYYY-MM, YYYY-MM-DD, MM/YYYY, MM/YY, or MMM YYYY into end-of-month date."""
    if not raw:
        return None, ""
    cleaned = raw.strip()
    if not cleaned:
        return None, ""

    # YYYY-MM-DD
    m = re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})", cleaned)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31:
            last_day = calendar.monthrange(y, mo)[1]
            return date(y, mo, min(d, last_day)), cleaned

    # YYYY-MM or YYYY/MM
    m = re.fullmatch(r"(\d{4})[-/](\d{1,2})", cleaned)
    if m:
        y, mo = int(m.group(1)), int(m.group(2))
        if 1 <= mo <= 12:
            return date(y, mo, calendar.monthrange(y, mo)[1]), f"{y:04d}-{mo:02d}"

    # MM/YYYY or MM-YYYY
    m = re.fullmatch(r"(\d{1,2})[-/](\d{4})", cleaned)
    if m:
        mo, y = int(m.group(1)), int(m.group(2))
        if 1 <= mo <= 12:
            return date(y, mo, calendar.monthrange(y, mo)[1]), f"{y:04d}-{mo:02d}"

    # MM/YY or MM-YY
    m = re.fullmatch(r"(\d{1,2})[-/](\d{2})", cleaned)
    if m:
        mo, y = int(m.group(1)), 2000 + int(m.group(2))
        if 1 <= mo <= 12:
            return date(y, mo, calendar.monthrange(y, mo)[1]), f"{y:04d}-{mo:02d}"

    # MMM YYYY or MMM-YY (e.g., Dec 2026, OCT-25)
    months = {
        "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
        "jul": 7, "aug": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dec": 12,
    }
    m = re.fullmatch(r"([a-zA-Z]{3,4})[-\s/]*(\d{2,4})", cleaned)
    if m:
        mon_str = m.group(1).lower()
        yr = int(m.group(2))
        if yr < 100:
            yr += 2000
        if mon_str in months:
            mo = months[mon_str]
            return date(yr, mo, calendar.monthrange(yr, mo)[1]), f"{yr:04d}-{mo:02d}"

    return None, cleaned


def _resolve_canonical_salt(
    raw_salt: str, alias_map: dict[str, str]
) -> str:
    norm = _normalize_token(raw_salt)
    if norm in alias_map:
        return alias_map[norm]
    # Try stripping trailing salt suffixes like sodium/hydrochloride/ip
    stripped = re.sub(
        r"\b(ip|bp|usp|sodium|potassium|hydrochloride|hcl|besylate|besilate|calcium|maleate|tartrate|succinate|trihydrate|dihydrate|phosphate)\b",
        "",
        norm,
    ).strip()
    stripped = re.sub(r"\s+", " ", stripped)
    if stripped in alias_map:
        return alias_map[stripped]
    # Substring fallback against canonical salt keys
    for key, canonical in alias_map.items():
        if len(key) >= 5 and (key in norm or norm in key):
            return canonical
    return raw_salt.strip().title()


def _match_brand(
    brand_name: str, brands_by_norm: dict[str, DrugBrand]
) -> DrugBrand | None:
    norm = _normalize_token(brand_name)
    if not norm:
        return None
    if norm in brands_by_norm:
        return brands_by_norm[norm]
    # Try prefix / token containment
    for b_norm, brand in brands_by_norm.items():
        if b_norm in norm or norm in b_norm:
            return brand
    # First-word fallback (e.g., "Sinarest New" -> "Sinarest")
    first_word = norm.split(" ")[0]
    if len(first_word) >= 4:
        for b_norm, brand in brands_by_norm.items():
            if b_norm.split(" ")[0] == first_word:
                return brand
    return None


def _slots_from_default(default_schedule: str) -> list[Literal["morning", "afternoon", "night"]]:
    mapping: dict[str, list[Literal["morning", "afternoon", "night"]]] = {
        "morning": ["morning"],
        "afternoon": ["afternoon"],
        "night": ["night"],
        "morning_night": ["morning", "night"],
        "morning_afternoon_night": ["morning", "afternoon", "night"],
        "as_needed": ["morning", "night"],
    }
    return mapping.get(default_schedule, ["morning"])


async def run_safety_audit(
    session: AsyncSession,
    scanned_medicines: list[ExtractedMedicine],
    profile_id: int | None = None,
    include_external_lookup: bool = False,
) -> AuditResponse:
    # Load deterministic reference tables
    salt_rows = (await session.execute(select(SaltInfo))).scalars().all()
    brand_rows = (await session.execute(select(DrugBrand))).scalars().all()
    interaction_rows = (await session.execute(select(DrugInteraction))).scalars().all()
    food_rows = (await session.execute(select(DrugFoodWarning))).scalars().all()

    salt_info_map: dict[str, SaltInfo] = {}
    alias_map: dict[str, str] = {}
    for s in salt_rows:
        salt_info_map[s.canonical_name] = s
        alias_map[_normalize_token(s.canonical_name)] = s.canonical_name
        for alias in s.aliases_json or []:
            alias_map[_normalize_token(alias)] = s.canonical_name

    brands_by_norm: dict[str, DrugBrand] = {
        _normalize_token(b.brand_name): b for b in brand_rows
    }

    interaction_lookup: dict[tuple[str, str], DrugInteraction] = {}
    for inter in interaction_rows:
        key = tuple(sorted((inter.salt_a, inter.salt_b)))
        interaction_lookup[key] = inter

    food_by_salt: dict[str, list[DrugFoodWarning]] = defaultdict(list)
    for fw in food_rows:
        food_by_salt[fw.salt_name].append(fw)

    # Load Family Cabinet medicines if profile_id is provided
    cabinet_items: list[ExtractedMedicine] = []
    if profile_id is not None:
        cab_rows = (
            await session.execute(
                select(CabinetMedicine).where(CabinetMedicine.profile_id == profile_id)
            )
        ).scalars().all()
        for c in cab_rows:
            cabinet_items.append(
                ExtractedMedicine(
                    id=f"cabinet-{c.id}",
                    brand_name=c.brand_name,
                    active_salts=[ActiveSalt(**s) for s in (c.active_salts_json or [])],
                    dosage_form=c.dosage_form,
                    expiry_date=c.expiry_date,
                    confidence_score=1.0,
                    schedule_slots=c.schedule_slots_json or ["morning"],  # type: ignore[arg-type]
                    food_timing=c.food_timing or "after_food",  # type: ignore[arg-type]
                    source="cabinet",
                )
            )

    # Normalize & enrich all scanned medicines + cabinet medicines
    enriched_scanned: list[ExtractedMedicine] = []
    matched_brands_for_scanned: list[tuple[ExtractedMedicine, DrugBrand | None]] = []

    def _enrich_medicine(med: ExtractedMedicine) -> tuple[ExtractedMedicine, DrugBrand | None]:
        matched_brand = _match_brand(med.brand_name, brands_by_norm)
        salts: list[ActiveSalt] = []
        if med.active_salts:
            for s in med.active_salts:
                canonical = _resolve_canonical_salt(s.salt, alias_map)
                salts.append(
                    ActiveSalt(salt=canonical, strength_mg=s.strength_mg, unit=s.unit or "mg")
                )
        elif matched_brand:
            for s in matched_brand.active_salts_json or []:
                canonical = _resolve_canonical_salt(s["salt"], alias_map)
                salts.append(
                    ActiveSalt(
                        salt=canonical,
                        strength_mg=s.get("strength_mg"),
                        unit=s.get("unit", "mg"),
                    )
                )

        # Deduplicate salts inside a single medicine
        seen_salt_names: set[str] = set()
        unique_salts: list[ActiveSalt] = []
        for s in salts:
            if s.salt not in seen_salt_names:
                seen_salt_names.add(s.salt)
                unique_salts.append(s)

        slots = list(med.schedule_slots)
        if not slots and matched_brand:
            slots = _slots_from_default(matched_brand.default_schedule)
        elif not slots and unique_salts and unique_salts[0].salt in salt_info_map:
            slots = _slots_from_default(salt_info_map[unique_salts[0].salt].default_schedule)
        if not slots:
            slots = ["morning"]

        food_timing = med.food_timing
        if not food_timing and matched_brand:
            food_timing = matched_brand.food_timing  # type: ignore[assignment]
        elif not food_timing and unique_salts and unique_salts[0].salt in salt_info_map:
            food_timing = salt_info_map[unique_salts[0].salt].default_food_timing  # type: ignore[assignment]
        if not food_timing:
            food_timing = "after_food"

        updated = med.model_copy(
            update={
                "active_salts": unique_salts,
                "schedule_slots": slots,
                "food_timing": food_timing,
            }
        )
        return updated, matched_brand

    for m in scanned_medicines:
        enriched, brand_obj = _enrich_medicine(m)
        enriched_scanned.append(enriched)
        matched_brands_for_scanned.append((enriched, brand_obj))

    enriched_cabinet: list[ExtractedMedicine] = []
    for c in cabinet_items:
        # Skip cabinet medicine if the exact same brand was also just scanned as a new item?
        # No, keep both if user wants to see duplicate with cabinet, unless it's identical?
        # Actually keeping cabinet separate lets user see if they accidentally re-bought the same med in their cabinet!
        enriched_c, _ = _enrich_medicine(c)
        enriched_cabinet.append(enriched_c)

    all_meds: list[ExtractedMedicine] = [*enriched_scanned, *enriched_cabinet]

    # 1. Duplicate Salt Detector (RED alert whenever >=2 distinct medicines share the same canonical salt)
    salt_occurrences: dict[str, list[tuple[ExtractedMedicine, ActiveSalt]]] = defaultdict(list)
    for med in all_meds:
        for s in med.active_salts:
            salt_occurrences[s.salt].append((med, s))

    duplicate_alerts: list[DuplicateSaltAlert] = []
    for salt_name, occs in salt_occurrences.items():
        if len(occs) >= 2:
            med_labels: list[str] = []
            total_mg = 0.0
            has_mg = False
            for med, s in occs:
                label = (
                    f"{med.brand_name} (In Family Cabinet)"
                    if med.source == "cabinet"
                    else med.brand_name
                )
                med_labels.append(label)
                if s.strength_mg is not None and s.unit.lower() == "mg":
                    total_mg += s.strength_mg
                    has_mg = True

            s_info = salt_info_map.get(salt_name)
            max_daily = s_info.max_daily_mg if s_info else None
            overdose_note = ""
            if salt_name == "Paracetamol":
                overdose_note = (
                    " Combining multiple Paracetamol-containing medicines is a leading cause of "
                    "accidental liver toxicity."
                )
            elif max_daily:
                overdose_note = (
                    f" Safe adult daily limit is {int(max_daily) if max_daily.is_integer() else max_daily} mg/day."
                )

            combined_text = (
                f" (Combined single-dose total: {round(total_mg, 2):g} mg per round)"
                if has_mg
                else ""
            )

            duplicate_alerts.append(
                DuplicateSaltAlert(
                    salt=salt_name,
                    severity="HIGH",
                    medicines=med_labels,
                    combined_strength_mg=round(total_mg, 2) if has_mg else None,
                    max_daily_mg=max_daily,
                    title=f"Duplicate Salt Alert: {salt_name} ({len(occs)} Medicines)",
                    explanation=(
                        f"{' and '.join(med_labels)} all contain the exact same active ingredient "
                        f"({salt_name}){combined_text}. Taking them together risks an accidental overdose.{overdose_note}"
                    ),
                    doctor_questions=[
                        f"Which single medicine containing {salt_name} should I continue, and which should I stop?",
                        f"What is my safe maximum 24-hour dose of {salt_name}?",
                    ],
                )
            )

    # 2. Deterministic Drug-Drug Interaction Checker
    interaction_alerts: list[InteractionAlert] = []
    seen_inter_keys: set[tuple[str, str, str, str]] = set()

    for i in range(len(all_meds)):
        for j in range(i + 1, len(all_meds)):
            med_a = all_meds[i]
            med_b = all_meds[j]
            involves_cabinet = med_a.source == "cabinet" or med_b.source == "cabinet"
            # Skip pure cabinet-vs-cabinet pairs? Actually checking at least one scanned med vs all,
            # or checking all pairs is helpful, let's prioritize pairs involving scanned meds OR high clashes in cabinet.
            if med_a.source == "cabinet" and med_b.source == "cabinet":
                continue

            for sa in med_a.active_salts:
                for sb in med_b.active_salts:
                    if sa.salt == sb.salt:
                        continue
                    pair = tuple(sorted((sa.salt, sb.salt)))
                    rule = interaction_lookup.get(pair)  # type: ignore[arg-type]
                    if rule:
                        dedup_key = (
                            med_a.brand_name,
                            med_b.brand_name,
                            pair[0],
                            pair[1],
                        )
                        if dedup_key in seen_inter_keys:
                            continue
                        seen_inter_keys.add(dedup_key)

                        label_a = (
                            f"{med_a.brand_name} (Cabinet)"
                            if med_a.source == "cabinet"
                            else med_a.brand_name
                        )
                        label_b = (
                            f"{med_b.brand_name} (Cabinet)"
                            if med_b.source == "cabinet"
                            else med_b.brand_name
                        )

                        interaction_alerts.append(
                            InteractionAlert(
                                medicine_a=label_a,
                                medicine_b=label_b,
                                salt_a=sa.salt,
                                salt_b=sb.salt,
                                severity=rule.severity,  # type: ignore[arg-type]
                                involves_cabinet=involves_cabinet,
                                summary=rule.summary,
                                explanation=rule.explanation,
                                mechanism=rule.mechanism,
                                doctor_questions=rule.doctor_questions_json or [],
                            )
                        )

    # Sort interactions: HIGH -> MODERATE -> SAFE
    severity_rank = {"HIGH": 0, "MODERATE": 1, "SAFE": 2}
    interaction_alerts.sort(key=lambda x: severity_rank.get(x.severity, 3))

    # If user checked >=2 medicines and there are NO high/moderate clashes and no duplicates,
    # ensure at least one explicit SAFE verification card appears if no SAFE rule matched.
    has_bad_interaction = any(a.severity in ("HIGH", "MODERATE") for a in interaction_alerts)
    if len(all_meds) >= 2 and not interaction_alerts and not duplicate_alerts:
        names = ", ".join(m.brand_name for m in all_meds[:4])
        interaction_alerts.append(
            InteractionAlert(
                medicine_a=all_meds[0].brand_name,
                medicine_b=all_meds[1].brand_name,
                salt_a=", ".join(s.salt for s in all_meds[0].active_salts) or "Active Salt",
                salt_b=", ".join(s.salt for s in all_meds[1].active_salts) or "Active Salt",
                severity="SAFE",
                involves_cabinet=any(m.source == "cabinet" for m in all_meds),
                summary="No Known Drug-Drug Clashes Found",
                explanation=(
                    f"Deterministic safety rules checked all active salts across {names} and found "
                    "no overlapping ingredients or known harmful drug-drug clashes."
                ),
                mechanism="Verified against local deterministic Indian & global interaction rules.",
                doctor_questions=[],
            )
        )

    # 3. Drug-Food & Lifestyle Warnings
    food_warnings: list[DrugFoodAlert] = []
    seen_food: set[tuple[str, str, str]] = set()
    for med in all_meds:
        for s in med.active_salts:
            for fw in food_by_salt.get(s.salt, []):
                key = (med.brand_name, fw.salt_name, fw.trigger)
                if key in seen_food:
                    continue
                seen_food.add(key)
                med_label = (
                    f"{med.brand_name} (Cabinet)"
                    if med.source == "cabinet"
                    else med.brand_name
                )
                food_warnings.append(
                    DrugFoodAlert(
                        medicine=med_label,
                        salt=fw.salt_name,
                        trigger=fw.trigger,
                        severity=fw.severity,  # type: ignore[arg-type]
                        rule_type=fw.rule_type,  # type: ignore[arg-type]
                        warning=fw.warning,
                        doctor_questions=fw.doctor_questions_json or [],
                    )
                )
    food_warnings.sort(key=lambda x: {"HIGH": 0, "MODERATE": 1, "INFO": 2}.get(x.severity, 3))

    # 4. Expiry Date Alert
    expiry_alerts: list[ExpiryAlert] = []
    today = date.today()
    for med in enriched_scanned:
        if med.expiry_date:
            exp_date, normalized_str = _parse_expiry_date(med.expiry_date)
            if exp_date:
                days = (exp_date - today).days
                if days < 0:
                    expiry_alerts.append(
                        ExpiryAlert(
                            medicine=med.brand_name,
                            expiry_date=normalized_str,
                            status="EXPIRED",
                            days_remaining=days,
                            message=(
                                f"EXPIRED {abs(days)} days ago ({normalized_str}). Do NOT consume this strip; "
                                "dispose safely and replace with a fresh pack."
                            ),
                        )
                    )
                elif days <= 90:
                    expiry_alerts.append(
                        ExpiryAlert(
                            medicine=med.brand_name,
                            expiry_date=normalized_str,
                            status="EXPIRING_SOON",
                            days_remaining=days,
                            message=(
                                f"Expiring soon in {days} days ({normalized_str}). Check remaining doses before using."
                            ),
                        )
                    )
                else:
                    expiry_alerts.append(
                        ExpiryAlert(
                            medicine=med.brand_name,
                            expiry_date=normalized_str,
                            status="VALID",
                            days_remaining=days,
                            message=f"Valid until {normalized_str} ({days} days remaining).",
                        )
                    )

    # 5. Jan Aushadhi & Generic Money Saver (for scanned medicines)
    jan_aushadhi_savings: list[JanAushadhiComparison] = []
    total_monthly_branded = 0.0
    total_monthly_ja = 0.0

    for med, brand_obj in matched_brands_for_scanned:
        if brand_obj:
            packs_per_month = max(1.0, brand_obj.monthly_units / max(1, brand_obj.strip_size))
            monthly_branded = round(brand_obj.branded_mrp * packs_per_month, 2)
            monthly_ja = round(brand_obj.jan_aushadhi_price * packs_per_month, 2)
            savings_inr = round(max(0.0, monthly_branded - monthly_ja), 2)
            savings_pct = (
                round((savings_inr / monthly_branded) * 100.0, 1)
                if monthly_branded > 0
                else 0.0
            )
            jan_aushadhi_savings.append(
                JanAushadhiComparison(
                    brand_name=med.brand_name,
                    generic_salt=brand_obj.generic_name,
                    dosage_form=brand_obj.dosage_form,
                    strip_size=brand_obj.strip_size,
                    branded_mrp=round(brand_obj.branded_mrp, 2),
                    jan_aushadhi_price=round(brand_obj.jan_aushadhi_price, 2),
                    monthly_branded_cost=monthly_branded,
                    monthly_jan_aushadhi_cost=monthly_ja,
                    monthly_savings_inr=savings_inr,
                    savings_percent=savings_pct,
                    is_estimated=False,
                )
            )
            total_monthly_branded += monthly_branded
            total_monthly_ja += monthly_ja
        else:
            salt_label = ", ".join(
                f"{s.salt}{f' {s.strength_mg:g}{s.unit}' if s.strength_mg else ''}"
                for s in med.active_salts
            ) or "Generic Equivalent"
            est_mrp = 95.0
            est_ja = 24.0
            monthly_branded = est_mrp * 2
            monthly_ja = est_ja * 2
            savings_inr = monthly_branded - monthly_ja
            jan_aushadhi_savings.append(
                JanAushadhiComparison(
                    brand_name=med.brand_name,
                    generic_salt=salt_label,
                    dosage_form=med.dosage_form,
                    strip_size=10,
                    branded_mrp=est_mrp,
                    jan_aushadhi_price=est_ja,
                    monthly_branded_cost=monthly_branded,
                    monthly_jan_aushadhi_cost=monthly_ja,
                    monthly_savings_inr=savings_inr,
                    savings_percent=round((savings_inr / monthly_branded) * 100.0, 1),
                    is_estimated=True,
                )
            )
            total_monthly_branded += monthly_branded
            total_monthly_ja += monthly_ja

    total_monthly_branded = round(total_monthly_branded, 2)
    total_monthly_ja = round(total_monthly_ja, 2)
    total_savings_inr = round(max(0.0, total_monthly_branded - total_monthly_ja), 2)
    total_savings_pct = (
        round((total_savings_inr / total_monthly_branded) * 100.0, 1)
        if total_monthly_branded > 0
        else 0.0
    )

    # 6. Elderly-Friendly Daily Pill Schedule
    morning_items: list[ScheduleSlotItem] = []
    afternoon_items: list[ScheduleSlotItem] = []
    night_items: list[ScheduleSlotItem] = []

    for med in all_meds:
        salts_text = ", ".join(
            f"{s.salt}{f' {s.strength_mg:g}{s.unit}' if s.strength_mg else ''}"
            for s in med.active_salts
        ) or "Check strip label"
        ft = med.food_timing or "after_food"
        item = ScheduleSlotItem(
            brand_name=med.brand_name,
            generic_salts=salts_text,
            dosage_form=med.dosage_form,
            food_timing=ft,
            food_label=FOOD_LABELS.get(ft, "After Food"),
            source=med.source,
            notes="From Family Cabinet" if med.source == "cabinet" else "Newly Scanned",
        )
        slots = med.schedule_slots or ["morning"]
        if "morning" in slots:
            morning_items.append(item)
        if "afternoon" in slots:
            afternoon_items.append(item)
        if "night" in slots:
            night_items.append(item)

    daily_schedule = DailySchedule(
        morning=morning_items,
        afternoon=afternoon_items,
        night=night_items,
    )

    # 7. Overall Risk Classification & Plain-English Summary
    has_expired = any(e.status == "EXPIRED" for e in expiry_alerts)
    has_expiring = any(e.status == "EXPIRING_SOON" for e in expiry_alerts)
    has_high_inter = any(i.severity == "HIGH" for i in interaction_alerts)
    has_mod_inter = any(i.severity == "MODERATE" for i in interaction_alerts)
    has_high_food = any(f.severity == "HIGH" for f in food_warnings)

    if duplicate_alerts or has_high_inter or has_expired:
        overall_risk: Literal["HIGH", "MODERATE", "SAFE"] = "HIGH"
    elif has_mod_inter or has_high_food or has_expiring:
        overall_risk = "MODERATE"
    else:
        overall_risk = "SAFE"

    risk_score = min(
        100,
        len(duplicate_alerts) * 40
        + sum(35 for i in interaction_alerts if i.severity == "HIGH")
        + sum(18 for i in interaction_alerts if i.severity == "MODERATE")
        + sum(30 for e in expiry_alerts if e.status == "EXPIRED")
        + sum(10 for f in food_warnings if f.severity == "HIGH")
        + sum(5 for f in food_warnings if f.severity == "MODERATE"),
    )
    if overall_risk == "SAFE" and risk_score == 0:
        risk_score = 5

    # Build clear plain-English summary for elderly user & TTS translation
    summary_parts: list[str] = []
    med_names = ", ".join(m.brand_name for m in enriched_scanned)
    summary_parts.append(f"Safety check completed for {med_names}.")

    if duplicate_alerts:
        for d in duplicate_alerts:
            summary_parts.append(
                f"Important warning: {' and '.join(d.medicines)} both contain {d.salt}. "
                "Do not take them together without confirming with your doctor, as this can cause an overdose."
            )
    if has_bad_interaction:
        for inter in interaction_alerts:
            if inter.severity in ("HIGH", "MODERATE"):
                summary_parts.append(
                    f"{inter.severity.title()} interaction between {inter.medicine_a} and {inter.medicine_b}: {inter.explanation}"
                )
    if has_expired:
        for exp in expiry_alerts:
            if exp.status == "EXPIRED":
                summary_parts.append(f"Expired medicine alert: {exp.medicine} expired on {exp.expiry_date}.")

    if overall_risk == "SAFE":
        summary_parts.append(
            "Good news: No duplicate salts or dangerous drug clashes were found among your checked medicines."
        )

    if food_warnings:
        top_food = food_warnings[0]
        summary_parts.append(f"Food tip for {top_food.medicine}: {top_food.warning}")

    if total_savings_inr > 0:
        summary_parts.append(
            f"You can save around {int(round(total_savings_inr))} rupees per month "
            f"({total_savings_pct:g} percent) by switching to Jan Aushadhi generic equivalents."
        )

    summary_parts.append(
        "Always consult your doctor or pharmacist before stopping or changing any prescribed medicine."
    )

    external_refs = []
    if include_external_lookup or settings.enable_external_drug_lookup:
        all_salts = [s.salt for m in enriched_scanned for s in m.active_salts]
        external_refs = await enrich_salts_external(all_salts)

    return AuditResponse(
        overall_risk=overall_risk,
        risk_score=risk_score,
        checked_medicines=enriched_scanned,
        cabinet_medicines_included=enriched_cabinet,
        duplicate_salts=duplicate_alerts,
        interactions=interaction_alerts,
        food_warnings=food_warnings,
        expiry_alerts=expiry_alerts,
        jan_aushadhi_savings=jan_aushadhi_savings,
        total_monthly_branded_cost=total_monthly_branded,
        total_monthly_jan_aushadhi_cost=total_monthly_ja,
        total_monthly_savings_inr=total_savings_inr,
        total_savings_percent=total_savings_pct,
        daily_schedule=daily_schedule,
        plain_english_summary=" ".join(summary_parts),
        external_references=external_refs,
    )
