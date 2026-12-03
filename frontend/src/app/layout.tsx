import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "MedSafe AI — Smart Medicine Strip & Prescription Safety Checker",
  description:
    "Gemini Multimodal Vision + Deterministic Drug Safety Checker, Jan Aushadhi Savings, Elderly Daily Pill Schedule & Family Medicine Cabinet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <DisclaimerBanner />
        <main className="flex-1">{children}</main>
        <footer className="no-print border-t border-slate-200 bg-white py-6 mt-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-600">
            <p className="font-medium text-slate-800">
              MedSafe AI • IGNITRON 2K26 Code Rush Hackathon (HealthTech)
            </p>
            <p className="text-xs text-slate-500 text-center sm:text-right">
              Gemini Multimodal Vision + Deterministic Python Safety Engine • Zero AI Medical Hallucination
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
