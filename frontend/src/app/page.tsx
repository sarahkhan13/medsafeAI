import Link from "next/link";
import {
  ArrowRight,
  FolderHeart,
  IndianRupee,
  Languages,
  Layers,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { DEMO_PRESETS } from "@/data/demoPresets";

export default function HomePage() {
  const features = [
    {
      icon: ScanLine,
      title: "1-Batch Multi-Strip Gemini Vision",
      desc: "Scan 2–5 medicine strips or handwritten prescriptions in a single batched Gemini Multimodal call—extracting brand, salts, mg, and expiry.",
    },
    {
      icon: Layers,
      title: "Zero-Hallucination Duplicate Detector",
      desc: "Deterministic Python + SQLite rule engine flags accidental overdose risks (e.g., Dolo 650 + Sinarest both containing Paracetamol).",
    },
    {
      icon: IndianRupee,
      title: "Jan Aushadhi Generic Money Saver",
      desc: "Instant MRP vs PMBJP Jan Aushadhi generic price comparison showing exact chemical salt and monthly savings in ₹ and %.",
    },
    {
      icon: Volume2,
      title: "Elderly Schedule & Voice Guide",
      desc: "Morning / Afternoon / Night pill chart with Before/After Food labels and 1-click Read Aloud in English, Hindi & Kannada.",
    },
    {
      icon: FolderHeart,
      title: "Family Medicine Cabinet",
      desc: "Save ongoing medicines for Self, Dad, and Mom. Every new scan automatically cross-checks against their existing cabinet.",
    },
    {
      icon: ShieldCheck,
      title: "Doctor Visit PDF Summary",
      desc: "Export a clean, printable medication & interaction report with tailored 'Questions to Ask Your Doctor'.",
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      {/* Clinical Hero */}
      <section className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-10 shadow-sm relative overflow-hidden">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-extrabold uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            IGNITRON 2K26 HealthTech • Gemini Vision + Deterministic Safety Engine
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-tight">
            Check Medicine Strips &amp; Prescriptions for Hidden Clashes in Seconds.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Built for Indian households and elderly caregivers. Snap multiple strips at once to
            catch <strong className="text-slate-900">duplicate chemical salts</strong>,{" "}
            <strong className="text-slate-900">drug-drug &amp; food clashes</strong>,{" "}
            <strong className="text-slate-900">expired packs</strong>, and{" "}
            <strong className="text-slate-900">Jan Aushadhi generic savings</strong>—with
            Hindi &amp; Kannada voice playback.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <Link
              href="/scan"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-base shadow-sm transition-colors"
            >
              <ScanLine className="h-5 w-5" />
              Open Strip &amp; Rx Scanner
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/cabinet"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-base transition-colors"
            >
              <FolderHeart className="h-5 w-5 text-teal-700" />
              Family Medicine Cabinet
            </Link>
          </div>
        </div>
      </section>

      {/* Instant Hackathon Demo Presets */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 flex items-center gap-2">
              <Languages className="h-5 w-5 text-teal-700" />
              Try Instant Safety Scenarios (No Camera Needed)
            </h2>
            <p className="text-sm text-slate-600">
              Click any preset to launch the full deterministic Safety Audit, Jan Aushadhi savings,
              and Multilingual Voice Guide.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEMO_PRESETS.map((preset) => (
            <Link
              key={preset.id}
              href={`/scan?preset=${preset.id}`}
              className="bg-white border-2 border-slate-200 hover:border-teal-600 rounded-2xl p-5 shadow-xs transition-all flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {preset.badge}
                  </span>
                  <span
                    className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                      preset.severityHint === "HIGH"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {preset.severityHint}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-950 group-hover:text-teal-800">
                  {preset.title}
                </h3>
                <p className="text-sm text-slate-600">{preset.subtitle}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-teal-700">
                Run Audit Demo
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Core Capabilities Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {features.map((feat) => {
          const Icon = feat.icon;
          return (
            <div
              key={feat.title}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5 shadow-xs"
            >
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-extrabold text-base text-slate-950">{feat.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
