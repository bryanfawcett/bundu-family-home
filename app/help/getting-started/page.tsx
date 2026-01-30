'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  CheckCircle2,
  TrendingUp,
  Tv,
  Users,
  Sparkles,
} from 'lucide-react';

export default function GettingStartedPage() {
  const steps = [
    {
      number: 1,
      title: 'Create Your Account',
      description: 'Sign up with your email address and join the Bundu Family organization.',
      details: [
        'Visit app.bundu.family and click "Get Started"',
        'Enter your email address',
        'Check your email for the magic link',
        'Click the link to complete setup',
      ],
    },
    {
      number: 2,
      title: 'Set Up Your Portfolio',
      description: 'Add your first investment transactions to start tracking performance.',
      details: [
        'Navigate to the Dashboard',
        'Click "Add Transaction"',
        'Enter stock ticker, quantity, price, and date',
        'Watch your portfolio come to life with real-time prices',
      ],
    },
    {
      number: 3,
      title: 'Pair Your First Device',
      description: 'Connect a TV or display to show your family dashboard.',
      details: [
        'Open home.bundu.family on your TV browser',
        'Note the 6-digit pairing code shown on screen',
        'On your phone, visit app.bundu.family/link',
        'Enter the code to complete pairing',
      ],
    },
    {
      number: 4,
      title: 'Customize Your Experience',
      description: 'Configure your dashboard and connect services like Google Photos and Calendar.',
      details: [
        'Go to Settings to manage your profile',
        'Connect Google account for Photos and Calendar',
        'Choose which widgets to display on signage',
        'Set your location for weather updates',
      ],
    },
  ];

  const features = [
    {
      icon: TrendingUp,
      title: 'Portfolio Tracking',
      description: 'Monitor your investments with real-time prices, performance charts, and AI-powered insights.',
    },
    {
      icon: Tv,
      title: 'Digital Signage',
      description: 'Transform any TV into a beautiful family dashboard with photos, calendar, weather, and news.',
    },
    {
      icon: Users,
      title: 'Family Sharing',
      description: 'Share your portfolio and signage dashboard with family members in your organization.',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-200">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/help" className="flex items-center gap-2 text-purple-600 hover:text-purple-700">
              <ArrowLeft className="h-5 w-5" />
              <span className="font-medium">Back to Help Center</span>
            </Link>
            <Link href="/">
              <Button size="sm" className="bg-purple-600 hover:bg-purple-700">
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-4xl mx-auto">
          {/* Title */}
          <div className="mb-12">
            <Badge className="mb-4 bg-purple-100 text-purple-700" variant="secondary">
              <Sparkles className="mr-2 h-3 w-3" />
              Getting Started
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Welcome to Bundu Family
            </h1>
            <p className="text-xl text-gray-900">
              Everything you need to know to get started with portfolio tracking and digital signage.
            </p>
          </div>

          {/* Quick Overview */}
          <Card className="mb-12 border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-blue-50">
            <CardHeader>
              <CardTitle className="text-2xl">What You Can Do</CardTitle>
              <CardDescription className="text-base">
                Bundu Family combines powerful portfolio management with beautiful digital signage.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {features.map((feature, idx) => {
                  const Icon = feature.icon;
                  return (
                    <div key={idx} className="text-center">
                      <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-white flex items-center justify-center">
                        <Icon className="h-6 w-6 text-purple-600" />
                      </div>
                      <h3 className="font-semibold text-gray-900 mb-2">{feature.title}</h3>
                      <p className="text-sm text-gray-900">{feature.description}</p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Steps */}
          <div className="space-y-8">
            <h2 className="text-3xl font-bold text-gray-900">Getting Started in 4 Steps</h2>

            {steps.map((step, idx) => (
              <Card key={idx} className="border-2 hover:border-purple-200 transition-all">
                <CardHeader>
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                      <span className="text-xl font-bold text-white">{step.number}</span>
                    </div>
                    <div className="flex-1">
                      <CardTitle className="text-2xl mb-2">{step.title}</CardTitle>
                      <CardDescription className="text-base">
                        {step.description}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="ml-16 space-y-3">
                    {step.details.map((detail, detailIdx) => (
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
          <Card className="mt-12 border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-purple-50">
            <CardHeader>
              <CardTitle className="text-2xl">Next Steps</CardTitle>
              <CardDescription className="text-base">
                Now that you're set up, explore these topics to get the most out of Bundu Family.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Link href="/help/portfolio">
                  <Button variant="outline" className="w-full justify-start h-auto py-4 px-6 text-left">
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">Portfolio Management</p>
                      <p className="text-sm text-gray-900">Learn advanced portfolio features</p>
                    </div>
                  </Button>
                </Link>
                <Link href="/help/signage">
                  <Button variant="outline" className="w-full justify-start h-auto py-4 px-6 text-left">
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">Signage Dashboard</p>
                      <p className="text-sm text-gray-900">Customize your TV dashboard</p>
                    </div>
                  </Button>
                </Link>
                <Link href="/help/device-pairing">
                  <Button variant="outline" className="w-full justify-start h-auto py-4 px-6 text-left">
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">Device Pairing</p>
                      <p className="text-sm text-gray-900">Connect more displays</p>
                    </div>
                  </Button>
                </Link>
                <Link href="/help/settings">
                  <Button variant="outline" className="w-full justify-start h-auto py-4 px-6 text-left">
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">Account Settings</p>
                      <p className="text-sm text-gray-900">Manage your profile and preferences</p>
                    </div>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
