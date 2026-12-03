import { Suspense } from "react";
import { ScannerWorkbench } from "@/components/ScannerWorkbench";

export default function ScanPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 text-center text-slate-600 font-semibold">
          Loading MedSafe AI Scanner...
        </div>
      }
    >
      <ScannerWorkbench />
    </Suspense>
  );
}
