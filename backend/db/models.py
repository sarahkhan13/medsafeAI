from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.database import Base


class SaltInfo(Base):
    __tablename__ = "salt_info"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    canonical_name: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    aliases_json: Mapped[list[str]] = mapped_column(JSON, default=list)
    salt_group: Mapped[str] = mapped_column(String(100), index=True)
    max_daily_mg: Mapped[float | None] = mapped_column(Float, nullable=True)
    plain_description: Mapped[str] = mapped_column(Text)
    default_food_timing: Mapped[str] = mapped_column(String(40), default="after_food")
    default_schedule: Mapped[str] = mapped_column(String(40), default="morning")


class DrugBrand(Base):
    __tablename__ = "drug_brands"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    brand_name: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    normalized_brand: Mapped[str] = mapped_column(String(160), index=True)
    manufacturer: Mapped[str] = mapped_column(String(120), default="")
    dosage_form: Mapped[str] = mapped_column(String(60), default="Tablet")
    active_salts_json: Mapped[list[dict]] = mapped_column(JSON, default=list)
    generic_name: Mapped[str] = mapped_column(String(240))
    strip_size: Mapped[int] = mapped_column(Integer, default=10)
    branded_mrp: Mapped[float] = mapped_column(Float)
    jan_aushadhi_price: Mapped[float] = mapped_column(Float)
    monthly_units: Mapped[int] = mapped_column(Integer, default=30)
    default_schedule: Mapped[str] = mapped_column(String(40), default="morning")
    food_timing: Mapped[str] = mapped_column(String(40), default="after_food")
    therapeutic_class: Mapped[str] = mapped_column(String(120), default="")


class DrugInteraction(Base):
    __tablename__ = "drug_interactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    salt_a: Mapped[str] = mapped_column(String(120), index=True)
    salt_b: Mapped[str] = mapped_column(String(120), index=True)
    severity: Mapped[str] = mapped_column(String(20), index=True)  # HIGH, MODERATE, SAFE
    summary: Mapped[str] = mapped_column(String(240))
    explanation: Mapped[str] = mapped_column(Text)
    mechanism: Mapped[str] = mapped_column(Text, default="")
    doctor_questions_json: Mapped[list[str]] = mapped_column(JSON, default=list)


class DrugFoodWarning(Base):
    __tablename__ = "drug_food_warnings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    salt_name: Mapped[str] = mapped_column(String(120), index=True)
    trigger: Mapped[str] = mapped_column(String(120))
    severity: Mapped[str] = mapped_column(String(20), default="MODERATE")  # HIGH, MODERATE, INFO
    rule_type: Mapped[str] = mapped_column(String(30), default="caution")  # avoid, timing, caution
    warning: Mapped[str] = mapped_column(Text)
    doctor_questions_json: Mapped[list[str]] = mapped_column(JSON, default=list)


class FamilyProfile(Base):
    __tablename__ = "family_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    relation: Mapped[str] = mapped_column(String(60), default="Family Member")
    age_group: Mapped[str] = mapped_column(String(40), default="Adult")
    conditions: Mapped[str] = mapped_column(String(240), default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    medicines: Mapped[list["CabinetMedicine"]] = relationship(
        "CabinetMedicine",
        back_populates="profile",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class CabinetMedicine(Base):
    __tablename__ = "cabinet_medicines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    profile_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("family_profiles.id", ondelete="CASCADE"), index=True
    )
    brand_name: Mapped[str] = mapped_column(String(160))
    active_salts_json: Mapped[list[dict]] = mapped_column(JSON, default=list)
    dosage_form: Mapped[str] = mapped_column(String(60), default="Tablet")
    expiry_date: Mapped[str | None] = mapped_column(String(30), nullable=True)
    schedule_slots_json: Mapped[list[str]] = mapped_column(JSON, default=list)
    food_timing: Mapped[str] = mapped_column(String(40), default="after_food")
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    added_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    profile: Mapped["FamilyProfile"] = relationship(
        "FamilyProfile", back_populates="medicines"
    )
