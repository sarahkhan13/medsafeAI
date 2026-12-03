"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileImage,
  FolderHeart,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  X,
} from "lucide-react";
import { DEMO_PRESETS, type DemoPreset } from "@/data/demoPresets";
import {
  addMedicineToCabinet,
  extractMedicinesFromImages,
  fetchFamilyProfiles,
  runSafetyAudit,
} from "@/lib/api";
import type { AuditResponse, ExtractedMedicine, FamilyProfile } from "@/lib/types";
import { ReviewExtractedMeds } from "./ReviewExtractedMeds";
import { SafetyAuditDashboard } from "./SafetyAuditDashboard";

type PipelineStep = 0 | 1 | 2 | 3 | 4;

const PIPELINE_STEPS = [
  { step: 1, label: "1. Uploading Photos" },
  { step: 2, label: "2. Reading Strips (Gemini)" },
  { step: 3, label: "3. Checking Salts" },
  { step: 4, label: "4. Safety Report Ready" },
];

export function ScannerWorkbench() {
  const searchParams = useSearchParams();
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);

  const [pipelineStep, setPipelineStep] = useState<PipelineStep>(0);
  const [extracting, setExtracting] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pipelineNotes, setPipelineNotes] = useState<string[]>([]);
  const [modelUsed, setModelUsed] = useState<string | null>(null);

  const [extractedMeds, setExtractedMeds] = useState<ExtractedMedicine[]>([]);
  const [auditResult, setAuditResult] = useState<AuditResponse | null>(null);
  const [activePresetTitle, setActivePresetTitle] = useState<string | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchFamilyProfiles()
      .then((list) => {
        setProfiles(list);
        const paramPid = searchParams.get("profileId");
        if (paramPid) {
          const parsed = Number(paramPid);
          if (list.some((p) => p.id === parsed)) {
            setSelectedProfileId(parsed);
            return;
          }
        }
        if (list.length > 0) {
          setSelectedProfileId(list[0].id);
        }
      })
      .catch(() => {
        // Backend may still be booting
      });
  }, [searchParams]);

  useEffect(() => {
    const presetId = searchParams.get("preset");
    if (presetId) {
      const found = DEMO_PRESETS.find((p) => p.id === presetId);
      if (found) {
        loadDemoPreset(found);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter((f) => f.type.startsWith("image/"));
    if (!arr.length) {
      setErrorMsg("Please choose photo files (JPG, PNG, or WebP).");
      return;
    }
    setErrorMsg(null);
    setFiles((prev) => [...prev, ...arr].slice(0, 5));
    setActivePresetTitle(null);
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const openLiveCamera = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setErrorMsg(
        "Camera permission was blocked. Please tap 'Choose Photos from Device' instead."
      );
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], `strip-capture-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        addFiles([capturedFile]);
        stopCamera();
      },
      "image/jpeg",
      0.92
    );
  };

  const handleGeminiExtract = async () => {
    if (!files.length) return;
    setErrorMsg(null);
    setAuditResult(null);
    setExtracting(true);
    setPipelineStep(1);

    try {
      await new Promise((r) => setTimeout(r, 250));
      setPipelineStep(2);
      const res = await extractMedicinesFromImages(files);
      setExtractedMeds(res.medicines);
      setModelUsed(res.model_used);
      setPipelineNotes(res.pipeline_notes);
      if (res.medicines.length === 0) {
        setErrorMsg(
          "Could not read any medicine names from those photos. Please try a clearer photo or add medicines below."
        );
      }
    } catch (err) {
      setPipelineStep(0);
      setErrorMsg(err instanceof Error ? err.message : "Failed to read medicine photos.");
    } finally {
      setExtracting(false);
    }
  };

  const handleRunAudit = async (includeExternalLookup: boolean) => {
    if (!extractedMeds.length) return;
    setErrorMsg(null);
    setAuditing(true);
    setPipelineStep(3);

    try {
      await new Promise((r) => setTimeout(r, 220));
      setPipelineStep(4);
      const res = await runSafetyAudit({
        medicines: extractedMeds,
        profileId: selectedProfileId,
        includeExternalLookup,
      });
      setAuditResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Safety check failed.");
    } finally {
      setAuditing(false);
    }
  };

  const loadDemoPreset = async (preset: DemoPreset) => {
    setErrorMsg(null);
    setFiles([]);
    setActivePresetTitle(preset.title);
    setModelUsed("Demo Example");
    setPipelineNotes([
      `Loaded example "${preset.title}". Your safety report is shown below, and you can also edit any medicine.`,
    ]);
    const cloned = preset.medicines.map((m) => ({
      ...m,
      active_salts: m.active_salts.map((s) => ({ ...s })),
      schedule_slots: [...m.schedule_slots],
    }));
    setExtractedMeds(cloned);
    setPipelineStep(3);
    setAuditing(true);
    try {
      await new Promise((r) => setTimeout(r, 200));
      setPipelineStep(4);
      const res = await runSafetyAudit({
        medicines: cloned,
        profileId: selectedProfileId,
        includeExternalLookup: false,
      });
      setAuditResult(res);
    } catch (err) {
      setAuditResult(null);
      setErrorMsg(err instanceof Error ? err.message : "Demo check failed.");
    } finally {
      setAuditing(false);
    }
  };

  const handleSaveToCabinet = async () => {
    if (selectedProfileId === null || !auditResult) return;
    for (const med of auditResult.checked_medicines) {
      await addMedicineToCabinet(selectedProfileId, {
        brand_name: med.brand_name,
        active_salts: med.active_salts,
        dosage_form: med.dosage_form,
        expiry_date: med.expiry_date,
        schedule_slots: med.schedule_slots.length ? med.schedule_slots : ["morning"],
        food_timing: med.food_timing ?? "after_food",
        notes: "Added from MedSafe AI Scanner",
      });
    }
    const refreshed = await fetchFamilyProfiles();
    setProfiles(refreshed);
  };

  const selectedProfile = profiles.find((p) => p.id === selectedProfileId);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-7">
      {/* Page Title */}
      <div className="no-print">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
          Check Medicine Strips &amp; Prescriptions
        </h1>
        <p className="text-base sm:text-lg text-slate-700 mt-1.5">
          Follow the simple steps below. You can check up to 5 medicine photos together.
        </p>
      </div>

      {/* Step 1: Tap-Friendly Family Profile Selector */}
      <section className="no-print bg-white border-2 border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-2.5">
          <FolderHeart className="h-6 w-6 text-teal-700 shrink-0" />
          <h2 className="text-xl font-extrabold text-slate-950">
            Step 1: Who are these medicines for?
          </h2>
        </div>
        <p className="text-sm sm:text-base text-slate-600">
          Tap a family member below to automatically check for clashes with their saved daily
          medicines.
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          {profiles.map((p) => {
            const active = p.id === selectedProfileId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedProfileId(p.id)}
                className={`flex items-center gap-2.5 px-4 py-3 min-h-12 rounded-xl border-2 text-left transition-all ${
                  active
                    ? "bg-teal-700 border-teal-700 text-white shadow-sm"
                    : "bg-slate-50 border-slate-300 text-slate-900 hover:border-teal-500"
                }`}
              >
                <UserCheck className="h-5 w-5 shrink-0" />
                <div>
                  <div className="font-extrabold text-base leading-tight">{p.name}</div>
                  <div
                    className={`text-xs font-semibold ${
                      active ? "text-teal-100" : "text-slate-600"
                    }`}
                  >
                    {p.medicines.length} saved tablet{p.medicines.length === 1 ? "" : "s"}
                  </div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedProfileId(null)}
            className={`px-4 py-3 min-h-12 rounded-xl border-2 text-base font-bold transition-all ${
              selectedProfileId === null
                ? "bg-slate-900 border-slate-900 text-white"
                : "bg-white border-slate-300 text-slate-800 hover:bg-slate-100"
            }`}
          >
            Just Check Strips Only
          </button>
        </div>
      </section>

      {/* Live Pipeline Progress Bar */}
      {(pipelineStep > 0 || extracting || auditing) && (
        <div className="no-print bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PIPELINE_STEPS.map((item) => {
              const isDone =
                pipelineStep > item.step ||
                (item.step === 2 && !extracting && extractedMeds.length > 0) ||
                (item.step === 4 && !auditing && auditResult !== null);
              const isActive =
                (item.step <= 2 && extracting && pipelineStep === item.step) ||
                (item.step >= 3 && auditing && pipelineStep === item.step);

              return (
                <div
                  key={item.step}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border-2 text-sm font-extrabold transition-colors ${
                    isDone
                      ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                      : isActive
                      ? "bg-teal-50 border-teal-500 text-teal-950"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  ) : isActive ? (
                    <Loader2 className="h-5 w-5 text-teal-700 animate-spin shrink-0" />
                  ) : (
                    <span className="h-6 w-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs shrink-0">
                      {item.step}
                    </span>
                  )}
                  <span className="leading-tight">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2: Large Upload & Camera Zone */}
      <section className="no-print bg-white border-2 border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-xl font-extrabold text-slate-950">
            Step 2: Take Photos or Upload Medicine Strips
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-0.5">
            Upload 1 to 5 photos of medicine strips or a handwritten prescription.
          </p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              addFiles(e.dataTransfer.files);
            }
          }}
          className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-colors ${
            isDragging
              ? "border-teal-600 bg-teal-50"
              : "border-slate-300 bg-slate-50 hover:border-teal-600"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) addFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <div className="max-w-xl mx-auto space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center mx-auto">
              <UploadCloud className="h-7 w-7" />
            </div>
            <div className="text-lg font-extrabold text-slate-950">
              Tap one of the big buttons below to add photos
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 min-h-14 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-base font-extrabold shadow-sm"
              >
                <FileImage className="h-5 w-5" />
                Choose Photos from Device
              </button>
              <button
                type="button"
                onClick={openLiveCamera}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 min-h-14 rounded-2xl bg-white hover:bg-slate-100 border-2 border-slate-400 text-slate-950 text-base font-extrabold"
              >
                <Camera className="h-5 w-5 text-teal-700" />
                Take Photo with Camera
              </button>
            </div>
          </div>
        </div>

        {/* Selected Thumbnails */}
        {files.length > 0 && (
          <div className="space-y-4 bg-teal-50/60 border-2 border-teal-200 rounded-2xl p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-base font-extrabold text-slate-950">
                {files.length} of 5 Photos Selected
              </span>
              <button
                type="button"
                disabled={extracting}
                onClick={handleGeminiExtract}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-13 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:bg-slate-400 text-white text-base font-extrabold shadow-sm"
              >
                {extracting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Reading Your Medicines...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5 text-amber-300" />
                    Read All {files.length} Photo{files.length > 1 ? "s" : ""} Now
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {files.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="relative group rounded-xl overflow-hidden border-2 border-slate-300 bg-slate-100 aspect-square"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previews[idx]}
                    alt={file.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="absolute top-2 right-2 p-2 rounded-full bg-rose-600 text-white hover:bg-rose-700 shadow-md"
                    title="Remove photo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <div className="absolute bottom-0 inset-x-0 bg-slate-950/80 text-white text-xs font-bold px-2.5 py-1.5 truncate">
                    Photo #{idx + 1}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Built-In Demo Mode Bar */}
        <div className="border-t-2 border-slate-200 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-700" />
              Or Load an Instant Example (No Photos Needed)
            </div>
            {activePresetTitle && (
              <span className="text-xs font-extrabold text-teal-900 bg-teal-100 px-3 py-1 rounded-full">
                Showing: {activePresetTitle}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DEMO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadDemoPreset(preset)}
                className="text-left p-4 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-teal-50 hover:border-teal-600 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    {preset.badge}
                  </span>
                  <span
                    className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                      preset.severityHint === "HIGH"
                        ? "bg-rose-100 text-rose-900"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {preset.severityHint}
                  </span>
                </div>
                <div className="font-extrabold text-base text-slate-950 mt-1.5 group-hover:text-teal-900">
                  {preset.title}
                </div>
                <div className="text-sm text-slate-700 mt-1">{preset.subtitle}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Error Alert */}
      {errorMsg && (
        <div className="no-print bg-rose-50 border-2 border-rose-400 rounded-2xl p-5 flex items-start gap-3 text-rose-950">
          <AlertCircle className="h-6 w-6 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-base font-bold">{errorMsg}</div>
        </div>
      )}

      {/* Gemini Notes */}
      {pipelineNotes.length > 0 && (
        <div className="no-print bg-teal-50 border-2 border-teal-200 rounded-xl px-4 py-3.5 text-sm sm:text-base text-teal-950 flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>Note:</strong> {pipelineNotes.join(" • ")}
          </div>
          {modelUsed && (
            <span className="text-xs font-extrabold bg-white px-3 py-1 rounded-lg border border-teal-300">
              {modelUsed}
            </span>
          )}
        </div>
      )}

      {/* Step 3: Review & Edit Extracted Medicines */}
      {extractedMeds.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="no-print"
        >
          <ReviewExtractedMeds
            medicines={extractedMeds}
            onChange={(next) => {
              setExtractedMeds(next);
            }}
            onRunAudit={handleRunAudit}
            isAuditing={auditing}
            selectedProfileName={selectedProfile?.name}
          />
        </motion.div>
      )}

      {/* Step 4: Safety Audit Dashboard */}
      {auditResult && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <SafetyAuditDashboard
            audit={auditResult}
            selectedProfileId={selectedProfileId}
            selectedProfileName={selectedProfile?.name}
            onSaveToCabinet={handleSaveToCabinet}
          />
        </motion.div>
      )}

      {/* Live Camera Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border-2 border-slate-300">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-extrabold text-lg text-slate-950">
                Hold Medicine Strip in Front of Camera
              </span>
              <button
                type="button"
                onClick={stopCamera}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-700"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="bg-black aspect-video relative">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 flex items-center justify-end gap-3 bg-slate-50">
              <button
                type="button"
                onClick={stopCamera}
                className="px-5 py-3 rounded-xl border-2 border-slate-300 text-base font-bold text-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={capturePhoto}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-extrabold"
              >
                <Camera className="h-5 w-5" />
                Take Photo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
