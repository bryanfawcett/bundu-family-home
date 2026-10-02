"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StickyHeader } from "@/components/layout/sticky-header";
import {
  ArrowLeft,
  Tv,
  Smartphone,
  QrCode,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import {
  devicePairingSteps,
  devicePairingStepIcons,
  deviceTroubleshooting,
  deviceProTips,
} from "@/lib/data/content";
import { siteConfig } from "@/lib/data/site";

const iconMap: Record<string, LucideIcon> = {
  Tv,
  Smartphone,
  QrCode,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Wifi,
};

export default function DevicePairingPage() {
  return (
    <div className="min-h-screen bg-page-light">
      <StickyHeader>
        <Link
          href="/help"
          className="flex items-center gap-2 text-purple-600 hover:text-purple-700"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="font-medium">Back to Help Center</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/link">
            <Button variant="outline" size="sm">
              Pair a Device
            </Button>
          </Link>
          <Link href="/support">
            <Button size="sm" className="bg-primary hover:bg-primary/90">
              Contact Support
            </Button>
          </Link>
        </div>
      </StickyHeader>

      {/* Content */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-4xl mx-auto">
          {/* Title */}
          <div className="mb-12">
            <Badge
              className="mb-4 bg-green-100 text-green-700"
              variant="secondary"
            >
              <Tv className="mr-2 h-3 w-3" />
              Device Pairing
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Device Pairing Guide
            </h1>
            <p className="text-xl text-gray-900">
              Connect your TV or display to show your family dashboard in
              minutes.
            </p>
          </div>

          {/* Quick Start */}
          <Card className="mb-12 border-2 border-green-200 bg-[image:var(--gradient-cta)]">
            <CardContent className="p-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                Quick Start
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-center">
                <div>
                  <Tv className="h-12 w-12 text-green-600 mx-auto mb-3" />
                  <p className="font-semibold text-gray-900">On Your TV</p>
                  <p className="text-sm text-gray-900 mt-1">
                    {siteConfig.products.home.url}
                  </p>
                </div>
                <div>
                  <Smartphone className="h-12 w-12 text-blue-600 mx-auto mb-3" />
                  <p className="font-semibold text-gray-900">On Your Phone</p>
                  <p className="text-sm text-gray-900 mt-1">
                    {siteConfig.products.portfolio.url}/link
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pairing Steps */}
          <div className="space-y-8 mb-12">
            <h2 className="text-3xl font-bold text-gray-900">
              Step-by-Step Instructions
            </h2>

            {devicePairingSteps.map((step) => {
              const stepIconName = devicePairingStepIcons[step.position];
              const StepIcon = iconMap[stepIconName] || Tv;
              return (
                <Card
                  key={step.position}
                  className="border-2 hover:border-green-200 transition-all"
                >
                  <CardHeader>
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[image:var(--gradient-card-green)] flex items-center justify-center">
                        <span className="text-xl font-bold text-white">
                          {step.position}
                        </span>
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-2xl mb-2">
                          {step.name}
                        </CardTitle>
                        <CardDescription className="text-base">
                          {step.text}
                        </CardDescription>
                      </div>
                      <StepIcon className="h-8 w-8 text-green-600" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="ml-16 space-y-3">
                      {step.details?.map((detail, idx) => (
                        <div key={idx} className="flex items-start gap-3">
                          <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                          <p className="text-gray-900">{detail}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Troubleshooting */}
          <div id="troubleshooting" className="space-y-8 mb-12">
            <h2 className="text-3xl font-bold text-gray-900">
              Troubleshooting
            </h2>

            {deviceTroubleshooting.map((issue, idx) => {
              const Icon = iconMap[issue.icon] || AlertCircle;
              return (
                <Card key={idx} className="border-2 border-orange-200">
                  <CardHeader>
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-xl bg-orange-100 flex-shrink-0">
                        <Icon className="h-6 w-6 text-orange-600" />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-xl mb-2">
                          {issue.name}
                        </CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="font-semibold text-gray-900 mb-3">
                        Solutions:
                      </p>
                      {issue.solutions.map((solution, sIdx) => (
                        <div key={sIdx} className="flex items-start gap-3">
                          <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-xs font-bold text-orange-600">
                              {sIdx + 1}
                            </span>
                          </div>
                          <p className="text-gray-900">{solution}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Tips */}
          <Card className="border-2 border-purple-200">
            <CardHeader>
              <CardTitle className="text-2xl">Pro Tips</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {deviceProTips.map((tip, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-purple-600 flex-shrink-0 mt-2" />
                    <p className="text-gray-900">{tip}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* CTA */}
          <Card className="mt-12 border-2 border-green-200 bg-[image:var(--gradient-cta)]">
            <CardContent className="p-8 text-center">
              <Tv className="h-16 w-16 text-green-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-4">
                Ready to Pair Your Device?
              </h3>
              <p className="text-gray-900 mb-6">
                Follow the steps above to connect your TV to {siteConfig.name}.
              </p>
              <Link href="/link">
                <Button size="lg" className="bg-green-600 hover:bg-green-700">
                  Start Pairing
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
