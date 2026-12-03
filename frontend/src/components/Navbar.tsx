"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Eye,
  FolderHeart,
  Home,
  ScanLine,
  ShieldCheck,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const [elderlyMode, setElderlyMode] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("medsafe_elderly_mode") === "true";
    setElderlyMode(saved);
    document.documentElement.classList.toggle("elderly-mode", saved);
  }, []);

  const toggleElderlyMode = () => {
    const next = !elderlyMode;
    setElderlyMode(next);
    window.localStorage.setItem("medsafe_elderly_mode", String(next));
    document.documentElement.classList.toggle("elderly-mode", next);
  };

  const navItems = [
    { href: "/", label: "Overview", icon: Home },
    { href: "/scan", label: "Scan Strips", icon: ScanLine },
    { href: "/cabinet", label: "Family Cabinet", icon: FolderHeart },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="h-10 w-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm group-hover:bg-teal-800 transition-colors">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="leading-tight">
            <span className="font-extrabold text-lg tracking-tight text-slate-900 block">
              MedSafe <span className="text-teal-700">AI</span>
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 hidden sm:block">
              Strip &amp; Rx Safety Guard
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden xs:inline sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={toggleElderlyMode}
          aria-pressed={elderlyMode}
          title="Toggle Large Text & High-Contrast Elderly Mode"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors shrink-0 ${
            elderlyMode
              ? "bg-slate-900 text-amber-300 border-slate-900"
              : "bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100"
          }`}
        >
          <Eye className="h-4 w-4" />
          <span className="hidden md:inline">
            {elderlyMode ? "Easy-Read: ON" : "A+ Easy-Read"}
          </span>
          <span className="md:hidden">A+</span>
        </button>
      </div>
    </header>
  );
}
