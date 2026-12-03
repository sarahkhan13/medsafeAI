import Link from "next/link";
import {
  ArrowRight,
  FolderHeart,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { DEMO_PRESETS } from "@/data/demoPresets";

export default function HomePage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Clear Hero */}
      <section className="bg-white/90 backdrop-blur-xs border-2 border-slate-200 rounded-3xl p-6 sm:p-10 shadow-sm">
        <div className="max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-900 text-sm font-bold">
            <Sparkles className="h-4 w-4 shrink-0" />
            Smart Medicine Safety Checker
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-tight">
            Check Your Medicine Strips in Seconds.
          </h1>

          <p className="text-lg text-slate-600 leading-relaxed">
            Snap photos to spot double doses, medicine clashes, expired strips, and cheaper Jan Aushadhi alternatives.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <Link
              href="/scan"
              className="inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-14 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-lg shadow-sm"
            >
              <ScanLine className="h-5 w-5 shrink-0" />
              Start Checking
              <ArrowRight className="h-5 w-5 shrink-0" />
            </Link>

            <Link
              href="/cabinet"
              className="inline-flex items-center justify-center gap-2.5 px-6 py-4 min-h-14 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-lg"
            >
              <FolderHeart className="h-5 w-5 text-teal-700 shrink-0" />
              Family Cabinet
            </Link>
          </div>
        </div>
      </section>

      {/* Instant Demo Presets */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-slate-950">
          Quick Examples
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEMO_PRESETS.map((preset) => (
            <Link
              key={preset.id}
              href={`/scan?preset=${preset.id}`}
              className="bg-white/90 border border-slate-200 hover:border-teal-600 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {preset.badge}
                  </span>
                  <span
                    className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                      preset.severityHint === "HIGH"
                        ? "bg-rose-100 text-rose-900"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {preset.severityHint === "HIGH" ? "WARNING" : "SAFE"}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-950 group-hover:text-teal-800">
                  {preset.title}
                </h3>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-700">
                Try Example
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
