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
  CheckCircle2,
  TrendingUp,
  Tv,
  Users,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import {
  gettingStartedSteps,
  gettingStartedFeatures,
  nextStepLinks,
} from "@/lib/data/content";
import { siteConfig } from "@/lib/data/site";

const iconMap: Record<string, LucideIcon> = {
  TrendingUp,
  Tv,
  Users,
};

export default function GettingStartedPage() {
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
        <Link href="/">
          <Button size="sm" className="bg-primary hover:bg-primary/90">
            Back to Home
          </Button>
        </Link>
      </StickyHeader>

      {/* Content */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-4xl mx-auto">
          {/* Title */}
          <div className="mb-12">
            <Badge
              className="mb-4 bg-purple-100 text-purple-700"
              variant="secondary"
            >
              <Sparkles className="mr-2 h-3 w-3" />
              Getting Started
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Welcome to {siteConfig.name}
            </h1>
            <p className="text-xl text-gray-900">
              Everything you need to know to get started with portfolio tracking
              and digital signage.
            </p>
          </div>

          {/* Quick Overview */}
          <Card className="mb-12 border-2 border-purple-200 bg-[image:var(--gradient-cta)]">
            <CardHeader>
              <CardTitle className="text-2xl">What You Can Do</CardTitle>
              <CardDescription className="text-base">
                {siteConfig.name} combines powerful portfolio management with
                beautiful digital signage.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {gettingStartedFeatures.map((feature, idx) => {
                  const Icon = iconMap[feature.icon] || TrendingUp;
                  return (
                    <div key={idx} className="text-center">
                      <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-white flex items-center justify-center">
                        <Icon className="h-6 w-6 text-purple-600" />
                      </div>
                      <h3 className="font-semibold text-gray-900 mb-2">
                        {feature.name}
                      </h3>
                      <p className="text-sm text-gray-900">
                        {feature.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Steps */}
          <div className="space-y-8">
            <h2 className="text-3xl font-bold text-gray-900">
              Getting Started in {gettingStartedSteps.length} Steps
            </h2>

            {gettingStartedSteps.map((step, idx) => (
              <Card
                key={idx}
                className="border-2 hover:border-purple-200 transition-all"
              >
                <CardHeader>
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[image:var(--gradient-brand)] flex items-center justify-center">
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
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="ml-16 space-y-3">
                    {step.details?.map((detail, detailIdx) => (
                      <div key={detailIdx} className="flex items-start gap-3">
                        <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                        <p className="text-gray-900">{detail}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Next Steps */}
          <Card className="mt-12 border-2 border-blue-200 bg-[image:var(--gradient-cta)]">
            <CardHeader>
              <CardTitle className="text-2xl">Next Steps</CardTitle>
              <CardDescription className="text-base">
                Now that you&apos;re set up, explore these topics to get the
                most out of {siteConfig.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {nextStepLinks.map((link) => (
                  <Link key={link.href} href={link.href}>
                    <Button
                      variant="outline"
                      className="w-full justify-start h-auto py-4 px-6 text-left"
                    >
                      <div>
                        <p className="font-semibold text-gray-900 mb-1">
                          {link.title}
                        </p>
                        <p className="text-sm text-gray-900">
                          {link.description}
                        </p>
                      </div>
                    </Button>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
