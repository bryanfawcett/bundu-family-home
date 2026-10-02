"use client";

import Image from "next/image";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users,
  Settings,
  BarChart3,
  Package,
  FileText,
  Shield,
  Activity,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { StickyHeader } from "@/components/layout/sticky-header";
import { getNavItems } from "@/lib/data/navigation";
import { adminStats } from "@/lib/data/content";
import { siteConfig } from "@/lib/data/site";

const iconMap: Record<string, LucideIcon> = {
  Users,
  Settings,
  BarChart3,
  Package,
  FileText,
  Shield,
  Activity,
  TrendingUp,
};

const quickActions = getNavItems("admin");

export default function AdminDashboard() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-page-light">
      {/* Header */}
      <StickyHeader>
        <div className="flex items-center gap-4">
          <Image
            src="/logo.png"
            alt={siteConfig.name}
            width={28}
            height={28}
            className="rounded-lg"
          />
          <h1 className="text-2xl font-bold">{siteConfig.name} Admin</h1>
        </div>
        <div className="flex items-center gap-4">
          <Badge variant="default">Admin</Badge>
          <Link href="/settings">
            <Button variant="outline">
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="outline">Back to Portfolio</Button>
          </Link>
        </div>
      </StickyHeader>

      {/* Main Content */}
      <main className="flex-1">
        <div className="container py-8">
          {/* Welcome Section */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
            <p className="text-gray-900">
              Welcome to the {siteConfig.name} administration dashboard
            </p>
          </div>

          {/* Stats Grid */}
          <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {adminStats.map((stat) => {
              const Icon = iconMap[stat.icon] || Activity;
              return (
                <Card key={stat.name}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      {stat.name}
                    </CardTitle>
                    <Icon className="h-4 w-4 text-gray-900" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stat.value}</div>
                    <p className="text-xs text-gray-900">
                      <span className="text-green-600">{stat.change}</span>{" "}
                      {stat.description}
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
                const Icon = iconMap[action.icon || ""] || Settings;
                return (
                  <Card
                    key={action.label}
                    className="transition-shadow hover:shadow-lg"
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <Icon className="h-8 w-8 text-purple-600" />
                        {action.badge && (
                          <Badge variant="secondary">{action.badge}</Badge>
                        )}
                      </div>
                      <CardTitle className="mt-4">{action.label}</CardTitle>
                      <CardDescription>
                        Manage {action.label.toLowerCase()}
                      </CardDescription>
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

          {/* Deployment Section */}
          <div className="mt-8">
            <Card>
              <CardHeader>
                <CardTitle>Deployment</CardTitle>
                <CardDescription>
                  Deployed on Vercel — auto-deploys from GitHub on push to main
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-gray-900">
                  <p className="mb-2">Production:</p>
                  <a
                    href={siteConfig.links.home}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-600 hover:underline font-mono"
                  >
                    {siteConfig.links.home}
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
