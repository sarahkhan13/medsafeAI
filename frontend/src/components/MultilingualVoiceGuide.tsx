"use client";

import { useEffect, useState } from "react";
import { Languages, Loader2, Square, Volume2 } from "lucide-react";
import { translateSummary } from "@/lib/api";
import type { RiskLevel } from "@/lib/types";

interface MultilingualVoiceGuideProps {
  plainEnglishSummary: string;
  overallRisk: RiskLevel;
  keyHighlights: string[];
}

const LANGUAGES: { id: "en" | "hi" | "kn"; label: string; native: string }[] = [
  { id: "en", label: "English", native: "English" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
  { id: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
];

export function MultilingualVoiceGuide({
  plainEnglishSummary,
  overallRisk,
  keyHighlights,
}: MultilingualVoiceGuideProps) {
  const [language, setLanguage] = useState<"en" | "hi" | "kn">("en");
  const [displayedText, setDisplayedText] = useState(plainEnglishSummary);
  const [speechLocale, setSpeechLocale] = useState("en-IN");
  const [usedGemini, setUsedGemini] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setDisplayedText(plainEnglishSummary);
    setLanguage("en");
    setSpeechLocale("en-IN");
    setUsedGemini(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [plainEnglishSummary]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleLanguageChange = async (lang: "en" | "hi" | "kn") => {
    setLanguage(lang);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
    if (lang === "en") {
      setDisplayedText(plainEnglishSummary);
      setSpeechLocale("en-IN");
      setUsedGemini(false);
      return;
    }

    setLoading(true);
    try {
      const res = await translateSummary({
        summaryText: plainEnglishSummary,
        targetLanguage: lang,
        overallRisk,
        keyHighlights,
      });
      setDisplayedText(res.translated_text);
      setSpeechLocale(res.speech_locale);
      setUsedGemini(res.used_gemini);
    } catch {
      setDisplayedText(plainEnglishSummary);
    } finally {
      setLoading(false);
    }
  };

  const handleSpeak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert("Text-to-Speech is not supported in this browser.");
      return;
    }

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(displayedText);
    utterance.lang = speechLocale;
    utterance.rate = 0.92; // slightly slower for elderly clarity
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(speechLocale.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(language));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section className="no-print bg-gradient-to-br from-teal-900 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-md space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-extrabold flex items-center gap-2">
            <Languages className="h-5 w-5 text-teal-300" />
            Plain-Language &amp; Multilingual Voice Guide
          </h3>
          <p className="text-sm text-teal-100/90 mt-0.5">
            Switch between English, Hindi &amp; Kannada and hear your safety summary read aloud clearly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => handleLanguageChange(lang.id)}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                language === lang.id
                  ? "bg-teal-400 text-slate-950 shadow-sm"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {lang.native}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white/10 border border-white/15 rounded-xl p-4 text-base leading-relaxed">
        {loading ? (
          <div className="flex items-center gap-2 text-teal-200">
            <Loader2 className="h-4 w-4 animate-spin" />
            Translating into plain, elderly-friendly language...
          </div>
        ) : (
          <p>{displayedText}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={handleSpeak}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm transition-colors ${
            speaking
              ? "bg-rose-500 hover:bg-rose-600 text-white"
              : "bg-amber-400 hover:bg-amber-300 text-slate-950"
          }`}
        >
          {speaking ? (
            <>
              <Square className="h-4 w-4 fill-current" />
              Stop Voice Summary
            </>
          ) : (
            <>
              <Volume2 className="h-5 w-5" />
              1-Click Speak Summary ({LANGUAGES.find((l) => l.id === language)?.native})
            </>
          )}
        </button>

        <span className="text-xs text-teal-200/80">
          {usedGemini
            ? "Translated via Gemini Plain-Language Engine"
            : "Browser Web Speech API • Elderly Clear Pace"}
        </span>
      </div>
    </section>
  );
}
