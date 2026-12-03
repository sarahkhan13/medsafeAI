"use client";

import { jsPDF } from "jspdf";
import { FileDown, Printer } from "lucide-react";
import type { AuditResponse } from "@/lib/types";

interface DoctorPdfExportProps {
  audit: AuditResponse;
  profileName?: string;
}

export function DoctorPdfExport({ audit, profileName }: DoctorPdfExportProps) {
  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 42;
    const maxW = pageWidth - margin * 2;
    let y = 46;

    const ensureSpace = (needed = 40) => {
      if (y + needed > pageHeight - 46) {
        doc.addPage();
        y = 46;
      }
    };

    const writeWrapped = (text: string, fontSize = 10, bold = false, indent = 0) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(fontSize);
      const lines = doc.splitTextToSize(text, maxW - indent);
      for (const line of lines) {
        ensureSpace(fontSize + 6);
        doc.text(line, margin + indent, y);
        y += fontSize + 5;
      }
    };

    // Header
    doc.setFillColor(15, 118, 110);
    doc.rect(0, 0, pageWidth, 68, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("MedSafe AI - Doctor & Pharmacist Visit Summary", margin, 34);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const metaLine = `Profile: ${profileName || "General Check"}   |   Generated: ${new Date().toLocaleString("en-IN")}   |   Overall Risk: ${audit.overall_risk}`;
    doc.text(metaLine, margin, 53);

    y = 92;
    doc.setTextColor(15, 23, 42);

    // Checked Medicines
    writeWrapped("1. MEDICATIONS REVIEWED", 12, true);
    y += 4;
    for (const m of audit.checked_medicines) {
      const salts =
        m.active_salts
          .map((s) => `${s.salt}${s.strength_mg ? ` ${s.strength_mg}${s.unit}` : ""}`)
          .join(" + ") || "Unlisted salt";
      writeWrapped(
        `- ${m.brand_name} (${m.dosage_form}) | Salts: ${salts}${m.expiry_date ? ` | Exp: ${m.expiry_date}` : ""}`,
        10,
        false,
        8
      );
    }
    if (audit.cabinet_medicines_included.length > 0) {
      y += 4;
      writeWrapped("Existing Family Cabinet Medicines Cross-Checked:", 10, true, 8);
      for (const c of audit.cabinet_medicines_included) {
        const salts = c.active_salts
          .map((s) => `${s.salt}${s.strength_mg ? ` ${s.strength_mg}${s.unit}` : ""}`)
          .join(" + ");
        writeWrapped(`- ${c.brand_name} (${salts})`, 10, false, 16);
      }
    }

    // Duplicate Salts
    y += 10;
    writeWrapped("2. DUPLICATE ACTIVE SALTS & INTERACTIONS", 12, true);
    y += 4;
    if (audit.duplicate_salts.length === 0 && audit.interactions.every((i) => i.severity === "SAFE")) {
      writeWrapped("No duplicate salts or harmful drug-drug clashes detected.", 10, false, 8);
    } else {
      for (const dup of audit.duplicate_salts) {
        doc.setTextColor(185, 28, 28);
        writeWrapped(`[HIGH - DUPLICATE SALT] ${dup.title}`, 10, true, 8);
        doc.setTextColor(15, 23, 42);
        writeWrapped(dup.explanation, 10, false, 14);
        for (const q of dup.doctor_questions) {
          writeWrapped(`Ask Doctor: ${q}`, 9, true, 18);
        }
        y += 4;
      }
      for (const inter of audit.interactions) {
        if (inter.severity === "HIGH") doc.setTextColor(185, 28, 28);
        else if (inter.severity === "MODERATE") doc.setTextColor(180, 83, 9);
        else doc.setTextColor(5, 150, 105);
        writeWrapped(
          `[${inter.severity}] ${inter.medicine_a} (${inter.salt_a}) + ${inter.medicine_b} (${inter.salt_b}): ${inter.summary}`,
          10,
          true,
          8
        );
        doc.setTextColor(15, 23, 42);
        writeWrapped(inter.explanation, 10, false, 14);
        for (const q of inter.doctor_questions) {
          writeWrapped(`Ask Doctor: ${q}`, 9, true, 18);
        }
        y += 4;
      }
    }

    // Expiry & Food Warnings
    if (audit.expiry_alerts.length > 0 || audit.food_warnings.length > 0) {
      y += 10;
      writeWrapped("3. FOOD, LIFESTYLE & EXPIRY NOTES", 12, true);
      y += 4;
      for (const exp of audit.expiry_alerts) {
        writeWrapped(`[EXPIRY - ${exp.status}] ${exp.medicine}: ${exp.message}`, 10, false, 8);
      }
      for (const fw of audit.food_warnings) {
        writeWrapped(`[${fw.severity} - ${fw.trigger}] ${fw.medicine}: ${fw.warning}`, 10, false, 8);
      }
    }

    // Jan Aushadhi Savings
    if (audit.jan_aushadhi_savings.length > 0) {
      y += 10;
      writeWrapped("4. JAN AUSHADHI GENERIC EQUIVALENTS & SAVINGS", 12, true);
      y += 4;
      writeWrapped(
        `Estimated Monthly Branded Cost: Rs. ${Math.round(audit.total_monthly_branded_cost)}  |  Jan Aushadhi Cost: Rs. ${Math.round(audit.total_monthly_jan_aushadhi_cost)}  |  Savings: Rs. ${Math.round(audit.total_monthly_savings_inr)} (${audit.total_savings_percent}%)`,
        10,
        true,
        8
      );
      for (const row of audit.jan_aushadhi_savings) {
        writeWrapped(
          `- ${row.brand_name} -> ${row.generic_salt} | Pack MRP Rs. ${row.branded_mrp} vs Jan Aushadhi Rs. ${row.jan_aushadhi_price}`,
          9,
          false,
          12
        );
      }
    }

    // Daily Schedule
    y += 10;
    writeWrapped("5. SUGGESTED DAILY PILL SCHEDULE", 12, true);
    y += 4;
    const printSlot = (label: string, items: typeof audit.daily_schedule.morning) => {
      if (!items.length) return;
      writeWrapped(`${label}:`, 10, true, 8);
      for (const item of items) {
        writeWrapped(`- ${item.brand_name} (${item.food_label})`, 9, false, 16);
      }
    };
    printSlot("Morning", audit.daily_schedule.morning);
    printSlot("Afternoon", audit.daily_schedule.afternoon);
    printSlot("Night", audit.daily_schedule.night);

    // Disclaimer Footer
    y += 14;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
    doc.setTextColor(100, 116, 139);
    writeWrapped(audit.disclaimer, 8.5, false, 0);

    doc.save(`MedSafe-AI-Report-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleDownloadPdf}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-sm transition-colors"
      >
        <FileDown className="h-4 w-4" />
        Export Doctor PDF
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-sm font-bold transition-colors"
      >
        <Printer className="h-4 w-4" />
        Print
      </button>
    </div>
  );
}
