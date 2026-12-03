import { Info } from "lucide-react";

export function DisclaimerBanner() {
  return (
    <div className="no-print bg-amber-50 border-b-2 border-amber-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-start sm:items-center gap-3 text-sm sm:text-base text-amber-950">
        <Info className="h-5 w-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
        <p className="leading-snug font-semibold">
          <strong>Safety Reminder:</strong> MedSafe AI helps you spot medicine warnings, but it is
          not a doctor. Never stop taking a prescribed medicine without asking your doctor first.
        </p>
      </div>
    </div>
  );
}
