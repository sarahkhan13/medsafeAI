import type {
  AuditResponse,
  CabinetMedicine,
  CatalogDrug,
  ExtractedMedicine,
  ExtractionResponse,
  FamilyProfile,
  FoodTiming,
  RiskLevel,
  ScheduleSlot,
  TranslateSummaryResponse,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function checkApiHealth(): Promise<{
  status: string;
  gemini_model: string;
  gemini_configured: boolean;
}> {
  const res = await fetch(`${API_BASE}/api/health`, { cache: "no-store" });
  return handleResponse(res);
}

export async function extractMedicinesFromImages(
  files: File[]
): Promise<ExtractionResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  const res = await fetch(`${API_BASE}/api/scan/extract`, {
    method: "POST",
    body: formData,
  });
  return handleResponse<ExtractionResponse>(res);
}

export async function runSafetyAudit(params: {
  medicines: ExtractedMedicine[];
  profileId?: number | null;
  includeExternalLookup?: boolean;
}): Promise<AuditResponse> {
  const res = await fetch(`${API_BASE}/api/safety/audit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      medicines: params.medicines,
      profile_id: params.profileId ?? null,
      include_external_lookup: params.includeExternalLookup ?? false,
    }),
  });
  return handleResponse<AuditResponse>(res);
}

export async function translateSummary(params: {
  summaryText: string;
  targetLanguage: "en" | "hi" | "kn";
  overallRisk: RiskLevel;
  keyHighlights?: string[];
}): Promise<TranslateSummaryResponse> {
  const res = await fetch(`${API_BASE}/api/translate-summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      summary_text: params.summaryText,
      target_language: params.targetLanguage,
      overall_risk: params.overallRisk,
      key_highlights: params.keyHighlights ?? [],
    }),
  });
  return handleResponse<TranslateSummaryResponse>(res);
}

export async function fetchDrugCatalog(query = ""): Promise<CatalogDrug[]> {
  const url = `${API_BASE}/api/drugs/catalog${query ? `?q=${encodeURIComponent(query)}` : ""}`;
  const res = await fetch(url, { cache: "no-store" });
  const data = await handleResponse<{ count: number; items: CatalogDrug[] }>(res);
  return data.items;
}

export async function fetchFamilyProfiles(): Promise<FamilyProfile[]> {
  const res = await fetch(`${API_BASE}/api/profiles`, { cache: "no-store" });
  return handleResponse<FamilyProfile[]>(res);
}

export async function createFamilyProfile(payload: {
  name: string;
  relation: string;
  age_group: string;
  conditions: string;
}): Promise<FamilyProfile> {
  const res = await fetch(`${API_BASE}/api/profiles`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<FamilyProfile>(res);
}

export async function addMedicineToCabinet(
  profileId: number,
  payload: {
    brand_name: string;
    active_salts: { salt: string; strength_mg: number | null; unit: string }[];
    dosage_form: string;
    expiry_date: string | null;
    schedule_slots: ScheduleSlot[];
    food_timing: FoodTiming;
    notes?: string | null;
  }
): Promise<CabinetMedicine> {
  const res = await fetch(`${API_BASE}/api/profiles/${profileId}/cabinet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<CabinetMedicine>(res);
}

export async function removeMedicineFromCabinet(
  profileId: number,
  medicineId: number
): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/profiles/${profileId}/cabinet/${medicineId}`,
    { method: "DELETE" }
  );
  return handleResponse<void>(res);
}
