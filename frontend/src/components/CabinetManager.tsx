"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  Clock,
  FolderHeart,
  Loader2,
  Plus,
  ScanLine,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  addMedicineToCabinet,
  createFamilyProfile,
  fetchDrugCatalog,
  fetchFamilyProfiles,
  removeMedicineFromCabinet,
  runSafetyAudit,
} from "@/lib/api";
import type {
  AuditResponse,
  CatalogDrug,
  ExtractedMedicine,
  FamilyProfile,
  FoodTiming,
  ScheduleSlot,
} from "@/lib/types";
import { SafetyAuditDashboard } from "./SafetyAuditDashboard";

export function CabinetManager() {
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Profile Form
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRelation, setNewRelation] = useState("Parent");
  const [newAgeGroup, setNewAgeGroup] = useState("Senior (60+)");
  const [newConditions, setNewConditions] = useState("");

  // Quick Add Medicine to Cabinet
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<CatalogDrug[]>([]);
  const [customBrand, setCustomBrand] = useState("");
  const [customSalt, setCustomSalt] = useState("");
  const [customMg, setCustomMg] = useState("");
  const [customExpiry, setCustomExpiry] = useState("");

  // Audit entire cabinet
  const [auditing, setAuditing] = useState(false);
  const [cabinetAudit, setCabinetAudit] = useState<AuditResponse | null>(null);

  const loadProfiles = async (preferId?: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchFamilyProfiles();
      setProfiles(list);
      if (preferId && list.some((p) => p.id === preferId)) {
        setSelectedId(preferId);
      } else if (selectedId && list.some((p) => p.id === selectedId)) {
        setSelectedId(selectedId);
      } else if (list.length > 0) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not connect to MedSafe AI backend (http://localhost:8000)."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedProfile = profiles.find((p) => p.id === selectedId) ?? null;

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      const created = await createFamilyProfile({
        name: newName.trim(),
        relation: newRelation,
        age_group: newAgeGroup,
        conditions: newConditions.trim(),
      });
      setShowProfileForm(false);
      setNewName("");
      setNewConditions("");
      setCabinetAudit(null);
      await loadProfiles(created.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create profile.");
    }
  };

  const handleSearchCatalog = async (q: string) => {
    setCatalogQuery(q);
    if (!q.trim()) {
      setCatalogResults([]);
      return;
    }
    try {
      const res = await fetchDrugCatalog(q);
      setCatalogResults(res.slice(0, 6));
    } catch {
      setCatalogResults([]);
    }
  };

  const handleAddCatalogMed = async (drug: CatalogDrug) => {
    if (!selectedProfile) return;
    const slots: ScheduleSlot[] =
      drug.default_schedule === "morning_night"
        ? ["morning", "night"]
        : drug.default_schedule === "afternoon"
        ? ["afternoon"]
        : drug.default_schedule === "night"
        ? ["night"]
        : ["morning"];

    await addMedicineToCabinet(selectedProfile.id, {
      brand_name: drug.brand_name,
      active_salts: drug.active_salts,
      dosage_form: drug.dosage_form,
      expiry_date: null,
      schedule_slots: slots,
      food_timing: drug.food_timing,
      notes: drug.therapeutic_class,
    });
    setCatalogQuery("");
    setCatalogResults([]);
    setCabinetAudit(null);
    await loadProfiles(selectedProfile.id);
  };

  const handleAddCustomMed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile || !customBrand.trim()) return;
    await addMedicineToCabinet(selectedProfile.id, {
      brand_name: customBrand.trim(),
      active_salts: customSalt.trim()
        ? [
            {
              salt: customSalt.trim(),
              strength_mg: customMg ? Number(customMg) : null,
              unit: "mg",
            },
          ]
        : [],
      dosage_form: "Tablet",
      expiry_date: customExpiry.trim() || null,
      schedule_slots: ["morning"],
      food_timing: "after_food" as FoodTiming,
      notes: "Added manually",
    });
    setCustomBrand("");
    setCustomSalt("");
    setCustomMg("");
    setCustomExpiry("");
    setCabinetAudit(null);
    await loadProfiles(selectedProfile.id);
  };

  const handleRemoveMed = async (medId: number) => {
    if (!selectedProfile) return;
    await removeMedicineFromCabinet(selectedProfile.id, medId);
    setCabinetAudit(null);
    await loadProfiles(selectedProfile.id);
  };

  const handleAuditEntireCabinet = async () => {
    if (!selectedProfile || selectedProfile.medicines.length === 0) return;
    setAuditing(true);
    setErrorMsg(null);
    try {
      const meds: ExtractedMedicine[] = selectedProfile.medicines.map((m) => ({
        id: `cab-${m.id}`,
        brand_name: m.brand_name,
        active_salts: m.active_salts,
        dosage_form: m.dosage_form,
        expiry_date: m.expiry_date,
        confidence_score: 1.0,
        schedule_slots: m.schedule_slots,
        food_timing: m.food_timing,
        source: "manual",
      }));
      const res = await runSafetyAudit({ medicines: meds, profileId: null });
      setCabinetAudit(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to audit cabinet.");
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 flex items-center gap-2.5">
            <FolderHeart className="h-7 w-7 text-teal-700" />
            Family Medicine Cabinet
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Store each family member&apos;s ongoing medicines in SQLite. New scans automatically
            cross-check against their saved cabinet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowProfileForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          New Family Profile
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 flex items-center gap-3 text-rose-950 text-sm font-medium">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Create Profile Drawer */}
      {showProfileForm && (
        <form
          onSubmit={handleCreateProfile}
          className="no-print bg-white border-2 border-teal-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Profile Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Grandma"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Relation</label>
            <input
              type="text"
              value={newRelation}
              onChange={(e) => setNewRelation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Conditions</label>
            <input
              type="text"
              value={newConditions}
              onChange={(e) => setNewConditions(e.target.value)}
              placeholder="e.g., BP, Thyroid"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowProfileForm(false)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Profile Tabs */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 flex items-center justify-center gap-2 text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
          Loading family medicine cabinets...
        </div>
      ) : (
        <>
          <div className="no-print flex flex-wrap gap-3">
            {profiles.map((p) => {
              const active = p.id === selectedId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setCabinetAudit(null);
                  }}
                  className={`text-left px-4 py-3 rounded-2xl border-2 transition-all ${
                    active
                      ? "bg-teal-700 border-teal-700 text-white shadow-sm"
                      : "bg-white border-slate-200 text-slate-900 hover:border-teal-300"
                  }`}
                >
                  <div className="font-extrabold text-base">{p.name}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      active ? "text-teal-100" : "text-slate-500"
                    }`}
                  >
                    {p.age_group} • {p.medicines.length} medicine
                    {p.medicines.length === 1 ? "" : "s"}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedProfile && (
            <div className="space-y-6">
              {/* Selected Profile Cabinet Panel */}
              <section className="no-print bg-white border-2 border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-950">
                      {selectedProfile.name}&apos;s Saved Medicines
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Conditions:{" "}
                      <span className="font-semibold text-slate-800">
                        {selectedProfile.conditions || "None specified"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/scan?profileId=${selectedProfile.id}`}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold"
                    >
                      <ScanLine className="h-4 w-4" />
                      Scan New Strip for {selectedProfile.name.split(" ")[0]}
                    </Link>

                    <button
                      type="button"
                      disabled={auditing || selectedProfile.medicines.length === 0}
                      onClick={handleAuditEntireCabinet}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-bold"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      {auditing ? "Auditing..." : "Audit Entire Cabinet"}
                    </button>
                  </div>
                </div>

                {/* Saved Medicines List */}
                {selectedProfile.medicines.length === 0 ? (
                  <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-500 text-sm">
                    No medicines saved in {selectedProfile.name}&apos;s cabinet yet. Add from the
                    search bar below or save from a scan.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {selectedProfile.medicines.map((med) => (
                      <div
                        key={med.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-base text-slate-950">
                              {med.brand_name}
                            </span>
                            <span className="text-[11px] font-bold bg-white border border-slate-200 px-2 py-0.5 rounded-full text-slate-700">
                              {med.dosage_form}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-teal-800">
                            {med.active_salts
                              .map(
                                (s) =>
                                  `${s.salt}${s.strength_mg ? ` ${s.strength_mg}${s.unit}` : ""}`
                              )
                              .join(" + ") || "Salt not specified"}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-1">
                            <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-200">
                              <Clock className="h-3 w-3" />
                              {med.schedule_slots.join(", ")} • {med.food_timing.replace("_", " ")}
                            </span>
                            {med.expiry_date && (
                              <span className="bg-white px-2 py-0.5 rounded border border-slate-200">
                                Exp: {med.expiry_date}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveMed(med.id)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-100"
                          title="Remove from cabinet"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick Add to Cabinet */}
                <div className="border-t border-slate-200 pt-4 space-y-4">
                  <div className="relative">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Add Medicine from Indian Drug Database
                    </label>
                    <div className="relative">
                      <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        value={catalogQuery}
                        onChange={(e) => handleSearchCatalog(e.target.value)}
                        placeholder="Search brand or salt (e.g., Ecosprin 75, Brufen 400, Atorva 10)..."
                        className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    {catalogResults.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
                        {catalogResults.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => handleAddCatalogMed(d)}
                            className="w-full text-left px-4 py-2.5 hover:bg-teal-50 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-bold text-sm text-slate-900">{d.brand_name}</div>
                              <div className="text-xs text-slate-600">{d.generic_name}</div>
                            </div>
                            <span className="text-xs font-bold text-teal-700">+ Add to Cabinet</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleAddCustomMed}
                    className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end bg-slate-50 p-3.5 rounded-xl border border-slate-200"
                  >
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Custom Brand Name
                      </label>
                      <input
                        type="text"
                        value={customBrand}
                        onChange={(e) => setCustomBrand(e.target.value)}
                        placeholder="e.g., Sinarest"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Active Salt
                      </label>
                      <input
                        type="text"
                        value={customSalt}
                        onChange={(e) => setCustomSalt(e.target.value)}
                        placeholder="e.g., Paracetamol"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Strength (mg)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={customMg}
                        onChange={(e) => setCustomMg(e.target.value)}
                        placeholder="500"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Expiry (YYYY-MM)
                      </label>
                      <input
                        type="text"
                        value={customExpiry}
                        onChange={(e) => setCustomExpiry(e.target.value)}
                        placeholder="2027-12"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                    >
                      <Plus className="h-4 w-4" />
                      Add Custom
                    </button>
                  </form>
                </div>
              </section>

              {cabinetAudit && (
                <SafetyAuditDashboard
                  audit={cabinetAudit}
                  selectedProfileId={null}
                  selectedProfileName={selectedProfile.name}
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
