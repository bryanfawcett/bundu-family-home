'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  BookOpen,
  Tv,
  TrendingUp,
  Link2,
  Settings,
  HelpCircle,
  Search,
  ArrowRight,
  MessageCircle,
  FileText,
  Video,
} from 'lucide-react';
import { useState } from 'react';

export default function HelpCenter() {
  const [searchQuery, setSearchQuery] = useState('');

  const helpCategories = [
    {
      icon: TrendingUp,
      title: 'Portfolio Management',
      description: 'Learn how to track your investments, add transactions, and analyze performance.',
      href: '/help/portfolio',
      color: 'from-blue-500 to-blue-600',
    },
    {
      icon: Tv,
      title: 'Signage Dashboard',
      description: 'Set up and customize your TV dashboard with photos, calendar, weather, and more.',
      href: '/help/signage',
      color: 'from-purple-500 to-purple-600',
    },
    {
      icon: Link2,
      title: 'Device Pairing',
      description: 'Connect your TV or display to your Bundu Family account in minutes.',
      href: '/help/device-pairing',
      color: 'from-green-500 to-green-600',
    },
    {
      icon: Settings,
      title: 'Account Settings',
      description: 'Manage your profile, connected devices, and account preferences.',
      href: '/help/settings',
      color: 'from-orange-500 to-orange-600',
    },
  ];

  const quickLinks = [
    {
      icon: BookOpen,
      title: 'Getting Started',
      description: 'New to Bundu Family? Start here.',
      href: '/help/getting-started',
    },
    {
      icon: Video,
      title: 'Video Tutorials',
      description: 'Watch step-by-step guides',
      href: '/help/tutorials',
    },
    {
      icon: FileText,
      title: 'API Documentation',
      description: 'For developers and integrators',
      href: '/help/api',
    },
    {
      icon: MessageCircle,
      title: 'Contact Support',
      description: 'Get help from our team',
      href: '/support',
    },
  ];

  const popularArticles = [
    {
      title: 'How to add transactions to your portfolio',
      category: 'Portfolio',
      href: '/help/portfolio#transactions',
    },
    {
      title: 'Setting up your first signage device',
      category: 'Signage',
      href: '/help/device-pairing',
    },
    {
      title: 'Connecting Google Photos to your dashboard',
      category: 'Signage',
      href: '/help/signage#google-photos',
    },
    {
      title: 'Understanding portfolio metrics',
      category: 'Portfolio',
      href: '/help/portfolio#metrics',
    },
    {
      title: 'Troubleshooting device connection issues',
      category: 'Devices',
      href: '/help/device-pairing#troubleshooting',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-200">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <HelpCircle className="h-6 w-6 text-purple-600" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">Help Center</h1>
              </div>
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/support">
                <Button variant="outline" size="sm">
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Contact Support
                </Button>
              </Link>
              <Link href="/">
                <Button size="sm" className="bg-purple-600 hover:bg-purple-700">
                  Back to Home
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-purple-600 to-blue-600 text-white py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              How can we help you?
            </h2>
            <p className="text-xl text-purple-100 mb-8">
              Search our knowledge base or browse categories below
            </p>
            <div className="relative max-w-2xl mx-auto">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <Input
                type="text"
                placeholder="Search for help articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 pr-4 py-6 text-lg rounded-xl border-0 shadow-xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Help Categories */}
        <section className="mb-16">
          <h3 className="text-3xl font-bold text-gray-900 mb-8">Browse by Category</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {helpCategories.map((category, idx) => {
              const Icon = category.icon;
              return (
                <Link key={idx} href={category.href}>
                  <Card className="border-2 hover:border-purple-200 hover:shadow-xl transition-all cursor-pointer group h-full">
                    <CardHeader>
                      <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-xl bg-gradient-to-br ${category.color} flex-shrink-0`}>
                          <Icon className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1">
                          <CardTitle className="text-xl mb-2 group-hover:text-purple-600 transition-colors">
                            {category.title}
                            <ArrowRight className="inline-block ml-2 h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </CardTitle>
                          <CardDescription className="text-base">
                            {category.description}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Quick Links */}
        <section className="mb-16">
          <h3 className="text-3xl font-bold text-gray-900 mb-8">Quick Links</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {quickLinks.map((link, idx) => {
              const Icon = link.icon;
              return (
                <Link key={idx} href={link.href}>
                  <Card className="hover:shadow-lg transition-all cursor-pointer group h-full">
                    <CardContent className="p-6">
                      <Icon className="h-10 w-10 text-purple-600 mb-4 group-hover:scale-110 transition-transform" />
                      <h4 className="font-semibold text-gray-900 mb-2 group-hover:text-purple-600 transition-colors">
                        {link.title}
                      </h4>
                      <p className="text-sm text-gray-600">
                        {link.description}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Popular Articles */}
        <section>
          <h3 className="text-3xl font-bold text-gray-900 mb-8">Popular Articles</h3>
          <Card>
            <CardContent className="p-6">
              <div className="space-y-4">
                {popularArticles.map((article, idx) => (
                  <Link
                    key={idx}
                    href={article.href}
                    className="flex items-center justify-between p-4 rounded-lg hover:bg-purple-50 transition-colors group"
                  >
                    <div className="flex items-center gap-4">
                      <FileText className="h-5 w-5 text-gray-400 group-hover:text-purple-600 transition-colors" />
                      <div>
                        <p className="font-medium text-gray-900 group-hover:text-purple-600 transition-colors">
                          {article.title}
                        </p>
                        <p className="text-sm text-gray-500">{article.category}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 text-gray-400 group-hover:text-purple-600 transition-colors" />
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Need More Help */}
        <section className="mt-16">
          <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-blue-50">
            <CardContent className="p-12 text-center">
              <MessageCircle className="h-16 w-16 text-purple-600 mx-auto mb-6" />
              <h3 className="text-3xl font-bold text-gray-900 mb-4">
                Still need help?
              </h3>
              <p className="text-lg text-gray-600 mb-8 max-w-2xl mx-auto">
                Can't find what you're looking for? Our support team is here to help.
              </p>
              <Link href="/support">
                <Button size="lg" className="bg-purple-600 hover:bg-purple-700 text-lg px-8">
                  Contact Support
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
