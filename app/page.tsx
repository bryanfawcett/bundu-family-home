'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Header, Footer } from '@/components/layout';
import {
  TrendingUp,
  Tv,
  Shield,
  Zap,
  Users,
  BarChart3,
  Clock,
  CheckCircle2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export default function LandingPage() {
  const features = [
    {
      icon: TrendingUp,
      title: 'Smart Portfolio Tracking',
      description: 'Track your investments in real-time with AI-powered insights and recommendations. Know exactly where your money is and how it\'s performing.',
    },
    {
      icon: Tv,
      title: 'Digital Signage Dashboard',
      description: 'Turn any TV into a beautiful family dashboard showing photos, calendar, weather, news, and your portfolio performance.',
    },
    {
      icon: Shield,
      title: 'Secure & Private',
      description: 'Enterprise-grade authentication with Stytch B2B. Your financial data is encrypted and never shared with third parties.',
    },
    {
      icon: Zap,
      title: 'Real-Time Updates',
      description: 'Live stock prices, automatic calculations, and instant sync across all your devices.',
    },
  ];

  const benefits = [
    'Track multiple portfolios in one place',
    'AI-powered investment recommendations',
    'Beautiful TV dashboard for family',
    'Sector diversification analysis',
    'Transaction history & performance charts',
    'Multi-device pairing & management',
  ];

  const useCases = [
    {
      title: 'For Investors',
      description: 'Monitor your portfolio performance, track gains/losses, and get AI-powered recommendations for better diversification.',
      icon: BarChart3,
    },
    {
      title: 'For Families',
      description: 'Share a beautiful dashboard on your living room TV with photos, calendar, weather, and family portfolio updates.',
      icon: Users,
    },
    {
      title: 'For Wealth Managers',
      description: 'Manage multiple client portfolios with advanced analytics, sector allocation views, and automated reporting.',
      icon: Shield,
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50">
      <Header />

      {/* Hero Section */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-4xl mx-auto">
          <Badge className="mb-6 bg-purple-100 text-purple-700 hover:bg-purple-200" variant="secondary">
            <Sparkles className="mr-2 h-3 w-3" />
            Your Family's Financial Dashboard
          </Badge>
          <h2 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6 leading-tight">
            Track Your Portfolio,
            <br />
            <span className="bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
              Share Your Life
            </span>
          </h2>
          <p className="text-xl text-gray-900 mb-10 max-w-2xl mx-auto">
            A beautiful platform for tracking investments and sharing what matters most.
            Portfolio analytics for the smart investor, digital signage for the modern family.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/login">
              <Button size="lg" className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-lg px-8">
                Start Free Trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/link">
              <Button size="lg" variant="outline" className="text-lg px-8 border-2">
                <Tv className="mr-2 h-5 w-5" />
                Pair a Device
              </Button>
            </Link>
          </div>
          <p className="text-sm text-gray-900 mt-6">
            No credit card required • Free 30-day trial • Cancel anytime
          </p>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-20 bg-white/50 backdrop-blur-sm">
        <div className="text-center mb-16">
          <h3 className="text-4xl font-bold text-gray-900 mb-4">Everything You Need</h3>
          <p className="text-xl text-gray-900 max-w-2xl mx-auto">
            Powerful features for investors and families, all in one beautiful platform.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <Card key={idx} className="border-2 hover:border-purple-200 hover:shadow-lg transition-all">
                <CardHeader>
                  <div className="flex items-center gap-4 mb-2">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-100 to-blue-100">
                      <Icon className="h-6 w-6 text-purple-600" />
                    </div>
                    <CardTitle className="text-xl">{feature.title}</CardTitle>
                  </div>
                  <CardDescription className="text-base">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Benefits Section */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
          <div>
            <h3 className="text-4xl font-bold text-gray-900 mb-6">
              Built For Modern Families & Investors
            </h3>
            <p className="text-lg text-gray-900 mb-8">
              Whether you're tracking your investment portfolio or creating a beautiful
              family dashboard, Bundu Family has everything you need in one place.
            </p>
            <div className="space-y-4">
              {benefits.map((benefit, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-gray-900 text-lg">{benefit}</p>
                </div>
              ))}
            </div>
            <Link href="/login">
              <Button size="lg" className="mt-8 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700">
                Get Started Free
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-br from-purple-200 to-blue-200 rounded-3xl transform rotate-6"></div>
            <div className="relative bg-white rounded-3xl shadow-2xl p-8 border-2 border-gray-100">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-900">Portfolio Value</p>
                    <p className="text-3xl font-bold text-gray-900">$124,567.89</p>
                  </div>
                  <div className="px-4 py-2 bg-green-100 rounded-lg">
                    <p className="text-green-700 font-semibold">+12.5%</p>
                  </div>
                </div>
                <div className="h-40 bg-gradient-to-r from-purple-100 to-blue-100 rounded-xl flex items-end justify-around p-4">
                  {[40, 60, 45, 70, 55, 80].map((height, idx) => (
                    <div
                      key={idx}
                      className="bg-gradient-to-t from-purple-600 to-blue-600 rounded-t-lg w-8"
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-900 mb-1">Holdings</p>
                    <p className="text-lg font-bold text-gray-900">24</p>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-900 mb-1">Return</p>
                    <p className="text-lg font-bold text-green-600">+15.2%</p>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-900 mb-1">Devices</p>
                    <p className="text-lg font-bold text-gray-900">3</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-20 bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center mb-16">
          <h3 className="text-4xl font-bold text-gray-900 mb-4">Perfect For Everyone</h3>
          <p className="text-xl text-gray-900 max-w-2xl mx-auto">
            From individual investors to wealth managers to busy families.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {useCases.map((useCase, idx) => {
            const Icon = useCase.icon;
            return (
              <Card key={idx} className="border-2 hover:shadow-xl transition-all">
                <CardHeader className="text-center">
                  <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                    <Icon className="h-8 w-8 text-white" />
                  </div>
                  <CardTitle className="text-2xl mb-2">{useCase.title}</CardTitle>
                  <CardDescription className="text-base">
                    {useCase.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-4xl mx-auto text-center">
          <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-blue-50">
            <CardHeader className="pb-8 pt-12">
              <div className="mb-6">
                <Clock className="h-16 w-16 text-purple-600 mx-auto" />
              </div>
              <CardTitle className="text-4xl font-bold text-gray-900 mb-4">
                Ready to Get Started?
              </CardTitle>
              <CardDescription className="text-xl text-gray-900">
                Join families and investors who trust Bundu Family to manage their portfolios
                and share what matters most.
              </CardDescription>
            </CardHeader>
            <CardContent className="pb-12">
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/login">
                  <Button size="lg" className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-lg px-12">
                    Start Free Trial
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </Link>
                <Link href="/link">
                  <Button size="lg" variant="outline" className="text-lg px-12 border-2">
                    <Tv className="mr-2 h-5 w-5" />
                    Pair Your TV
                  </Button>
                </Link>
              </div>
              <p className="text-sm text-gray-900 mt-6">
                Start your 30-day free trial. No credit card required.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <Footer />
    </div>
  );
}
