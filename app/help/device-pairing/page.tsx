'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Tv,
  Smartphone,
  QrCode,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertCircle,
  Wifi,
} from 'lucide-react';

export default function DevicePairingPage() {
  const pairingSteps = [
    {
      number: 1,
      title: 'Open Signage on Your TV',
      description: 'Navigate to home.bundu.family on your TV browser',
      details: [
        'Use your TV\'s web browser (Chrome, Edge, or built-in browser)',
        'Enter the URL: home.bundu.family',
        'A pairing screen will appear with a QR code and 6-digit code',
        'Leave this screen open while you complete pairing',
      ],
      icon: Tv,
    },
    {
      number: 2,
      title: 'Open Pairing Page on Phone',
      description: 'Visit app.bundu.family/link on your phone',
      details: [
        'Make sure you\'re logged into your Bundu Family account',
        'On your phone, open a browser and go to app.bundu.family/link',
        'You\'ll see options to scan QR code or enter code manually',
      ],
      icon: Smartphone,
    },
    {
      number: 3,
      title: 'Scan QR Code or Enter Code',
      description: 'Connect your TV to your account',
      details: [
        'Option 1: Tap "Scan QR Code" and point your phone at the TV',
        'Option 2: Tap "Enter Code Manually" and type the 6-digit code',
        'Grant camera permission if using QR scanner',
        'The code is valid for 10 minutes',
      ],
      icon: QrCode,
    },
    {
      number: 4,
      title: 'Complete Setup',
      description: 'Give your device a name and configure preferences',
      details: [
        'Enter a friendly name (e.g., "Living Room TV", "Bedroom Display")',
        'Choose which widgets to display',
        'Set refresh intervals for content',
        'Your device will appear in Settings > Connected Devices',
      ],
      icon: CheckCircle2,
    },
  ];

  const troubleshooting = [
    {
      problem: 'QR Code Won\'t Scan',
      icon: QrCode,
      solutions: [
        'Make sure your phone camera has a clear view of the QR code',
        'Try increasing screen brightness on your TV',
        'Move closer or farther from the screen',
        'Use the manual code entry option instead',
        'Ensure camera permissions are granted to your browser',
      ],
    },
    {
      problem: 'Code Expired',
      icon: RefreshCw,
      solutions: [
        'Pairing codes expire after 10 minutes for security',
        'Refresh the TV page to generate a new code',
        'Complete pairing within the 10-minute window',
        'Make sure you\'re logged in on your phone before starting',
      ],
    },
    {
      problem: 'Device Not Showing Online',
      icon: Wifi,
      solutions: [
        'Check that both devices are on the same network',
        'Refresh the signage page on your TV',
        'Check your internet connection on the TV',
        'Wait a few seconds for the connection to establish',
        'Try restarting the TV browser',
      ],
    },
    {
      problem: 'Content Not Displaying',
      icon: AlertCircle,
      solutions: [
        'Verify you\'ve connected Google account for Photos/Calendar',
        'Check that widgets are enabled in device settings',
        'Ensure you have content (photos, calendar events) to display',
        'Some widgets require authentication - check Settings',
        'Try refreshing the page or clearing browser cache',
      ],
    },
  ];

  const tips = [
    'You can pair multiple devices to the same account',
    'Each device can have different widget configurations',
    'Device names can be changed later in Settings',
    'Unpair devices you no longer use from Settings > Connected Devices',
    'Signage automatically updates throughout the day',
    'For best results, use a modern browser (Chrome or Edge)',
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
            <div className="flex items-center gap-3">
              <Link href="/link">
                <Button variant="outline" size="sm">
                  Pair a Device
                </Button>
              </Link>
              <Link href="/support">
                <Button size="sm" className="bg-purple-600 hover:bg-purple-700">
                  Contact Support
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-4xl mx-auto">
          {/* Title */}
          <div className="mb-12">
            <Badge className="mb-4 bg-green-100 text-green-700" variant="secondary">
              <Tv className="mr-2 h-3 w-3" />
              Device Pairing
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Device Pairing Guide
            </h1>
            <p className="text-xl text-gray-600">
              Connect your TV or display to show your family dashboard in minutes.
            </p>
          </div>

          {/* Quick Start */}
          <Card className="mb-12 border-2 border-green-200 bg-gradient-to-br from-green-50 to-blue-50">
            <CardContent className="p-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Quick Start</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-center">
                <div>
                  <Tv className="h-12 w-12 text-green-600 mx-auto mb-3" />
                  <p className="font-semibold text-gray-900">On Your TV</p>
                  <p className="text-sm text-gray-600 mt-1">home.bundu.family</p>
                </div>
                <div>
                  <Smartphone className="h-12 w-12 text-blue-600 mx-auto mb-3" />
                  <p className="font-semibold text-gray-900">On Your Phone</p>
                  <p className="text-sm text-gray-600 mt-1">app.bundu.family/link</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pairing Steps */}
          <div className="space-y-8 mb-12">
            <h2 className="text-3xl font-bold text-gray-900">Step-by-Step Instructions</h2>

            {pairingSteps.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.number} className="border-2 hover:border-green-200 transition-all">
                  <CardHeader>
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-green-600 to-blue-600 flex items-center justify-center">
                        <span className="text-xl font-bold text-white">{step.number}</span>
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-2xl mb-2">{step.title}</CardTitle>
                        <CardDescription className="text-base">
                          {step.description}
                        </CardDescription>
                      </div>
                      <Icon className="h-8 w-8 text-green-600" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="ml-16 space-y-3">
                      {step.details.map((detail, idx) => (
                        <div key={idx} className="flex items-start gap-3">
                          <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                          <p className="text-gray-700">{detail}</p>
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
            <h2 className="text-3xl font-bold text-gray-900">Troubleshooting</h2>

            {troubleshooting.map((issue, idx) => {
              const Icon = issue.icon;
              return (
                <Card key={idx} className="border-2 border-orange-200">
                  <CardHeader>
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-xl bg-orange-100 flex-shrink-0">
                        <Icon className="h-6 w-6 text-orange-600" />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-xl mb-2">{issue.problem}</CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="font-semibold text-gray-900 mb-3">Solutions:</p>
                      {issue.solutions.map((solution, sIdx) => (
                        <div key={sIdx} className="flex items-start gap-3">
                          <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-xs font-bold text-orange-600">{sIdx + 1}</span>
                          </div>
                          <p className="text-gray-700">{solution}</p>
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
              <CardTitle className="text-2xl">💡 Pro Tips</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {tips.map((tip, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-purple-600 flex-shrink-0 mt-2" />
                    <p className="text-gray-700">{tip}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* CTA */}
          <Card className="mt-12 border-2 border-green-200 bg-gradient-to-br from-green-50 to-blue-50">
            <CardContent className="p-8 text-center">
              <Tv className="h-16 w-16 text-green-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-4">
                Ready to Pair Your Device?
              </h3>
              <p className="text-gray-600 mb-6">
                Follow the steps above to connect your TV to Bundu Family.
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
