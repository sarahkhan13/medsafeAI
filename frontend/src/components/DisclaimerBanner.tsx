import { Info } from "lucide-react";

export function DisclaimerBanner() {
  return (
    <div className="no-print bg-amber-50 border-b border-amber-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-amber-950">
        <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
        <p className="leading-snug font-medium">
          <strong>Medical Disclaimer:</strong> MedSafe AI is an educational safety &amp; awareness
          assistant, not a diagnostic tool. Never stop prescribed medication without consulting your
          doctor or pharmacist.
        </p>
      </div>
    </div>
  );
}
