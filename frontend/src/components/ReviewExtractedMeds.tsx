"use client";

import { useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { fetchDrugCatalog } from "@/lib/api";
import type {
  ActiveSalt,
  CatalogDrug,
  ExtractedMedicine,
  FoodTiming,
  ScheduleSlot,
} from "@/lib/types";

interface ReviewExtractedMedsProps {
  medicines: ExtractedMedicine[];
  onChange: (meds: ExtractedMedicine[]) => void;
  onRunAudit: (includeExternalLookup: boolean) => void;
  isAuditing: boolean;
  selectedProfileName?: string;
}

const SLOTS: { id: ScheduleSlot; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "night", label: "Night" },
];

const FOOD_OPTIONS: { id: FoodTiming; label: string }[] = [
  { id: "empty_stomach", label: "Empty Stomach" },
  { id: "before_food", label: "Before Food" },
  { id: "after_food", label: "After Food" },
  { id: "anytime", label: "Anytime" },
];

export function ReviewExtractedMeds({
  medicines,
  onChange,
  onRunAudit,
  isAuditing,
  selectedProfileName,
}: ReviewExtractedMedsProps) {
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<CatalogDrug[]>([]);
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [includeExternal, setIncludeExternal] = useState(false);

  const updateMedicine = (index: number, patch: Partial<ExtractedMedicine>) => {
    const next = [...medicines];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  };

  const removeMedicine = (index: number) => {
    onChange(medicines.filter((_, i) => i !== index));
  };

  const updateSalt = (
    medIdx: number,
    saltIdx: number,
    patch: Partial<ActiveSalt>
  ) => {
    const med = medicines[medIdx];
    const nextSalts = [...med.active_salts];
    nextSalts[saltIdx] = { ...nextSalts[saltIdx], ...patch };
    updateMedicine(medIdx, { active_salts: nextSalts });
  };

  const addSaltRow = (medIdx: number) => {
    const med = medicines[medIdx];
    updateMedicine(medIdx, {
      active_salts: [
        ...med.active_salts,
        { salt: "", strength_mg: null, unit: "mg" },
      ],
    });
  };

  const removeSaltRow = (medIdx: number, saltIdx: number) => {
    const med = medicines[medIdx];
    updateMedicine(medIdx, {
      active_salts: med.active_salts.filter((_, idx) => idx !== saltIdx),
    });
  };

  const toggleSlot = (medIdx: number, slot: ScheduleSlot) => {
    const med = medicines[medIdx];
    const exists = med.schedule_slots.includes(slot);
    const nextSlots = exists
      ? med.schedule_slots.filter((s) => s !== slot)
      : [...med.schedule_slots, slot];
    updateMedicine(medIdx, {
      schedule_slots: nextSlots.length ? nextSlots : ["morning"],
    });
  };

  const addBlankMedicine = () => {
    onChange([
      ...medicines,
      {
        id: `manual-${Date.now()}`,
        brand_name: "",
        active_salts: [{ salt: "", strength_mg: null, unit: "mg" }],
        dosage_form: "Tablet",
        expiry_date: null,
        confidence_score: 1.0,
        schedule_slots: ["morning"],
        food_timing: "after_food",
        source: "manual",
      },
    ]);
  };

  const handleCatalogSearch = async (term: string) => {
    setCatalogQuery(term);
    if (!term.trim()) {
      setCatalogResults([]);
      return;
    }
    setSearchingCatalog(true);
    try {
      const items = await fetchDrugCatalog(term);
      setCatalogResults(items.slice(0, 6));
    } catch {
      setCatalogResults([]);
    } finally {
      setSearchingCatalog(false);
    }
  };

  const addCatalogDrug = (drug: CatalogDrug) => {
    const scheduleSlots: ScheduleSlot[] =
      drug.default_schedule === "morning_night"
        ? ["morning", "night"]
        : drug.default_schedule === "afternoon"
        ? ["afternoon"]
        : drug.default_schedule === "night"
        ? ["night"]
        : ["morning"];

    onChange([
      ...medicines,
      {
        id: `cat-${drug.id}-${Date.now()}`,
        brand_name: drug.brand_name,
        active_salts: drug.active_salts,
        dosage_form: drug.dosage_form,
        expiry_date: null,
        confidence_score: 1.0,
        schedule_slots: scheduleSlots,
        food_timing: drug.food_timing,
        source: "manual",
      },
    ]);
    setCatalogQuery("");
    setCatalogResults([]);
  };

  return (
    <section className="bg-white border-2 border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-950 flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-teal-700" />
            Step 2: Review &amp; Edit Extracted Medicines ({medicines.length})
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Verify brand names, chemical salts, mg strength, and expiry dates before running the
            deterministic safety audit
            {selectedProfileName ? (
              <>
                {" "}
                against <strong className="text-slate-900">{selectedProfileName}&apos;s</strong>{" "}
                cabinet
              </>
            ) : null}
            .
          </p>
        </div>

        <button
          type="button"
          onClick={addBlankMedicine}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Blank Row
        </button>
      </div>

      {/* Quick Indian Drug Catalog Autocomplete */}
      <div className="relative">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
          Quick-Add from Verified Indian Drug Database (45+ Brands)
        </label>
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={catalogQuery}
            onChange={(e) => handleCatalogSearch(e.target.value)}
            placeholder="Type brand or salt (e.g., Dolo 650, Telma, Clopitab, Glycomet)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        {(catalogResults.length > 0 || searchingCatalog) && (
          <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {searchingCatalog ? (
              <div className="p-3 text-sm text-slate-500">Searching medicine catalog...</div>
            ) : (
              catalogResults.map((drug) => (
                <button
                  key={drug.id}
                  type="button"
                  onClick={() => addCatalogDrug(drug)}
                  className="w-full text-left px-4 py-2.5 hover:bg-teal-50 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">{drug.brand_name}</div>
                    <div className="text-xs text-slate-600">{drug.generic_name}</div>
                  </div>
                  <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg shrink-0">
                    + Add
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Editable Medicine Cards */}
      <div className="space-y-4">
        {medicines.map((med, medIdx) => (
          <div
            key={med.id || medIdx}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Brand Name
                </label>
                <input
                  type="text"
                  value={med.brand_name}
                  onChange={(e) =>
                    updateMedicine(medIdx, { brand_name: e.target.value })
                  }
                  placeholder="e.g., Dolo 650"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="w-36">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Dosage Form
                </label>
                <select
                  value={med.dosage_form}
                  onChange={(e) =>
                    updateMedicine(medIdx, { dosage_form: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-900"
                >
                  <option value="Tablet">Tablet</option>
                  <option value="Capsule">Capsule</option>
                  <option value="Syrup">Syrup</option>
                  <option value="Inhaler">Inhaler</option>
                  <option value="Injection">Injection</option>
                  <option value="Drops">Drops</option>
                </select>
              </div>

              <div className="w-40">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Expiry (YYYY-MM)
                </label>
                <input
                  type="text"
                  value={med.expiry_date ?? ""}
                  onChange={(e) =>
                    updateMedicine(medIdx, {
                      expiry_date: e.target.value.trim() || null,
                    })
                  }
                  placeholder="e.g., 2027-10"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 pt-5">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-teal-100 text-teal-800">
                  {Math.round(med.confidence_score * 100)}% conf
                </span>
                <button
                  type="button"
                  onClick={() => removeMedicine(medIdx)}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-100 transition-colors"
                  title="Remove medicine"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Active Salts */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <FlaskConical className="h-3.5 w-3.5 text-teal-700" />
                  Active Chemical Salts
                </span>
                <button
                  type="button"
                  onClick={() => addSaltRow(medIdx)}
                  className="text-xs font-bold text-teal-700 hover:text-teal-900"
                >
                  + Add Salt
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {med.active_salts.map((s, saltIdx) => (
                  <div
                    key={saltIdx}
                    className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200"
                  >
                    <input
                      type="text"
                      value={s.salt}
                      onChange={(e) =>
                        updateSalt(medIdx, saltIdx, { salt: e.target.value })
                      }
                      placeholder="Chemical Salt (e.g., Paracetamol)"
                      className="flex-1 min-w-0 px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none"
                    />
                    <input
                      type="number"
                      step="any"
                      value={s.strength_mg ?? ""}
                      onChange={(e) =>
                        updateSalt(medIdx, saltIdx, {
                          strength_mg: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      placeholder="mg"
                      className="w-20 px-2 py-1 text-sm border border-slate-200 rounded bg-slate-50 text-slate-900"
                    />
                    <select
                      value={s.unit}
                      onChange={(e) =>
                        updateSalt(medIdx, saltIdx, { unit: e.target.value })
                      }
                      className="w-16 px-1.5 py-1 text-xs font-semibold border border-slate-200 rounded bg-slate-50"
                    >
                      <option value="mg">mg</option>
                      <option value="mcg">mcg</option>
                      <option value="IU">IU</option>
                      <option value="ml">ml</option>
                    </select>
                    {med.active_salts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSaltRow(medIdx, saltIdx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Remove salt"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Timing & Food Hints */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t border-slate-200/80">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-600 mr-1">Schedule:</span>
                {SLOTS.map((slot) => {
                  const active = med.schedule_slots.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleSlot(medIdx, slot.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                        active
                          ? "bg-teal-700 text-white"
                          : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600">Food Rule:</span>
                <select
                  value={med.food_timing ?? "after_food"}
                  onChange={(e) =>
                    updateMedicine(medIdx, {
                      food_timing: e.target.value as FoodTiming,
                    })
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                >
                  {FOOD_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-200">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeExternal}
            onChange={(e) => setIncludeExternal(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <span>
            Also fetch live <strong>RxNorm &amp; openFDA</strong> drug references (optional)
          </span>
        </label>

        <button
          type="button"
          disabled={isAuditing || medicines.length === 0 || medicines.every((m) => !m.brand_name.trim())}
          onClick={() => onRunAudit(includeExternal)}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white font-bold text-base shadow-sm transition-colors"
        >
          <ShieldAlert className="h-5 w-5" />
          {isAuditing ? "Running Deterministic Safety Engine..." : "Run Safety Audit"}
        </button>
      </div>
    </section>
  );
}
