import { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { AuraMood } from "../types/voice";
import { MOOD_THEMES } from "./VoiceOrb";

interface PWAInstallButtonProps {
  mood: AuraMood;
  variant?: "header" | "drawer";
}

export function PWAInstallButton({
  mood,
  variant = "header",
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const theme = MOOD_THEMES[mood];

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === "drawer" ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3.5 text-sm font-medium text-[#EEF0F6] hover:bg-white/8 transition-colors"
        >
          <Download className="w-[18px] h-[18px]" style={{ color: theme.primary }} />
          <span>मोबाइल में इंस्टॉल करें</span>
        </button>
      ) : isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          aria-label="Install Yogya App on Android"
          className="min-h-[38px] px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold text-[#060A14] transition-transform active:scale-[0.96] whitespace-nowrap shrink-0"
          style={{ backgroundColor: theme.primary }}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          aria-label="Install app on mobile"
          className="min-h-[38px] min-w-[38px] sm:px-3 rounded-full bg-white/8 hover:bg-white/14 flex items-center justify-center gap-1.5 text-xs font-medium text-[#DCE6F7] hover:text-white transition-colors shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5" style={{ color: theme.secondary }} />
          <span className="hidden md:inline">App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Yogya on mobile"
        >
          <div className="relative w-full max-w-sm rounded-3xl bg-[#0D1322] border border-white/12 p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Close install guide"
              className="absolute top-4 right-4 min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-[#8E9BB2] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-[#060A14]"
                style={{ backgroundColor: theme.primary }}
              >
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                {isIOS ? "iPhone में इंस्टॉल करें" : "Android में ऐप इंस्टॉल करें"}
              </h3>
            </div>

            {isIOS ? (
              <p className="mt-4 text-sm text-[#C7D3E8] leading-relaxed">
                1. Safari में नीचे <strong>Share</strong> बटन दबाएँ।
                <br />
                2. नीचे स्क्रॉल करके <strong>Add to Home Screen</strong> चुनें।
                <br />
                3. ऊपर <strong>Add</strong> दबाएँ — Yogya ऐप की तरह खुल जाएगी।
              </p>
            ) : (
              <p className="mt-4 text-sm text-[#C7D3E8] leading-relaxed">
                1. Chrome में ऊपर दाएँ <strong>⋮ (तीन डॉट)</strong> दबाएँ।
                <br />
                2. <strong>Install app</strong> या <strong>Add to Home screen</strong> चुनें।
                <br />
                3. <strong>Install</strong> दबाएँ — अब यह आपके Android फ़ोन में असली ऐप की तरह चलेगी।
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl text-sm font-semibold text-[#060A14] transition-transform active:scale-[0.98]"
              style={{ backgroundColor: theme.primary }}
            >
              ठीक है
            </button>
          </div>
        </div>
      )}
    </>
  );
}
