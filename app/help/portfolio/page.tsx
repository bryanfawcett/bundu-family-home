'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  TrendingUp,
  Plus,
  BarChart3,
  PieChart,
  Activity,
  Target,
  DollarSign,
} from 'lucide-react';

export default function PortfolioHelpPage() {
  const sections = [
    {
      id: 'overview',
      icon: TrendingUp,
      title: 'Portfolio Overview',
      content: `The portfolio dashboard gives you a comprehensive view of your investments. You'll see your total portfolio value, overall return percentage, unrealized gains/losses, and dividend income at a glance.`,
      tips: [
        'Portfolio value updates in real-time during market hours',
        'Return percentage shows your total profit/loss since inception',
        'Click any holding to see detailed information and transaction history',
      ],
    },
    {
      id: 'transactions',
      icon: Plus,
      title: 'Adding Transactions',
      content: `Track every buy, sell, and dividend with detailed transaction records. Each transaction updates your portfolio automatically with calculated metrics.`,
      steps: [
        'Click the "Add Transaction" button in the top right',
        'Select transaction type: BUY, SELL, or DIVIDEND',
        'Enter the stock ticker symbol (e.g., AAPL, MSFT)',
        'Input quantity, price, and transaction date',
        'Add optional notes for your records',
        'Click save - your portfolio updates instantly',
      ],
      tips: [
        'Buy transactions increase your position size',
        'Sell transactions decrease position size and realize gains/losses',
        'Dividend transactions add to your passive income totals',
      ],
    },
    {
      id: 'metrics',
      icon: BarChart3,
      title: 'Understanding Metrics',
      content: `Bundu Family calculates comprehensive metrics to help you understand your portfolio performance.`,
      metrics: [
        {
          name: 'Portfolio Value',
          description: 'Current market value of all holdings based on latest prices',
        },
        {
          name: 'Total Cost',
          description: 'Total amount invested across all buy transactions',
        },
        {
          name: 'Total Return',
          description: 'Overall profit/loss including realized and unrealized gains plus dividends',
        },
        {
          name: 'Unrealized P&L',
          description: 'Profit/loss on current holdings (not yet sold)',
        },
        {
          name: 'Average Cost',
          description: 'Weighted average purchase price per share for each holding',
        },
        {
          name: 'Dividends',
          description: 'Total passive income received from dividend payments',
        },
      ],
    },
    {
      id: 'diversification',
      icon: PieChart,
      title: 'Sector Diversification',
      content: `Track how your portfolio is distributed across different sectors to manage risk and identify concentration.`,
      tips: [
        'Aim for diversification across 5-8 different sectors',
        'Avoid having more than 25-30% in any single sector',
        'Tech-heavy portfolios may be more volatile',
        'Use the diversification score as a guide for balance',
      ],
    },
    {
      id: 'performance',
      icon: Activity,
      title: 'Performance Charts',
      content: `Visualize your portfolio growth over time with interactive charts showing value trends, sector allocation, and individual stock performance.`,
      tips: [
        'Switch between 1M, 3M, 1Y, and ALL time periods',
        'Hover over charts to see exact values at any point',
        'Performance is calculated using time-weighted returns',
        'Charts update automatically as prices change',
      ],
    },
    {
      id: 'recommendations',
      icon: Target,
      title: 'AI Recommendations',
      content: `Get personalized investment insights powered by Claude AI based on your portfolio composition, sector allocation, and diversification.`,
      features: [
        'Sector rebalancing suggestions',
        'Diversification improvement tips',
        'Position sizing recommendations',
        'Risk management insights',
        'Market context and analysis',
      ],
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
            <div className="flex items-center gap-3">
              <Link href="/dashboard">
                <Button variant="outline" size="sm">
                  Go to Dashboard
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
            <Badge className="mb-4 bg-blue-100 text-blue-700" variant="secondary">
              <TrendingUp className="mr-2 h-3 w-3" />
              Portfolio Management
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Portfolio Management Guide
            </h1>
            <p className="text-xl text-gray-900">
              Track your investments, analyze performance, and get AI-powered insights.
            </p>
          </div>

          {/* Quick Links */}
          <Card className="mb-12 border-2 border-blue-200">
            <CardHeader>
              <CardTitle>On This Page</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="text-sm text-purple-600 hover:text-purple-700 hover:underline"
                  >
                    {section.title}
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Sections */}
          <div className="space-y-12">
            {sections.map((section) => {
              const Icon = section.icon;
              return (
                <div key={section.id} id={section.id}>
                  <Card className="border-2 hover:border-blue-200 transition-all">
                    <CardHeader>
                      <div className="flex items-start gap-4">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex-shrink-0">
                          <Icon className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1">
                          <CardTitle className="text-2xl mb-2">{section.title}</CardTitle>
                          <CardDescription className="text-base">
                            {section.content}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    {(section.steps || section.tips || section.metrics || section.features) && (
                      <CardContent>
                        {section.steps && (
                          <div className="space-y-3">
                            <p className="font-semibold text-gray-900 mb-4">Step-by-Step:</p>
                            {section.steps.map((step, idx) => (
                              <div key={idx} className="flex items-start gap-3">
                                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                                  <span className="text-sm font-bold text-blue-600">{idx + 1}</span>
                                </div>
                                <p className="text-gray-900">{step}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.metrics && (
                          <div className="space-y-4">
                            <p className="font-semibold text-gray-900 mb-4">Key Metrics:</p>
                            {section.metrics.map((metric, idx) => (
                              <div key={idx} className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
                                <DollarSign className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-semibold text-gray-900">{metric.name}</p>
                                  <p className="text-sm text-gray-900">{metric.description}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.features && (
                          <div className="space-y-3">
                            <p className="font-semibold text-gray-900 mb-4">Features:</p>
                            {section.features.map((feature, idx) => (
                              <div key={idx} className="flex items-start gap-3">
                                <div className="w-2 h-2 rounded-full bg-blue-600 flex-shrink-0 mt-2" />
                                <p className="text-gray-900">{feature}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.tips && (
                          <div className="mt-6 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg">
                            <p className="font-semibold text-gray-900 mb-2">💡 Tips:</p>
                            <ul className="space-y-1">
                              {section.tips.map((tip, idx) => (
                                <li key={idx} className="text-sm text-gray-900">• {tip}</li>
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
          <Card className="mt-12 border-2 border-green-200 bg-gradient-to-br from-green-50 to-blue-50">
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
