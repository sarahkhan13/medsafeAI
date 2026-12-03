"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  BookmarkPlus,
  CalendarX2,
  Check,
  CheckCircle2,
  Database,
  HelpCircle,
  Layers,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";
import type { AuditResponse } from "@/lib/types";
import { DailyPillSchedule } from "./DailyPillSchedule";
import { DoctorPdfExport } from "./DoctorPdfExport";
import { JanAushadhiSavings } from "./JanAushadhiSavings";
import { MultilingualVoiceGuide } from "./MultilingualVoiceGuide";

interface SafetyAuditDashboardProps {
  audit: AuditResponse;
  selectedProfileId: number | null;
  selectedProfileName?: string;
  onSaveToCabinet?: () => Promise<void>;
}

export function SafetyAuditDashboard({
  audit,
  selectedProfileId,
  selectedProfileName,
  onSaveToCabinet,
}: SafetyAuditDashboardProps) {
  const [savingCabinet, setSavingCabinet] = useState(false);
  const [savedToCabinet, setSavedToCabinet] = useState(false);

  const handleSave = async () => {
    if (!onSaveToCabinet) return;
    setSavingCabinet(true);
    try {
      await onSaveToCabinet();
      setSavedToCabinet(true);
    } finally {
      setSavingCabinet(false);
    }
  };

  const riskConfig = {
    HIGH: {
      bg: "bg-rose-50 border-rose-300",
      badge: "bg-rose-600 text-white",
      text: "text-rose-950",
      icon: <AlertOctagon className="h-8 w-8 text-rose-600 shrink-0" />,
      title: "HIGH SAFETY ALERT — Action Recommended Before Taking Together",
    },
    MODERATE: {
      bg: "bg-amber-50 border-amber-300",
      badge: "bg-amber-600 text-white",
      text: "text-amber-950",
      icon: <AlertTriangle className="h-8 w-8 text-amber-600 shrink-0" />,
      title: "MODERATE CAUTION — Timing & Monitoring Recommended",
    },
    SAFE: {
      bg: "bg-emerald-50 border-emerald-300",
      badge: "bg-emerald-600 text-white",
      text: "text-emerald-950",
      icon: <ShieldCheck className="h-8 w-8 text-emerald-600 shrink-0" />,
      title: "SAFE ROUTINE — No Duplicate Salts or Drug Clashes Detected",
    },
  }[audit.overall_risk];

  const keyHighlights: string[] = [
    ...audit.duplicate_salts.map((d) => `${d.title}.`),
    ...audit.interactions
      .filter((i) => i.severity !== "SAFE")
      .map((i) => `${i.medicine_a} and ${i.medicine_b}: ${i.summary}.`),
    ...audit.expiry_alerts
      .filter((e) => e.status !== "VALID")
      .map((e) => `${e.medicine}: ${e.message}`),
  ];

  return (
    <div className="space-y-6">
      {/* Overall Risk Hero Banner */}
      <section className={`border-2 rounded-2xl p-5 sm:p-6 shadow-sm ${riskConfig.bg}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {riskConfig.icon}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full ${riskConfig.badge}`}
                >
                  {audit.overall_risk} RISK
                </span>
                <span className="text-xs font-bold text-slate-700 bg-white/80 border border-slate-200 px-2.5 py-1 rounded-full">
                  {audit.checked_medicines.length} Scanned
                  {audit.cabinet_medicines_included.length > 0
                    ? ` + ${audit.cabinet_medicines_included.length} Cabinet (${selectedProfileName})`
                    : ""}
                </span>
              </div>
              <h2 className={`text-xl sm:text-2xl font-extrabold ${riskConfig.text}`}>
                {riskConfig.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-800 leading-relaxed max-w-3xl">
                {audit.plain_english_summary}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <DoctorPdfExport audit={audit} profileName={selectedProfileName} />
            {selectedProfileId !== null && onSaveToCabinet && (
              <button
                type="button"
                disabled={savingCabinet || savedToCabinet}
                onClick={handleSave}
                className={`no-print inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                  savedToCabinet
                    ? "bg-emerald-700 text-white"
                    : "bg-teal-700 hover:bg-teal-800 text-white"
                }`}
              >
                {savedToCabinet ? (
                  <>
                    <Check className="h-4 w-4" />
                    Saved to {selectedProfileName}&apos;s Cabinet
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="h-4 w-4" />
                    {savingCabinet
                      ? "Saving..."
                      : `Save to ${selectedProfileName || "Profile"} Cabinet`}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Multilingual Voice Guide */}
      <MultilingualVoiceGuide
        plainEnglishSummary={audit.plain_english_summary}
        overallRisk={audit.overall_risk}
        keyHighlights={keyHighlights}
      />

      {/* 1. Duplicate Salt Detector (RED) */}
      {audit.duplicate_salts.length > 0 && (
        <section className="print-break-avoid space-y-3">
          <h3 className="text-lg font-extrabold text-rose-900 flex items-center gap-2">
            <Layers className="h-5 w-5 text-rose-600" />
            Duplicate Active Salt Detector (Accidental Overdose Risk)
          </h3>
          <div className="grid grid-cols-1 gap-4">
            {audit.duplicate_salts.map((dup, idx) => (
              <div
                key={idx}
                className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider bg-rose-600 text-white px-3 py-1 rounded-full">
                    RED ALERT • DUPLICATE {dup.salt.toUpperCase()}
                  </span>
                  {dup.combined_strength_mg !== null && (
                    <span className="text-sm font-extrabold text-rose-900 bg-white px-3 py-1 rounded-lg border border-rose-200">
                      Combined Dose: {dup.combined_strength_mg} mg
                      {dup.max_daily_mg ? ` (Daily Max: ${dup.max_daily_mg} mg)` : ""}
                    </span>
                  )}
                </div>
                <h4 className="text-lg font-extrabold text-rose-950">{dup.title}</h4>
                <p className="text-sm sm:text-base text-rose-950/90 leading-relaxed">
                  {dup.explanation}
                </p>

                {dup.doctor_questions.length > 0 && (
                  <div className="bg-white/90 border border-rose-200 rounded-xl p-3.5">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-rose-800 flex items-center gap-1.5 mb-1.5">
                      <HelpCircle className="h-4 w-4" />
                      Questions to Ask Your Doctor
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-800 font-medium">
                      {dup.doctor_questions.map((q, qIdx) => (
                        <li key={qIdx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Drug-Drug Interaction Checker */}
      <section className="print-break-avoid space-y-3">
        <h3 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-teal-700" />
          Deterministic Drug-Drug Interaction Check
        </h3>

        {audit.interactions.length === 0 ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-center gap-3 text-emerald-950">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
            <p className="text-sm sm:text-base font-semibold">
              No pairwise drug-drug clashes found across the checked medicines.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {audit.interactions.map((inter, idx) => {
              const style =
                inter.severity === "HIGH"
                  ? "bg-rose-50 border-rose-300 text-rose-950"
                  : inter.severity === "MODERATE"
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : "bg-emerald-50 border-emerald-300 text-emerald-950";
              const badge =
                inter.severity === "HIGH"
                  ? "bg-rose-600 text-white"
                  : inter.severity === "MODERATE"
                  ? "bg-amber-600 text-white"
                  : "bg-emerald-600 text-white";

              return (
                <div key={idx} className={`border-2 rounded-2xl p-5 space-y-3 ${style}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full ${badge}`}
                      >
                        {inter.severity}
                      </span>
                      <span className="font-extrabold text-base">
                        {inter.medicine_a} <span className="opacity-60">×</span> {inter.medicine_b}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {inter.involves_cabinet && (
                        <span className="text-xs font-bold bg-indigo-100 text-indigo-900 px-2.5 py-1 rounded-full">
                          Family Cabinet Clash
                        </span>
                      )}
                      <span className="text-xs font-semibold bg-white/80 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-full">
                        {inter.salt_a} + {inter.salt_b}
                      </span>
                    </div>
                  </div>

                  <h4 className="text-lg font-extrabold">{inter.summary}</h4>
                  <p className="text-sm sm:text-base leading-relaxed">{inter.explanation}</p>
                  {inter.mechanism && (
                    <p className="text-xs text-slate-700 bg-white/60 rounded-lg px-3 py-2">
                      <strong>Clinical Mechanism:</strong> {inter.mechanism}
                    </p>
                  )}

                  {inter.doctor_questions.length > 0 && (
                    <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5 mb-1.5">
                        <HelpCircle className="h-4 w-4 text-teal-700" />
                        Questions to Ask Your Doctor
                      </div>
                      <ul className="list-disc pl-5 space-y-1 text-sm text-slate-800 font-medium">
                        {inter.doctor_questions.map((q, qIdx) => (
                          <li key={qIdx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Expiry Date Alerts */}
      {audit.expiry_alerts.length > 0 && (
        <section className="print-break-avoid space-y-3">
          <h3 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
            <CalendarX2 className="h-5 w-5 text-teal-700" />
            Expiry Date Verification
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {audit.expiry_alerts.map((exp, idx) => {
              const cls =
                exp.status === "EXPIRED"
                  ? "bg-rose-50 border-rose-300 text-rose-950"
                  : exp.status === "EXPIRING_SOON"
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : "bg-emerald-50 border-emerald-200 text-emerald-950";
              return (
                <div key={idx} className={`border-2 rounded-xl p-4 space-y-1 ${cls}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold">{exp.medicine}</span>
                    <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-white/80">
                      {exp.status.replace("_", " ")} • {exp.expiry_date}
                    </span>
                  </div>
                  <p className="text-sm">{exp.message}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Drug-Food & Lifestyle Warnings */}
      {audit.food_warnings.length > 0 && (
        <section className="print-break-avoid space-y-3">
          <h3 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
            <UtensilsCrossed className="h-5 w-5 text-teal-700" />
            Drug-Food, Drink &amp; Lifestyle Rules
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {audit.food_warnings.map((fw, idx) => {
              const cardCls =
                fw.severity === "HIGH"
                  ? "border-rose-200 bg-rose-50/70"
                  : fw.severity === "MODERATE"
                  ? "border-amber-200 bg-amber-50/70"
                  : "border-sky-200 bg-sky-50/70";
              const tagCls =
                fw.rule_type === "avoid"
                  ? "bg-rose-600 text-white"
                  : fw.rule_type === "timing"
                  ? "bg-teal-700 text-white"
                  : "bg-amber-600 text-white";

              return (
                <div key={idx} className={`border-2 rounded-xl p-4 space-y-2 ${cardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-950">
                      {fw.medicine} <span className="text-xs font-semibold text-slate-600">({fw.salt})</span>
                    </span>
                    <span className={`text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${tagCls}`}>
                      {fw.rule_type}: {fw.trigger}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{fw.warning}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Jan Aushadhi & Generic Money Saver */}
      <JanAushadhiSavings
        items={audit.jan_aushadhi_savings}
        totalMonthlyBranded={audit.total_monthly_branded_cost}
        totalMonthlyJanAushadhi={audit.total_monthly_jan_aushadhi_cost}
        totalSavingsInr={audit.total_monthly_savings_inr}
        totalSavingsPercent={audit.total_savings_percent}
      />

      {/* 6. Elderly-Friendly Daily Pill Schedule */}
      <DailyPillSchedule schedule={audit.daily_schedule} />

      {/* 7. Optional RxNorm / openFDA Live References */}
      {audit.external_references.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Database className="h-4 w-4 text-teal-700" />
            Live External References (RxNorm &amp; openFDA)
          </h3>
          <div className="space-y-2.5">
            {audit.external_references.map((ref, idx) => (
              <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm">
                <div className="font-bold text-slate-900">
                  {ref.salt}{" "}
                  {ref.rxnorm_rxcui && (
                    <span className="text-xs font-semibold text-teal-700 ml-2">
                      RxCUI: {ref.rxnorm_rxcui}
                    </span>
                  )}
                </div>
                {ref.openfda_warning_snippet && (
                  <p className="text-xs text-slate-600 mt-1">{ref.openfda_warning_snippet}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
