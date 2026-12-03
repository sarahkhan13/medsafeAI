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
  { step: 1, label: "Uploading Images" },
  { step: 2, label: "Reading Strips with Gemini Vision" },
  { step: 3, label: "Cross-Checking Salts" },
  { step: 4, label: "Running Safety Engine" },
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

  // Live camera capture modal state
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

  // Auto-load demo preset if ?preset= is passed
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
      setErrorMsg("Please select image files (JPG, PNG, or WebP).");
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
        "Could not access live camera in browser. Please allow camera permission or upload photos directly."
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
          "Gemini Vision could not detect clear medicines in those images. Try clearer lighting or add medicines manually below."
        );
      }
    } catch (err) {
      setPipelineStep(0);
      setErrorMsg(err instanceof Error ? err.message : "Failed to extract medicines.");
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
      setErrorMsg(err instanceof Error ? err.message : "Safety audit failed.");
    } finally {
      setAuditing(false);
    }
  };

  const loadDemoPreset = async (preset: DemoPreset) => {
    setErrorMsg(null);
    setFiles([]);
    setActivePresetTitle(preset.title);
    setModelUsed("Demo Preset (Deterministic Audit Ready)");
    setPipelineNotes([
      `Loaded "${preset.title}". You can edit any salt/dosage below or run the Safety Audit immediately.`,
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
      setErrorMsg(err instanceof Error ? err.message : "Demo audit failed.");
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
      {/* Header + Family Profile Context */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
            Multi-Strip &amp; Prescription Safety Scanner
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Upload 1 to 5 medicine strips or a handwritten prescription in one shot. Gemini Vision
            extracts the salts; our deterministic Python rules audit every clash.
          </p>
        </div>

        <div className="bg-white border-2 border-slate-200 rounded-2xl p-3 flex items-center gap-3 shrink-0">
          <FolderHeart className="h-5 w-5 text-teal-700 shrink-0" />
          <div>
            <label
              htmlFor="profile-select"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Cross-Check Family Cabinet
            </label>
            <select
              id="profile-select"
              value={selectedProfileId ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedProfileId(val ? Number(val) : null);
              }}
              className="text-sm font-extrabold text-slate-900 bg-transparent focus:outline-none pr-4"
            >
              <option value="">Standalone Check (No Cabinet)</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.medicines.length} saved)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Live Pipeline Progress Bar */}
      {(pipelineStep > 0 || extracting || auditing) && (
        <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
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
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                    isDone
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : isActive
                      ? "bg-teal-50 border-teal-400 text-teal-900"
                      : "bg-slate-50 border-slate-200 text-slate-400"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : isActive ? (
                    <Loader2 className="h-4 w-4 text-teal-700 animate-spin shrink-0" />
                  ) : (
                    <span className="h-5 w-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-xs shrink-0">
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

      {/* Upload & Camera Zone */}
      <section className="no-print bg-white border-2 border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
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
              : "border-slate-300 bg-slate-50/70 hover:border-teal-500"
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

          <div className="max-w-lg mx-auto space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center mx-auto">
              <UploadCloud className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Drop 2–5 Medicine Strips or a Handwritten Prescription
            </h2>
            <p className="text-sm text-slate-600">
              All images are batched into <strong>one single Gemini Vision call</strong> to save
              latency and protect API rate limits.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold shadow-xs"
              >
                <FileImage className="h-4 w-4" />
                Choose Strip Photos
              </button>
              <button
                type="button"
                onClick={openLiveCamera}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-sm font-bold"
              >
                <Camera className="h-4 w-4 text-teal-700" />
                Use Live Camera
              </button>
            </div>
          </div>
        </div>

        {/* Selected Thumbnails */}
        {files.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-800">
                {files.length} / 5 Images Ready for Batched Gemini Vision Scan
              </span>
              <button
                type="button"
                disabled={extracting}
                onClick={handleGeminiExtract}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-bold shadow-sm"
              >
                {extracting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reading Strips with Gemini...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-amber-300" />
                    Scan {files.length} Image{files.length > 1 ? "s" : ""} in 1 Batch
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {files.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square"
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
                    className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-slate-900/80 text-white hover:bg-rose-600"
                    title="Remove image"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="absolute bottom-0 inset-x-0 bg-slate-900/70 text-white text-[11px] px-2 py-1 truncate">
                    #{idx + 1} {file.name}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Built-In Demo Mode Bar */}
        <div className="border-t border-slate-200 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-teal-700" />
              Load Demo Strips (No Camera / Instant Judge Mode)
            </div>
            {activePresetTitle && (
              <span className="text-xs font-bold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full">
                Active Demo: {activePresetTitle}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DEMO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadDemoPreset(preset)}
                className="text-left p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    {preset.badge}
                  </span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      preset.severityHint === "HIGH"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {preset.severityHint}
                  </span>
                </div>
                <div className="font-extrabold text-sm text-slate-900 mt-1 group-hover:text-teal-900">
                  {preset.title}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">{preset.subtitle}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Error Alert */}
      {errorMsg && (
        <div className="no-print bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 flex items-start gap-3 text-rose-950">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm font-medium">{errorMsg}</div>
        </div>
      )}

      {/* Gemini Notes */}
      {pipelineNotes.length > 0 && (
        <div className="no-print bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 text-xs sm:text-sm text-teal-950 flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>Pipeline Notes:</strong> {pipelineNotes.join(" • ")}
          </div>
          {modelUsed && (
            <span className="text-xs font-bold bg-white px-2.5 py-1 rounded-lg border border-teal-200">
              Engine: {modelUsed}
            </span>
          )}
        </div>
      )}

      {/* Step 2: Review & Edit Extracted Medicines */}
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

      {/* Safety Audit Dashboard */}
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
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-extrabold text-slate-900">Capture Medicine Strip</span>
              <button
                type="button"
                onClick={stopCamera}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
              >
                <X className="h-5 w-5" />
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
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={capturePhoto}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold"
              >
                <Camera className="h-4 w-4" />
                Capture Photo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
