"use client";

import { useState, useEffect } from "react";
import { useStytchUser, useStytch } from "@stytch/nextjs";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Newspaper,
  User,
  Check,
  ChevronRight,
  ChevronLeft,
  Tv,
  LogIn,
} from "lucide-react";

// Common cities for quick selection
const POPULAR_CITIES = [
  { name: "New York", lat: 40.7128, lon: -74.006 },
  { name: "London", lat: 51.5074, lon: -0.1278 },
  { name: "Singapore", lat: 1.3521, lon: 103.8198 },
  { name: "Sydney", lat: -33.8688, lon: 151.2093 },
  { name: "Tokyo", lat: 35.6762, lon: 139.6503 },
  { name: "Dubai", lat: 25.2048, lon: 55.2708 },
  { name: "Paris", lat: 48.8566, lon: 2.3522 },
  { name: "Cape Town", lat: -33.9249, lon: 18.4241 },
  { name: "Mumbai", lat: 19.076, lon: 72.8777 },
  { name: "Los Angeles", lat: 34.0522, lon: -118.2437 },
];

const NEWS_CATEGORIES = [
  { id: "technology", label: "Technology", icon: "💻" },
  { id: "business", label: "Business", icon: "📈" },
  { id: "science", label: "Science", icon: "🔬" },
  { id: "health", label: "Health", icon: "🏥" },
  { id: "sports", label: "Sports", icon: "⚽" },
  { id: "entertainment", label: "Entertainment", icon: "🎬" },
];

interface SetupWizardProps {
  deviceCode: string;
}

export default function SetupWizard({ deviceCode }: SetupWizardProps) {
  const { user, isInitialized } = useStytchUser();
  const stytch = useStytch();
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [deviceName, setDeviceName] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [selectedCity, setSelectedCity] = useState<
    (typeof POPULAR_CITIES)[0] | null
  >(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "technology",
    "business",
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  // Steps depend on auth state
  const authSteps = [
    { title: "Sign In", icon: LogIn },
    { title: "Device", icon: Tv },
    { title: "Welcome", icon: User },
    { title: "Location", icon: MapPin },
    { title: "News", icon: Newspaper },
    { title: "Done", icon: Check },
  ];

  const steps = user ? authSteps.slice(1) : authSteps; // Skip sign-in if already authenticated
  const currentStepIndex = user ? step : step;

  useEffect(() => {
    // If user just authenticated, move to next step
    if (user && step === 0 && !isInitialized) {
      setStep(1);
    }
  }, [user, step, isInitialized]);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    try {
      await stytch.magicLinks.email.loginOrCreate(email, {
        login_magic_link_url: `${window.location.origin}/setup/${deviceCode}`,
        signup_magic_link_url: `${window.location.origin}/setup/${deviceCode}`,
      });
      setMagicLinkSent(true);
    } catch (err) {
      console.error("Magic link error:", err);
      setError("Failed to send magic link. Please try again.");
    }
  };

  const handleGoogleOAuth = () => {
    stytch.oauth.google.start({
      login_redirect_url: `${window.location.origin}/setup/${deviceCode}`,
      signup_redirect_url: `${window.location.origin}/setup/${deviceCode}`,
    });
  };

  const handleNext = async () => {
    const actualStep = user ? step : step - 1;

    if (actualStep === steps.length - 2) {
      // Last content step - submit and pair device
      setIsSubmitting(true);
      setError("");

      try {
        const response = await fetch("/api/signage/device/pair", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            deviceCode,
            deviceName: deviceName || "My Display",
            settings: {
              userName: householdName,
              weatherLocation: selectedCity
                ? {
                    lat: selectedCity.lat,
                    lon: selectedCity.lon,
                    name: selectedCity.name,
                  }
                : null,
              newsPreferences: {
                sources: ["bbc-news", "reuters", "the-verge"],
                categories: selectedCategories,
              },
            },
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to pair device");
        }

        setStep(step + 1);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Failed to complete setup";
        setError(message);
      } finally {
        setIsSubmitting(false);
      }
    } else if (actualStep === steps.length - 1) {
      // Done step - redirect to home
      router.push("/");
    } else {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    setStep((s) => Math.max(user ? 0 : 1, s - 1));
  };

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  const canProceed = () => {
    if (!user && step === 0) return false; // Need to sign in first

    const actualStep = user ? step : step - 1;

    switch (actualStep) {
      case 0: // Device name
        return true; // Optional
      case 1: // Household name
        return householdName.trim().length > 0;
      case 2: // Location
        return selectedCity !== null;
      case 3: // News
        return selectedCategories.length > 0;
      default:
        return true;
    }
  };

  if (!isInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
        <div className="animate-pulse text-gray-50">Loading...</div>
      </div>
    );
  }

  // Sign in step (only if not authenticated)
  if (!user && step === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800 p-4">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-purple-500/20">
              <Tv className="h-8 w-8 text-purple-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">
              Set Up Your Display
            </h1>
            <p className="mt-2 text-gray-50">Code: {deviceCode}</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-2xl">
            {magicLinkSent ? (
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
                  <Check className="h-6 w-6 text-green-600" />
                </div>
                <p className="text-gray-900">
                  Check your email for a magic link to continue setup!
                </p>
              </div>
            ) : (
              <>
                <button
                  onClick={handleGoogleOAuth}
                  className="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 transition-colors hover:bg-gray-50"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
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
                  Continue with Google
                </button>

                <div className="my-4 flex items-center">
                  <div className="flex-1 border-t border-gray-300" />
                  <span className="px-3 text-sm text-gray-900">or</span>
                  <div className="flex-1 border-t border-gray-300" />
                </div>

                <form onSubmit={handleMagicLink}>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 placeholder-gray-900 focus:border-purple-500 focus:outline-none"
                    required
                  />
                  <button
                    type="submit"
                    className="mt-3 w-full rounded-lg bg-purple-600 px-4 py-3 font-medium text-white transition-colors hover:bg-purple-500"
                  >
                    Send Magic Link
                  </button>
                </form>

                {error && (
                  <p className="mt-3 text-center text-sm text-red-600">
                    {error}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const actualStep = user ? step : step - 1;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800 p-4">
      <div className="w-full max-w-lg">
        {/* Progress indicator */}
        <div className="mb-6 flex justify-center gap-2">
          {steps.map((s, i) => (
            <div
              key={s.title}
              className={`h-2 w-10 rounded-full transition-colors ${
                i <= (user ? step : step - 1) ? "bg-purple-500" : "bg-gray-700"
              }`}
            />
          ))}
        </div>

        <div className="rounded-xl bg-zinc-900 p-6 shadow-2xl">
          {/* Step content */}
          <div className="min-h-[300px]">
            {actualStep === 0 && (
              <div className="space-y-6">
                <div className="text-center">
                  <Tv className="mx-auto mb-4 h-12 w-12 text-purple-400" />
                  <h2 className="text-xl font-bold text-white">
                    Name Your Display
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Give this display a name to identify it (optional)
                  </p>
                </div>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder="e.g., Living Room TV, Kitchen Display"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3 text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
                  autoFocus
                />
                <p className="text-center text-xs text-zinc-500">
                  Pairing code: {deviceCode}
                </p>
              </div>
            )}

            {actualStep === 1 && (
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-xl font-bold text-white">Welcome!</h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    What should we call your household?
                  </p>
                </div>
                <input
                  type="text"
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  placeholder="e.g., The Smith Family"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3 text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
                  autoFocus
                />
              </div>
            )}

            {actualStep === 2 && (
              <div className="space-y-4">
                <div className="text-center">
                  <h2 className="text-xl font-bold text-white">
                    Your Location
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Select your city for weather
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {POPULAR_CITIES.map((city) => (
                    <button
                      key={city.name}
                      onClick={() => setSelectedCity(city)}
                      className={`rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        selectedCity?.name === city.name
                          ? "bg-purple-600 text-white"
                          : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                      }`}
                    >
                      <MapPin className="mb-0.5 inline h-3 w-3" /> {city.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {actualStep === 3 && (
              <div className="space-y-4">
                <div className="text-center">
                  <h2 className="text-xl font-bold text-white">
                    News Preferences
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Select topics you&apos;re interested in
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {NEWS_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => toggleCategory(cat.id)}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        selectedCategories.includes(cat.id)
                          ? "bg-purple-600 text-white"
                          : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                      }`}
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.label}</span>
                      {selectedCategories.includes(cat.id) && (
                        <Check className="ml-auto h-3 w-3" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {actualStep === 4 && (
              <div className="space-y-6 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-500/20">
                  <Check className="h-8 w-8 text-green-400" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">
                    You&apos;re All Set!
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Your display &quot;{deviceName || "My Display"}&quot; is now
                    connected.
                  </p>
                </div>
                <div className="rounded-lg bg-zinc-800 p-4 text-left text-sm">
                  <p className="font-medium text-white">Quick tips:</p>
                  <ul className="mt-2 space-y-1 text-zinc-400">
                    <li>
                      • Press{" "}
                      <kbd className="rounded bg-zinc-700 px-1.5 py-0.5 text-xs">
                        F
                      </kbd>{" "}
                      for fullscreen
                    </li>
                    <li>
                      • Press{" "}
                      <kbd className="rounded bg-zinc-700 px-1.5 py-0.5 text-xs">
                        S
                      </kbd>{" "}
                      for settings
                    </li>
                    <li>• Manage devices at bundu.family</li>
                  </ul>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-lg bg-red-500/20 p-3 text-center text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Navigation buttons */}
          <div className="mt-6 flex justify-between">
            <button
              onClick={handleBack}
              disabled={actualStep === 0}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition-colors ${
                actualStep === 0
                  ? "cursor-not-allowed text-zinc-600"
                  : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
            <button
              onClick={handleNext}
              disabled={!canProceed() || isSubmitting}
              className={`flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-medium transition-colors ${
                canProceed() && !isSubmitting
                  ? "bg-purple-600 text-white hover:bg-purple-500"
                  : "cursor-not-allowed bg-zinc-700 text-zinc-500"
              }`}
            >
              {isSubmitting ? (
                "Setting up..."
              ) : actualStep === steps.length - 1 - (user ? 0 : 1) ? (
                "Done"
              ) : (
                <>
                  Next
                  <ChevronRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
