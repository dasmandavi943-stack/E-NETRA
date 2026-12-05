import { useEffect, useState } from "react";
import { Eye } from "lucide-react";

export default function SplashIntro({ onDone }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 2450);
    const doneTimer = setTimeout(() => onDone?.(), 3000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  const handleSkip = () => {
    setFading(true);
    setTimeout(() => onDone?.(), 300);
  };

  return (
    <div
      onClick={handleSkip}
      role="status"
      aria-label="E-NETRA"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#0b1829] text-white cursor-pointer select-none transition-all duration-500 ease-out ${
        fading ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(20, 184, 166, 0.2), transparent 55%)",
        }}
      />

      {/* 3D Sliding Bar containing only E-NETRA and its logo */}
      <div
        className={`relative transition-all duration-500 ease-out ${
          fading ? "translate-x-12 opacity-0" : "translate-x-0 opacity-100"
        }`}
      >
        <div
          className="relative overflow-hidden flex items-center gap-4 px-8 py-5 rounded-2xl border border-teal-400/40 bg-gradient-to-br from-[#163659] via-[#0f2942] to-[#081728] animate-enetra-pop"
          style={{
            boxShadow:
              "0 24px 50px -12px rgba(0, 0, 0, 0.75), 0 0 32px rgba(20, 184, 166, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.18), inset 0 -4px 0 rgba(0, 0, 0, 0.35)",
          }}
        >
          {/* 3D sliding light sheen */}
          <div
            className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-enetra-sheen"
          />

          <div
            className="relative w-14 h-14 rounded-xl bg-teal-500/20 border border-teal-300/50 flex items-center justify-center text-teal-300"
            style={{
              boxShadow:
                "0 8px 18px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
            }}
          >
            <Eye className="w-8 h-8" />
          </div>

          <span className="relative text-3xl sm:text-4xl font-extrabold tracking-[0.22em] text-white drop-shadow-md">
            E-NETRA
          </span>
        </div>
      </div>
    </div>
  );
}
