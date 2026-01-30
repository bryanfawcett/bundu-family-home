'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Users,
  Settings,
  BarChart3,
  Package,
  FileText,
  Shield,
  Activity,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';

export default function AdminDashboard() {
  const stats = [
    {
      title: 'Total Users',
      value: '2',
      change: '+0%',
      icon: Users,
      description: 'Active organization members',
    },
    {
      title: 'Portfolio Value',
      value: '$0',
      change: '+0%',
      icon: TrendingUp,
      description: 'Total portfolio holdings',
    },
    {
      title: 'Active Devices',
      value: '0',
      change: '0%',
      icon: Activity,
      description: 'Signage devices paired',
    },
    {
      title: 'API Requests',
      value: '0',
      change: '+0%',
      icon: BarChart3,
      description: 'Last 24 hours',
    },
  ];

  const quickActions = [
    {
      title: 'User Management',
      description: 'Manage organization members and permissions',
      icon: Users,
      href: '/admin/users',
      badge: 'Coming Soon',
    },
    {
      title: 'System Settings',
      description: 'Configure application settings and preferences',
      icon: Settings,
      href: '/admin/settings',
      badge: 'Coming Soon',
    },
    {
      title: 'Analytics',
      description: 'View usage statistics and insights',
      icon: BarChart3,
      href: '/admin/analytics',
      badge: 'Coming Soon',
    },
    {
      title: 'Security',
      description: 'Manage security settings and audit logs',
      icon: Shield,
      href: '/admin/security',
      badge: 'Coming Soon',
    },
    {
      title: 'Portfolio Management',
      description: 'View and manage all portfolio data',
      icon: Package,
      href: '/admin/portfolio',
      badge: 'Coming Soon',
    },
    {
      title: 'Reports',
      description: 'Generate and view system reports',
      icon: FileText,
      href: '/admin/reports',
      badge: 'Coming Soon',
    },
  ];

  return (
    <div className="flex min-h-screen w-full flex-col bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-white">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="/logo.png" alt="Bundu Family" className="h-7 w-7 rounded-lg" />
            <h1 className="text-2xl font-bold">Bundu Family Admin</h1>
          </div>
          <div className="flex items-center gap-4">
            <Badge variant="default">Admin</Badge>
            <Link href="/settings">
              <Button variant="outline">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Button>
            </Link>
            <Link href="https://portfolio.bundu.family">
              <Button variant="outline">Back to Portfolio</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <div className="container py-8">
          {/* Welcome Section */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
            <p className="text-gray-900">
              Welcome to the Bundu Family administration dashboard
            </p>
          </div>

          {/* Stats Grid */}
          <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <Card key={stat.title}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      {stat.title}
                    </CardTitle>
                    <Icon className="h-4 w-4 text-gray-900" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stat.value}</div>
                    <p className="text-xs text-gray-900">
                      <span className="text-green-600">{stat.change}</span> {stat.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Quick Actions */}
          <div>
            <h3 className="mb-4 text-xl font-semibold">Quick Actions</h3>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Card key={action.title} className="transition-shadow hover:shadow-lg">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <Icon className="h-8 w-8 text-purple-600" />
                        {action.badge && <Badge variant="secondary">{action.badge}</Badge>}
                      </div>
                      <CardTitle className="mt-4">{action.title}</CardTitle>
                      <CardDescription>{action.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Link href={action.href}>
                        <Button variant="outline" className="w-full" disabled>
                          View Details
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Jenkins Link Section */}
          <div className="mt-8">
            <Card>
              <CardHeader>
                <CardTitle>CI/CD Pipeline</CardTitle>
                <CardDescription>
                  Access Jenkins on local network for build and deployment management
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-gray-900">
                  <p className="mb-2">Jenkins is accessible on your local network:</p>
                  <a
                    href="http://192.168.3.206:8080"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-600 hover:underline font-mono"
                  >
                    http://192.168.3.206:8080
                  </a>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
