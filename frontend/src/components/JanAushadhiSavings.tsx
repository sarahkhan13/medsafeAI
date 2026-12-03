import { IndianRupee, PiggyBank, Sparkles } from "lucide-react";
import type { JanAushadhiComparison } from "@/lib/types";

interface JanAushadhiSavingsProps {
  items: JanAushadhiComparison[];
  totalMonthlyBranded: number;
  totalMonthlyJanAushadhi: number;
  totalSavingsInr: number;
  totalSavingsPercent: number;
}

export function JanAushadhiSavings({
  items,
  totalMonthlyBranded,
  totalMonthlyJanAushadhi,
  totalSavingsInr,
  totalSavingsPercent,
}: JanAushadhiSavingsProps) {
  if (!items.length) return null;

  return (
    <section className="print-break-avoid bg-white border-2 border-emerald-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
            <PiggyBank className="h-3.5 w-3.5" />
            PMBJP Jan Aushadhi Generic Money Saver
          </span>
          <h3 className="text-xl font-extrabold text-slate-950 mt-2">
            Save ₹{Math.round(totalSavingsInr).toLocaleString("en-IN")} / month ({totalSavingsPercent}% less)
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Identical active chemical salts at Government Jan Aushadhi Kendra rates vs branded MRP.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-4 shrink-0">
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase">Branded / Mo</div>
            <div className="text-lg font-bold text-slate-600 line-through">
              ₹{Math.round(totalMonthlyBranded).toLocaleString("en-IN")}
            </div>
          </div>
          <div className="text-slate-400 font-bold">→</div>
          <div>
            <div className="text-xs font-bold text-emerald-800 uppercase">Jan Aushadhi / Mo</div>
            <div className="text-2xl font-extrabold text-emerald-700">
              ₹{Math.round(totalMonthlyJanAushadhi).toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pr-4">Branded Medicine</th>
              <th className="py-2.5 pr-4">Exact Generic Chemical Salt</th>
              <th className="py-2.5 pr-4">Branded MRP (Pack)</th>
              <th className="py-2.5 pr-4">Jan Aushadhi Price</th>
              <th className="py-2.5 text-right">Monthly Savings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((row, idx) => (
              <tr key={idx} className="hover:bg-slate-50/70">
                <td className="py-3 pr-4 font-bold text-slate-900">
                  {row.brand_name}
                  {row.is_estimated && (
                    <span className="ml-2 text-[11px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                      Est.
                    </span>
                  )}
                </td>
                <td className="py-3 pr-4 text-slate-700 font-medium">{row.generic_salt}</td>
                <td className="py-3 pr-4 text-slate-600">
                  ₹{row.branded_mrp.toFixed(0)} <span className="text-xs text-slate-400">({row.strip_size}u)</span>
                </td>
                <td className="py-3 pr-4 font-bold text-emerald-700">
                  ₹{row.jan_aushadhi_price.toFixed(0)}
                </td>
                <td className="py-3 text-right">
                  <span className="inline-flex items-center gap-1 font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-lg">
                    <IndianRupee className="h-3.5 w-3.5" />
                    {Math.round(row.monthly_savings_inr)} ({row.savings_percent}%)
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500 flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        Ask your pharmacist or Jan Aushadhi Kendra for the exact chemical salt &amp; mg strength listed above.
      </p>
    </section>
  );
}
