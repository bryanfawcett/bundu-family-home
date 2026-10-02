"use client";

import { useState } from "react";
import { useSignageStore } from "@/lib/stores/signage-store";
import {
  MapPin,
  Newspaper,
  User,
  Check,
  ChevronRight,
  ChevronLeft,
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

interface OnboardingWizardProps {
  onComplete: () => void;
}

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [householdName, setHouseholdName] = useState("");
  const [selectedCity, setSelectedCity] = useState<
    (typeof POPULAR_CITIES)[0] | null
  >(null);
  const [customCity, setCustomCity] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "technology",
    "business",
  ]);

  const {
    setUserName,
    setWeatherLocation,
    setNewsPreferences,
    completeOnboarding,
  } = useSignageStore();

  const steps = [
    { title: "Welcome", icon: User },
    { title: "Location", icon: MapPin },
    { title: "News", icon: Newspaper },
    { title: "Done", icon: Check },
  ];

  const handleNext = () => {
    if (step === 0 && householdName.trim()) {
      setUserName(householdName.trim());
    }
    if (step === 1 && selectedCity) {
      setWeatherLocation({
        lat: selectedCity.lat,
        lon: selectedCity.lon,
        name: selectedCity.name,
      });
    }
    if (step === 2) {
      setNewsPreferences({
        sources: ["bbc-news", "reuters", "the-verge"],
        categories: selectedCategories,
      });
    }
    if (step === steps.length - 1) {
      completeOnboarding();
      onComplete();
    } else {
      setStep((s) => s + 1);
    }
  };

  const handleBack = () => {
    setStep((s) => Math.max(0, s - 1));
  };

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  const canProceed = () => {
    switch (step) {
      case 0:
        return householdName.trim().length > 0;
      case 1:
        return selectedCity !== null;
      case 2:
        return selectedCategories.length > 0;
      default:
        return true;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-lg rounded-2xl bg-zinc-900 p-8 shadow-2xl">
        {/* Progress indicator */}
        <div className="mb-8 flex justify-center gap-2">
          {steps.map((s, i) => (
            <div
              key={s.title}
              className={`h-2 w-12 rounded-full transition-colors ${
                i <= step ? "bg-purple-500" : "bg-zinc-700"
              }`}
            />
          ))}
        </div>

        {/* Step content */}
        <div className="min-h-[300px]">
          {step === 0 && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-white">
                  Welcome to Bundu Signage
                </h2>
                <p className="mt-2 text-zinc-400">
                  Let&apos;s set up your display in just a few steps
                </p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-300">
                  What should we call your household?
                </label>
                <input
                  type="text"
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  placeholder="e.g., The Smith Family, Home Office"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3 text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  autoFocus
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-white">Your Location</h2>
                <p className="mt-2 text-zinc-400">
                  Select your city for weather and local info
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {POPULAR_CITIES.map((city) => (
                  <button
                    key={city.name}
                    onClick={() => setSelectedCity(city)}
                    className={`rounded-lg px-4 py-3 text-left transition-colors ${
                      selectedCity?.name === city.name
                        ? "bg-purple-600 text-white"
                        : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                    }`}
                  >
                    <MapPin className="mb-1 inline h-4 w-4" /> {city.name}
                  </button>
                ))}
              </div>
              <div>
                <label className="mb-2 block text-sm text-zinc-400">
                  Or enter coordinates manually:
                </label>
                <input
                  type="text"
                  value={customCity}
                  onChange={(e) => setCustomCity(e.target.value)}
                  placeholder="City name (press Enter to search)"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-white">
                  News Preferences
                </h2>
                <p className="mt-2 text-zinc-400">
                  Select the topics you&apos;re interested in
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {NEWS_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => toggleCategory(cat.id)}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 text-left transition-colors ${
                      selectedCategories.includes(cat.id)
                        ? "bg-purple-600 text-white"
                        : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                    }`}
                  >
                    <span className="text-xl">{cat.icon}</span>
                    <span>{cat.label}</span>
                    {selectedCategories.includes(cat.id) && (
                      <Check className="ml-auto h-4 w-4" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20">
                <Check className="h-10 w-10 text-green-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">
                  You&apos;re All Set!
                </h2>
                <p className="mt-2 text-zinc-400">
                  Your signage display is ready. Press &apos;S&apos; anytime to
                  open settings.
                </p>
              </div>
              <div className="rounded-lg bg-zinc-800 p-4 text-left text-sm">
                <p className="font-medium text-white">Quick tips:</p>
                <ul className="mt-2 space-y-1 text-zinc-400">
                  <li>
                    • Press{" "}
                    <kbd className="rounded bg-zinc-700 px-1.5 py-0.5">F</kbd>{" "}
                    for fullscreen
                  </li>
                  <li>
                    • Press{" "}
                    <kbd className="rounded bg-zinc-700 px-1.5 py-0.5">S</kbd>{" "}
                    for settings
                  </li>
                  <li>• Scan QR code to sign in with Google</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Navigation buttons */}
        <div className="mt-8 flex justify-between">
          <button
            onClick={handleBack}
            disabled={step === 0}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 transition-colors ${
              step === 0
                ? "cursor-not-allowed text-zinc-600"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
            }`}
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
          <button
            onClick={handleNext}
            disabled={!canProceed()}
            className={`flex items-center gap-2 rounded-lg px-6 py-2 font-medium transition-colors ${
              canProceed()
                ? "bg-purple-600 text-white hover:bg-purple-500"
                : "cursor-not-allowed bg-zinc-700 text-zinc-500"
            }`}
          >
            {step === steps.length - 1 ? "Get Started" : "Next"}
            {step < steps.length - 1 && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
