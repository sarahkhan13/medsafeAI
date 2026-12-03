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
  { id: "hi", label: "Hindi", native: "हिन्दी (Hindi)" },
  { id: "kn", label: "Kannada", native: "ಕನ್ನಡ (Kannada)" },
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
      alert("Voice playback is not supported in this browser.");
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
    utterance.rate = 0.88; // calm, clear pace for elderly listeners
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
    <section className="no-print bg-gradient-to-br from-teal-900 to-slate-900 text-white rounded-2xl p-6 shadow-md space-y-5 border-2 border-teal-700">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-2xl font-extrabold flex items-center gap-2.5">
            <Languages className="h-6 w-6 text-teal-300" />
            Listen to Your Summary (Voice Guide)
          </h3>
          <p className="text-base text-teal-100 mt-1">
            Tap your preferred language, then tap the big yellow button to listen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => handleLanguageChange(lang.id)}
              className={`px-4 py-3 min-h-12 rounded-xl text-base font-extrabold transition-colors ${
                language === lang.id
                  ? "bg-teal-400 text-slate-950 shadow-sm"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              {lang.native}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white/10 border border-white/20 rounded-xl p-5 text-lg leading-relaxed font-medium">
        {loading ? (
          <div className="flex items-center gap-2.5 text-teal-200">
            <Loader2 className="h-5 w-5 animate-spin" />
            Preparing simple summary in your language...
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
          className={`inline-flex items-center justify-center gap-3 px-6 py-4 min-h-14 rounded-2xl font-extrabold text-lg transition-colors shadow-sm ${
            speaking
              ? "bg-rose-500 hover:bg-rose-600 text-white"
              : "bg-amber-400 hover:bg-amber-300 text-slate-950"
          }`}
        >
          {speaking ? (
            <>
              <Square className="h-5 w-5 fill-current" />
              Stop Voice
            </>
          ) : (
            <>
              <Volume2 className="h-6 w-6" />
              Speak Summary ({LANGUAGES.find((l) => l.id === language)?.native})
            </>
          )}
        </button>

        <span className="text-sm text-teal-200/90 font-semibold">
          {usedGemini ? "Translated with Gemini AI" : "Clear Slow Pace for Easy Listening"}
        </span>
      </div>
    </section>
  );
}
