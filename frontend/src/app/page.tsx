import Link from "next/link";
import {
  ArrowRight,
  FolderHeart,
  IndianRupee,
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
      title: "1. Read Strips & Prescriptions",
      desc: "Take or upload 2 to 5 medicine photos together. MedSafe AI reads the names, salts, and expiry dates for you.",
    },
    {
      icon: Layers,
      title: "2. Catch Hidden Double Doses",
      desc: "Warns in bright RED if two different brands contain the same chemical (like Dolo 650 + Sinarest both having Paracetamol).",
    },
    {
      icon: IndianRupee,
      title: "3. Save Money at Jan Aushadhi",
      desc: "Shows the exact same generic salt at Government Jan Aushadhi prices and calculates your monthly savings in Rupees.",
    },
    {
      icon: Volume2,
      title: "4. Listen in English, Hindi or Kannada",
      desc: "Builds a simple Morning / Afternoon / Night pill chart and reads your safety summary out loud with 1 tap.",
    },
    {
      icon: FolderHeart,
      title: "5. Family Medicine Cabinet",
      desc: "Save daily tablets for Self, Dad, and Mom. Every new scan checks if it clashes with their saved medicines.",
    },
    {
      icon: ShieldCheck,
      title: "6. Print Sheet for Your Doctor",
      desc: "Download a clean 1-page PDF summary with simple questions to ask your doctor or pharmacist.",
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* Elderly-Friendly Clear Hero */}
      <section className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-10 shadow-sm">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 border-2 border-teal-200 text-teal-900 text-sm font-extrabold">
            <Sparkles className="h-4 w-4 shrink-0" />
            Simple, Safe Medicine Checker for You &amp; Your Family
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-tight">
            Check Your Medicine Strips Safely in Seconds.
          </h1>

          <p className="text-lg sm:text-xl text-slate-700 leading-relaxed">
            No need to read tiny text on the back of strips. Snap photos of your medicines to check
            for <strong className="text-slate-950">double doses</strong>,{" "}
            <strong className="text-slate-950">medicine &amp; food clashes</strong>,{" "}
            <strong className="text-slate-950">expired strips</strong>, and{" "}
            <strong className="text-slate-950">cheaper Jan Aushadhi alternatives</strong>.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
            <Link
              href="/scan"
              className="inline-flex items-center justify-center gap-3 px-7 py-4 min-h-14 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-lg shadow-sm transition-colors"
            >
              <ScanLine className="h-6 w-6 shrink-0" />
              Start Checking Medicines
              <ArrowRight className="h-5 w-5 shrink-0" />
            </Link>

            <Link
              href="/cabinet"
              className="inline-flex items-center justify-center gap-3 px-6 py-4 min-h-14 rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-slate-950 font-extrabold text-lg transition-colors"
            >
              <FolderHeart className="h-6 w-6 text-teal-700 shrink-0" />
              Open Family Cabinet
            </Link>
          </div>
        </div>
      </section>

      {/* Instant Demo Presets */}
      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-950">
            Try an Example Right Away (No Camera Needed)
          </h2>
          <p className="text-base text-slate-700 mt-1">
            Tap any card below to see a full safety report, daily pill chart, and voice summary.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEMO_PRESETS.map((preset) => (
            <Link
              key={preset.id}
              href={`/scan?preset=${preset.id}`}
              className="bg-white border-2 border-slate-300 hover:border-teal-700 rounded-2xl p-5 shadow-xs transition-all flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    {preset.badge}
                  </span>
                  <span
                    className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                      preset.severityHint === "HIGH"
                        ? "bg-rose-100 text-rose-900 border border-rose-300"
                        : "bg-emerald-100 text-emerald-900 border border-emerald-300"
                    }`}
                  >
                    {preset.severityHint === "HIGH" ? "WARNING DEMO" : "SAFE DEMO"}
                  </span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-950 group-hover:text-teal-800">
                  {preset.title}
                </h3>
                <p className="text-base text-slate-700">{preset.subtitle}</p>
              </div>
              <div className="inline-flex items-center gap-2 text-base font-extrabold text-teal-700">
                Try This Example
                <ArrowRight className="h-5 w-5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Plain-Language Capabilities */}
      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold text-slate-950">
          How MedSafe AI Helps You
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white border-2 border-slate-200 rounded-2xl p-5 space-y-2.5 shadow-xs"
              >
                <div className="h-11 w-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-200">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="font-extrabold text-lg text-slate-950">{feat.title}</h3>
                <p className="text-base text-slate-700 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
