import { FormEvent, useState } from "react";
import { signInWithPopup } from "firebase/auth";
import { ChevronDown, ChevronUp, Lock, Mail, ShieldCheck, User, X } from "lucide-react";
import { auth, googleProvider, syncGoogleProfileToFirestore } from "../firebase";
import { PublicUser } from "../types/account";
import { AuraMood } from "../types/voice";
import { MOOD_THEMES } from "./VoiceOrb";
import { BrandLogo } from "./BrandLogo";
import { apiUrl } from "../config/api";

interface AuthModalProps {
  isOpen: boolean;
  mood: AuraMood;
  initialMode?: "login" | "register";
  subtitle?: string;
  onClose: () => void;
  onAuthenticated: (user: PublicUser, token: string) => void;
}

function GoogleLogo() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function getFriendlyGoogleAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return "Google लॉगिन पॉपअप बंद हो गया। कृपया दोबारा 'Continue with Google' दबाएँ।";
  }
  if (code === "auth/popup-blocked") {
    return "ब्राउज़र ने पॉपअप ब्लॉक कर दिया है। कृपया पॉपअप allow करें और फिर से कोशिश करें।";
  }
  if (code === "auth/network-request-failed") {
    return "इंटरनेट कनेक्शन जाँचें और दोबारा प्रयास करें।";
  }
  return err instanceof Error ? err.message : "Google लॉगिन पूरा नहीं हो सका।";
}

export function AuthModal({
  isOpen,
  mood,
  initialMode = "login",
  subtitle,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const theme = MOOD_THEMES[mood];

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const idToken = await credential.user.getIdToken();

      const res = await fetch(apiUrl("/api/auth/google"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const payload = (await res.json()) as {
        user?: PublicUser;
        token?: string;
        error?: string;
      };

      if (!res.ok || !payload.user || !payload.token) {
        throw new Error(
          payload.error || "Google लॉगिन सर्वर पर सत्यापित नहीं हो सका।"
        );
      }

      // Best-effort sync of verified Google profile to Firestore
      void syncGoogleProfileToFirestore(credential.user);

      onAuthenticated(payload.user, payload.token);
      onClose();
    } catch (err) {
      setError(getFriendlyGoogleAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = apiUrl(
        mode === "register" ? "/api/auth/register" : "/api/auth/login"
      );
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(mode === "register" ? { name } : {}),
        }),
      });

      const payload = (await res.json()) as {
        user?: PublicUser;
        token?: string;
        error?: string;
      };

      if (!res.ok || !payload.user || !payload.token) {
        throw new Error(payload.error || "Authentication failed.");
      }

      onAuthenticated(payload.user, payload.token);
      setPassword("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not complete request."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Yogya"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-[#0E111A] border border-white/12 p-6 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in"
          className="absolute top-4 right-4 min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#8E94A8] hover:text-white hover:bg-white/8 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center pt-2">
          <BrandLogo size="lg" />
          <h2 className="font-display text-2xl font-semibold text-white mt-4">
            Yogya में लॉगिन करें
          </h2>
          <p className="text-xs sm:text-sm text-[#8E94A8] mt-1.5 max-w-xs">
            {subtitle ||
              "ChatGPT की तरह पहले Google पर अपनी ईमेल कन्फ़र्म करें और सुरक्षित लॉगिन करें।"}
          </p>
        </div>

        {/* Primary ChatGPT-style Google Sign-In Button */}
        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full min-h-[50px] px-4 rounded-full bg-white hover:bg-[#F1F5F9] text-[#0F172A] text-sm font-semibold flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {googleLoading ? (
              <div className="w-5 h-5 rounded-full border-2 border-[#0F172A] border-t-transparent animate-spin" />
            ) : (
              <GoogleLogo />
            )}
            <span>
              {googleLoading
                ? "Google पर कन्फ़र्म हो रहा है..."
                : "Continue with Google"}
            </span>
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#7D849B]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Google से वेरिफ़ाइड ईमेल कन्फ़र्मेशन</span>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-[#1C1216] border border-[#FF4D5A]/30 px-3.5 py-2.5 text-xs text-[#FFD2D6]">
            {error}
          </div>
        )}

        {/* Divider & Collapsible Legacy Email/Password Option */}
        <div className="mt-5 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              setShowEmailForm((prev) => !prev);
              setError(null);
            }}
            className="w-full min-h-[38px] rounded-xl text-xs font-medium text-[#9DA5BC] hover:text-white hover:bg-white/6 flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>या ईमेल और पासवर्ड से जारी रखें</span>
            {showEmailForm ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showEmailForm && (
            <>
              <div className="mt-3 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#080A10] border border-white/8">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                    mode === "login"
                      ? "bg-white/12 text-white"
                      : "text-[#8E94A8] hover:text-white"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                    mode === "register"
                      ? "bg-white/12 text-white"
                      : "text-[#8E94A8] hover:text-white"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-3.5 space-y-3">
                {mode === "register" && (
                  <div>
                    <label className="block text-xs font-medium text-[#B8BECE] mb-1">
                      Name
                    </label>
                    <div className="flex items-center gap-2.5 rounded-xl bg-[#141824] border border-white/10 px-3.5 focus-within:border-white/25">
                      <User className="w-4 h-4 text-[#7D849B] shrink-0" />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="आपका नाम"
                        maxLength={60}
                        className="w-full py-2.5 bg-transparent text-sm text-white placeholder:text-[#666C80] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#B8BECE] mb-1">
                    Email Address
                  </label>
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#141824] border border-white/10 px-3.5 focus-within:border-white/25">
                    <Mail className="w-4 h-4 text-[#7D849B] shrink-0" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      autoComplete="email"
                      className="w-full py-2.5 bg-transparent text-sm text-white placeholder:text-[#666C80] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B8BECE] mb-1">
                    Password
                  </label>
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#141824] border border-white/10 px-3.5 focus-within:border-white/25">
                    <Lock className="w-4 h-4 text-[#7D849B] shrink-0" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="कम से कम 6 अक्षर"
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      className="w-full py-2.5 bg-transparent text-sm text-white placeholder:text-[#666C80] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="w-full min-h-[46px] rounded-xl text-sm font-semibold text-[#06070B] transition-transform active:scale-[0.98] disabled:opacity-50"
                  style={{ backgroundColor: theme.primary }}
                >
                  {loading
                    ? "प्रतीक्षा करें..."
                    : mode === "login"
                      ? "लॉगिन करें"
                      : "अकाउंट बनाएँ"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
