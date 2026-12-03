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
      <body className="min-h-screen flex flex-col text-slate-900">
        <Navbar />
        <DisclaimerBanner />
        <main className="flex-1">{children}</main>
        <footer className="no-print border-t border-slate-200/80 bg-white/80 py-4 mt-10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center text-xs text-slate-500">
            MedSafe AI • Smart Medicine Safety Checker
          </div>
        </footer>
      </body>
    </html>
  );
}
