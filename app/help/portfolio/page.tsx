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
  TrendingUp,
  Plus,
  BarChart3,
  PieChart,
  Activity,
  Target,
  DollarSign,
  type LucideIcon,
} from "lucide-react";
import { portfolioSections } from "@/lib/data/content";

const iconMap: Record<string, LucideIcon> = {
  TrendingUp,
  Plus,
  BarChart3,
  PieChart,
  Activity,
  Target,
};

export default function PortfolioHelpPage() {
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
          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              Go to Dashboard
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
              className="mb-4 bg-blue-100 text-blue-700"
              variant="secondary"
            >
              <TrendingUp className="mr-2 h-3 w-3" />
              Portfolio Management
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Portfolio Management Guide
            </h1>
            <p className="text-xl text-gray-900">
              Track your investments, analyze performance, and get AI-powered
              insights.
            </p>
          </div>

          {/* Quick Links */}
          <Card className="mb-12 border-2 border-blue-200">
            <CardHeader>
              <CardTitle>On This Page</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {portfolioSections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="text-sm text-purple-600 hover:text-purple-700 hover:underline"
                  >
                    {section.name}
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Sections */}
          <div className="space-y-12">
            {portfolioSections.map((section) => {
              const Icon = iconMap[section.icon] || TrendingUp;
              return (
                <div key={section.id} id={section.id}>
                  <Card className="border-2 hover:border-blue-200 transition-all">
                    <CardHeader>
                      <div className="flex items-start gap-4">
                        <div className="p-3 rounded-xl bg-[image:var(--gradient-card-blue)] flex-shrink-0">
                          <Icon className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1">
                          <CardTitle className="text-2xl mb-2">
                            {section.name}
                          </CardTitle>
                          <CardDescription className="text-base">
                            {section.description}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    {(section.steps ||
                      section.tips ||
                      section.metrics ||
                      section.features) && (
                      <CardContent>
                        {section.steps && (
                          <div className="space-y-3">
                            <p className="font-semibold text-gray-900 mb-4">
                              Step-by-Step:
                            </p>
                            {section.steps.map((step, idx) => (
                              <div key={idx} className="flex items-start gap-3">
                                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                                  <span className="text-sm font-bold text-blue-600">
                                    {idx + 1}
                                  </span>
                                </div>
                                <p className="text-gray-900">{step}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.metrics && (
                          <div className="space-y-4">
                            <p className="font-semibold text-gray-900 mb-4">
                              Key Metrics:
                            </p>
                            {section.metrics.map((metric, idx) => (
                              <div
                                key={idx}
                                className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg"
                              >
                                <DollarSign className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-semibold text-gray-900">
                                    {metric.name}
                                  </p>
                                  <p className="text-sm text-gray-900">
                                    {metric.description}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.features && (
                          <div className="space-y-3">
                            <p className="font-semibold text-gray-900 mb-4">
                              Features:
                            </p>
                            {section.features.map((feature, idx) => (
                              <div key={idx} className="flex items-start gap-3">
                                <div className="w-2 h-2 rounded-full bg-blue-600 flex-shrink-0 mt-2" />
                                <p className="text-gray-900">{feature}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.tips && (
                          <div className="mt-6 p-4 bg-warning-bg border-l-4 border-warning-icon rounded-r-lg">
                            <p className="font-semibold text-gray-900 mb-2">
                              Tips:
                            </p>
                            <ul className="space-y-1">
                              {section.tips.map((tip, idx) => (
                                <li key={idx} className="text-sm text-gray-900">
                                  &bull; {tip}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                    )}
                  </Card>
                </div>
              );
            })}
          </div>

          {/* CTA */}
          <Card className="mt-12 border-2 border-green-200 bg-[image:var(--gradient-cta)]">
            <CardContent className="p-8 text-center">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">
                Ready to Start Tracking?
              </h3>
              <p className="text-gray-900 mb-6">
                Head to your dashboard and add your first transaction.
              </p>
              <Link href="/dashboard">
                <Button size="lg" className="bg-green-600 hover:bg-green-700">
                  Go to Dashboard
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
