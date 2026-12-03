"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  FolderHeart,
  Home,
  ScanLine,
  ShieldCheck,
  Type,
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
    { href: "/", label: "Home", icon: Home },
    { href: "/scan", label: "Scan Strips", icon: ScanLine },
    { href: "/cabinet", label: "Family Cabinet", icon: FolderHeart },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b-2 border-slate-200 bg-white/95 backdrop-blur">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-18 py-2 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="h-11 w-11 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm group-hover:bg-teal-800 transition-colors">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="leading-tight">
            <span className="font-extrabold text-xl tracking-tight text-slate-950 block">
              MedSafe <span className="text-teal-700">AI</span>
            </span>
            <span className="text-xs font-bold text-slate-600 hidden sm:block">
              Easy Medicine Safety Helper
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-11 rounded-xl text-sm sm:text-base font-bold transition-colors ${
                  active
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-800 bg-slate-100/80 hover:bg-slate-200 hover:text-slate-950"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={toggleElderlyMode}
          aria-pressed={elderlyMode}
          title="Switch between Normal and Extra-Large Easy-Read text"
          className={`flex items-center gap-2 px-4 py-2.5 min-h-11 rounded-xl border-2 text-sm font-extrabold transition-colors shrink-0 ${
            elderlyMode
              ? "bg-slate-950 text-amber-300 border-slate-950 shadow-sm"
              : "bg-amber-50 text-slate-950 border-amber-400 hover:bg-amber-100"
          }`}
        >
          <Type className="h-5 w-5" />
          <span>{elderlyMode ? "Text: Extra Large (ON)" : "A+ Larger Text"}</span>
        </button>
      </div>
    </header>
  );
}
