export type ScheduleSlot = "morning" | "afternoon" | "night";
export type FoodTiming = "before_food" | "after_food" | "empty_stomach" | "anytime";
export type RiskLevel = "HIGH" | "MODERATE" | "SAFE";

export interface ActiveSalt {
  salt: string;
  strength_mg: number | null;
  unit: string;
}

export interface ExtractedMedicine {
  id: string;
  brand_name: string;
  active_salts: ActiveSalt[];
  dosage_form: string;
  expiry_date: string | null;
  confidence_score: number;
  schedule_slots: ScheduleSlot[];
  food_timing: FoodTiming | null;
  source: "scan" | "cabinet" | "demo" | "manual";
  image_index?: number | null;
}

export interface ExtractionResponse {
  medicines: ExtractedMedicine[];
  model_used: string;
  pipeline_notes: string[];
  used_demo_fallback: boolean;
}

export interface DuplicateSaltAlert {
  salt: string;
  severity: "HIGH" | "MODERATE";
  medicines: string[];
  combined_strength_mg: number | null;
  max_daily_mg: number | null;
  title: string;
  explanation: string;
  doctor_questions: string[];
}

export interface InteractionAlert {
  medicine_a: string;
  medicine_b: string;
  salt_a: string;
  salt_b: string;
  severity: RiskLevel;
  involves_cabinet: boolean;
  summary: string;
  explanation: string;
  mechanism: string;
  doctor_questions: string[];
}

export interface DrugFoodAlert {
  medicine: string;
  salt: string;
  trigger: string;
  severity: "HIGH" | "MODERATE" | "INFO";
  rule_type: "avoid" | "timing" | "caution";
  warning: string;
  doctor_questions: string[];
}

export interface ExpiryAlert {
  medicine: string;
  expiry_date: string;
  status: "EXPIRED" | "EXPIRING_SOON" | "VALID";
  days_remaining: number;
  message: string;
}

export interface JanAushadhiComparison {
  brand_name: string;
  generic_salt: string;
  dosage_form: string;
  strip_size: number;
  branded_mrp: number;
  jan_aushadhi_price: number;
  monthly_branded_cost: number;
  monthly_jan_aushadhi_cost: number;
  monthly_savings_inr: number;
  savings_percent: number;
  is_estimated: boolean;
}

export interface ScheduleSlotItem {
  brand_name: string;
  generic_salts: string;
  dosage_form: string;
  food_timing: FoodTiming;
  food_label: string;
  source: string;
  notes: string;
}

export interface DailySchedule {
  morning: ScheduleSlotItem[];
  afternoon: ScheduleSlotItem[];
  night: ScheduleSlotItem[];
}

export interface ExternalReferenceInfo {
  salt: string;
  rxnorm_rxcui: string | null;
  openfda_warning_snippet: string | null;
  source: string;
}

export interface AuditResponse {
  overall_risk: RiskLevel;
  risk_score: number;
  checked_medicines: ExtractedMedicine[];
  cabinet_medicines_included: ExtractedMedicine[];
  duplicate_salts: DuplicateSaltAlert[];
  interactions: InteractionAlert[];
  food_warnings: DrugFoodAlert[];
  expiry_alerts: ExpiryAlert[];
  jan_aushadhi_savings: JanAushadhiComparison[];
  total_monthly_branded_cost: number;
  total_monthly_jan_aushadhi_cost: number;
  total_monthly_savings_inr: number;
  total_savings_percent: number;
  daily_schedule: DailySchedule;
  plain_english_summary: string;
  external_references: ExternalReferenceInfo[];
  disclaimer: string;
}

export interface TranslateSummaryResponse {
  language: "en" | "hi" | "kn";
  language_label: string;
  speech_locale: string;
  translated_text: string;
  used_gemini: boolean;
}

export interface CabinetMedicine {
  id: number;
  profile_id: number;
  brand_name: string;
  active_salts: ActiveSalt[];
  dosage_form: string;
  expiry_date: string | null;
  schedule_slots: ScheduleSlot[];
  food_timing: FoodTiming;
  notes: string | null;
  added_at: string;
}

export interface FamilyProfile {
  id: number;
  name: string;
  relation: string;
  age_group: string;
  conditions: string;
  created_at: string;
  medicines: CabinetMedicine[];
}

export interface CatalogDrug {
  id: number;
  brand_name: string;
  generic_name: string;
  active_salts: ActiveSalt[];
  dosage_form: string;
  strip_size: number;
  branded_mrp: number;
  jan_aushadhi_price: number;
  therapeutic_class: string;
  default_schedule: string;
  food_timing: FoodTiming;
}
