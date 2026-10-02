"use client";

import React, { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  RefreshCw,
  Plus,
  Download,
  AlertCircle,
  Target,
  PieChart as PieIcon,
  BarChart3,
  Clock,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Menu,
  X,
} from "lucide-react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ComponentErrorBoundary } from "@/components/ui/component-error-boundary";
import { usePortfolioStore } from "@/lib/stores/portfolio-store";
import {
  calculateHoldings,
  calculatePortfolioMetrics,
  calculateSectorAllocation,
  calculateDiversificationScore,
  type SectorAllocation,
} from "@/lib/utils/portfolio-calculator";
import { getMultipleQuotes } from "@/lib/api/stocks";
import { Holding } from "@/lib/stores/portfolio-store";
import { legacyTransactions } from "@/data/legacy-transactions";
import { QUERY_CONFIG, CHART_COLORS } from "@/lib/config/constants";

// Lazy-load heavy components (only loaded when needed)
const StockDetailView = dynamic(
  () =>
    import("@/components/portfolio/stock-detail-view").then((m) => ({
      default: m.StockDetailView,
    })),
  { ssr: false },
);
const GrowthRecommendations = dynamic(
  () =>
    import("@/components/portfolio/growth-recommendations").then((m) => ({
      default: m.GrowthRecommendations,
    })),
  { ssr: false },
);
const AiAdvisor = dynamic(
  () =>
    import("@/components/portfolio/ai-advisor").then((m) => ({
      default: m.AiAdvisor,
    })),
  { ssr: false },
);

export default function EnterprisePortfolioDashboard() {
  const [selectedStock, setSelectedStock] = useState<Holding | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedView, setSelectedView] = useState("overview");

  const { transactions, importTransactions, lastUpdate, setLastUpdate } =
    usePortfolioStore();

  // Import legacy transactions on first load
  useEffect(() => {
    if (transactions.length === 0) {
      const formattedTransactions = legacyTransactions.map((txn, idx) => ({
        ...txn,
        id: `legacy_${idx}`,
      }));
      importTransactions(formattedTransactions);
    }
  }, [transactions, importTransactions]);

  // Get unique tickers
  const tickers = useMemo(() => {
    return Array.from(new Set(transactions.map((t) => t.ticker)));
  }, [transactions]);

  // Fetch stock prices
  const {
    data: stockPrices = {},
    refetch: refetchPrices,
    isLoading: pricesLoading,
  } = useQuery({
    queryKey: ["stock-prices", tickers],
    queryFn: async () => {
      const prices = await getMultipleQuotes(tickers);
      const priceMap: Record<string, number> = {};
      Object.entries(prices).forEach(([ticker, quote]) => {
        priceMap[ticker] = quote.price;
      });
      setLastUpdate(new Date().toISOString());
      return priceMap;
    },
    enabled: tickers.length > 0,
    refetchInterval: QUERY_CONFIG.REFETCH_INTERVAL_MS,
    staleTime: QUERY_CONFIG.STALE_TIME_MS,
  });

  // Calculate holdings and metrics
  const holdings = useMemo(() => {
    return calculateHoldings(transactions, stockPrices);
  }, [transactions, stockPrices]);

  const metrics = useMemo(() => {
    return calculatePortfolioMetrics(holdings);
  }, [holdings]);

  const sectorAllocation = useMemo(() => {
    return calculateSectorAllocation(holdings);
  }, [holdings]);

  const diversificationScore = useMemo(() => {
    return calculateDiversificationScore(holdings);
  }, [holdings]);

  // Calculate portfolio performance over time (mock data for now)
  const performanceData = useMemo(() => {
    const data = [];
    const now = new Date();
    const baseValue = metrics.totalCost;
    const currentValue = metrics.totalValue;

    for (let i = 30; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const progress = 1 - i / 30;
      const value = baseValue + (currentValue - baseValue) * progress;
      data.push({
        date: format(date, "MMM dd"),
        value: value,
      });
    }
    return data;
  }, [metrics]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
        fixed top-0 left-0 h-full w-64 bg-white border-r border-slate-200 z-50
        transform transition-transform duration-200 ease-in-out
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
      `}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Bundu</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Portfolio Manager
                </p>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-2 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1">
            <button
              onClick={() => setSelectedView("overview")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                selectedView === "overview"
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Wallet className="w-5 h-5" />
              Overview
            </button>
            <button
              onClick={() => setSelectedView("holdings")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                selectedView === "holdings"
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <PieIcon className="w-5 h-5" />
              Holdings
            </button>
            <button
              onClick={() => setSelectedView("activity")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                selectedView === "activity"
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Clock className="w-5 h-5" />
              Activity
            </button>
            <button
              onClick={() => setSelectedView("analytics")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                selectedView === "analytics"
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              Analytics
            </button>
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-slate-200">
            <div className="px-4 py-3 bg-slate-50 rounded-lg">
              <p className="text-xs font-medium text-slate-900">
                Nyuchi Africa
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Zimbabwe 🇿🇼</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-200">
          <div className="px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 hover:bg-slate-100 rounded-lg"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {selectedView === "overview" && "Portfolio Overview"}
                    {selectedView === "holdings" && "Holdings"}
                    {selectedView === "activity" && "Activity"}
                    {selectedView === "analytics" && "Analytics"}
                  </h2>
                  {lastUpdate && (
                    <p className="text-sm text-slate-500 mt-0.5">
                      Last updated {format(new Date(lastUpdate), "HH:mm:ss")}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  onClick={() => refetchPrices()}
                  disabled={pricesLoading}
                  variant="outline"
                  size="sm"
                  className="hidden sm:flex"
                >
                  <RefreshCw
                    className={`w-4 h-4 mr-2 ${pricesLoading ? "animate-spin" : ""}`}
                  />
                  Refresh
                </Button>
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Transaction
                </Button>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="px-4 sm:px-6 lg:px-8 py-6">
          {selectedView === "overview" && (
            <div className="space-y-6">
              {/* Key Metrics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Portfolio Value */}
                <Card className="border-slate-200 hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-slate-600">
                        Portfolio Value
                      </p>
                      <div className="p-2 bg-blue-50 rounded-lg">
                        <DollarSign className="w-4 h-4 text-blue-600" />
                      </div>
                    </div>
                    <p className="text-3xl font-bold text-slate-900">
                      $
                      {metrics.totalValue.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      {holdings.length} positions
                    </p>
                  </CardContent>
                </Card>

                {/* Total Return */}
                <Card className="border-slate-200 hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-slate-600">
                        Total Return
                      </p>
                      <div
                        className={`p-2 rounded-lg ${metrics.totalReturnPercent >= 0 ? "bg-green-50" : "bg-red-50"}`}
                      >
                        {metrics.totalReturnPercent >= 0 ? (
                          <ArrowUpRight className="w-4 h-4 text-green-600" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4 text-red-600" />
                        )}
                      </div>
                    </div>
                    <p
                      className={`text-3xl font-bold ${metrics.totalReturnPercent >= 0 ? "text-green-600" : "text-red-600"}`}
                    >
                      {metrics.totalReturnPercent >= 0 ? "+" : ""}
                      {metrics.totalReturnPercent.toFixed(2)}%
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      $
                      {Math.abs(metrics.totalReturn).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                  </CardContent>
                </Card>

                {/* Day's Change */}
                <Card className="border-slate-200 hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-slate-600">
                        Unrealized P&L
                      </p>
                      <div
                        className={`p-2 rounded-lg ${metrics.totalGain >= 0 ? "bg-green-50" : "bg-red-50"}`}
                      >
                        <Activity
                          className={`w-4 h-4 ${metrics.totalGain >= 0 ? "text-green-600" : "text-red-600"}`}
                        />
                      </div>
                    </div>
                    <p
                      className={`text-3xl font-bold ${metrics.totalGain >= 0 ? "text-green-600" : "text-red-600"}`}
                    >
                      $
                      {Math.abs(metrics.totalGain).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      {metrics.totalGainPercent.toFixed(2)}%
                    </p>
                  </CardContent>
                </Card>

                {/* Dividends */}
                <Card className="border-slate-200 hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-slate-600">
                        Dividends
                      </p>
                      <div className="p-2 bg-purple-50 rounded-lg">
                        <TrendingUp className="w-4 h-4 text-purple-600" />
                      </div>
                    </div>
                    <p className="text-3xl font-bold text-slate-900">
                      $
                      {metrics.totalDividends.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      Passive income
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Portfolio Performance Chart */}
              <ComponentErrorBoundary name="Performance Chart">
                <Card className="border-slate-200">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-slate-900">
                          Portfolio Performance
                        </CardTitle>
                        <CardDescription>
                          30-day performance trend
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="outline" className="text-xs">
                          1M
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          3M
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          1Y
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          ALL
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <AreaChart data={performanceData}>
                        <defs>
                          <linearGradient
                            id="colorValue"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#3b82f6"
                              stopOpacity={0.3}
                            />
                            <stop
                              offset="95%"
                              stopColor="#3b82f6"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e2e8f0"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="date"
                          stroke="#64748b"
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#64748b"
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value) =>
                            `$${(value / 1000).toFixed(0)}k`
                          }
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#fff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "8px",
                            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                          }}
                          labelStyle={{ color: "#0f172a", fontWeight: 600 }}
                          formatter={(value: number | undefined) => [
                            `$${(value ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                            "Value",
                          ]}
                        />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          fill="url(#colorValue)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </ComponentErrorBoundary>

              {/* Holdings and Analytics Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Holdings */}
                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle className="text-slate-900">
                      Top Holdings
                    </CardTitle>
                    <CardDescription>Your largest positions</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {holdings
                        .sort((a, b) => b.marketValue - a.marketValue)
                        .slice(0, 5)
                        .map((holding, idx) => (
                          <div
                            key={idx}
                            onClick={() => setSelectedStock(holding)}
                            className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                                <span className="text-sm font-bold text-blue-600">
                                  {holding.ticker.slice(0, 2)}
                                </span>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                                  {holding.ticker}
                                </p>
                                <p className="text-sm text-slate-500">
                                  {holding.quantity.toFixed(2)} shares
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-slate-900">
                                $
                                {holding.marketValue.toLocaleString("en-US", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </p>
                              <p
                                className={`text-sm font-medium ${holding.totalReturnPercent >= 0 ? "text-green-600" : "text-red-600"}`}
                              >
                                {holding.totalReturnPercent >= 0 ? "+" : ""}
                                {holding.totalReturnPercent.toFixed(2)}%
                              </p>
                            </div>
                          </div>
                        ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Sector Allocation */}
                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle className="text-slate-900">Allocation</CardTitle>
                    <CardDescription>
                      Portfolio distribution by sector
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {sectorAllocation.slice(0, 6).map((sector, idx) => (
                        <div key={idx}>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-slate-700">
                              {sector.sector}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {sector.percent.toFixed(1)}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2">
                            <div
                              className="h-2 rounded-full transition-all duration-500"
                              style={{
                                width: `${sector.percent}%`,
                                backgroundColor:
                                  CHART_COLORS[idx % CHART_COLORS.length],
                              }}
                            />
                          </div>
                          <div className="flex gap-1 flex-wrap mt-2">
                            {sector.tickers.slice(0, 3).map((ticker, tidx) => (
                              <Badge
                                key={tidx}
                                variant="outline"
                                className="text-xs"
                              >
                                {ticker}
                              </Badge>
                            ))}
                            {sector.tickers.length > 3 && (
                              <Badge variant="outline" className="text-xs">
                                +{sector.tickers.length - 3}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Diversification Score */}
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-slate-900">
                    Portfolio Health
                  </CardTitle>
                  <CardDescription>
                    Diversification and risk assessment
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-600">
                          Diversification Score
                        </p>
                        <p className="text-2xl font-bold text-slate-900 mt-1">
                          {diversificationScore.score}/100
                        </p>
                      </div>
                      <Badge
                        variant={
                          diversificationScore.score >= 75
                            ? "default"
                            : diversificationScore.score >= 60
                              ? "secondary"
                              : "destructive"
                        }
                        className="text-sm px-3 py-1"
                      >
                        {diversificationScore.message}
                      </Badge>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3">
                      <div
                        className={`h-3 rounded-full transition-all duration-500 ${
                          diversificationScore.score >= 75
                            ? "bg-green-500"
                            : diversificationScore.score >= 60
                              ? "bg-yellow-500"
                              : "bg-red-500"
                        }`}
                        style={{ width: `${diversificationScore.score}%` }}
                      />
                    </div>
                    {diversificationScore.suggestions.length > 0 && (
                      <div className="mt-6 space-y-3">
                        <p className="text-sm font-semibold text-slate-700">
                          Recommendations
                        </p>
                        {diversificationScore.suggestions.map(
                          (suggestion, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg"
                            >
                              <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                              <p className="text-sm text-slate-700">
                                {suggestion}
                              </p>
                            </div>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Growth Recommendations */}
              <ComponentErrorBoundary name="Growth Recommendations">
                <GrowthRecommendations
                  holdings={holdings}
                  sectorAllocation={sectorAllocation}
                  metrics={metrics}
                  totalValue={metrics.totalValue}
                  totalGainPercent={metrics.totalGainPercent}
                />
              </ComponentErrorBoundary>
            </div>
          )}

          {selectedView === "holdings" && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-slate-900">All Holdings</CardTitle>
                <CardDescription>
                  {holdings.length} active positions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">
                          Asset
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-slate-700">
                          Quantity
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-slate-700">
                          Avg Cost
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-slate-700">
                          Price
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-slate-700">
                          Value
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-slate-700">
                          Return
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {holdings.map((holding, idx) => (
                        <tr
                          key={idx}
                          onClick={() => setSelectedStock(holding)}
                          className="border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                                <span className="text-xs font-bold text-blue-600">
                                  {holding.ticker.slice(0, 2)}
                                </span>
                              </div>
                              <span className="font-semibold text-slate-900">
                                {holding.ticker}
                              </span>
                            </div>
                          </td>
                          <td className="text-right py-4 px-4 text-sm text-slate-600">
                            {holding.quantity.toFixed(4)}
                          </td>
                          <td className="text-right py-4 px-4 text-sm text-slate-600">
                            ${holding.avgCost.toFixed(2)}
                          </td>
                          <td className="text-right py-4 px-4 text-sm font-semibold text-slate-900">
                            ${holding.currentPrice.toFixed(2)}
                          </td>
                          <td className="text-right py-4 px-4 text-sm font-semibold text-slate-900">
                            $
                            {holding.marketValue.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td
                            className={`text-right py-4 px-4 text-sm font-semibold ${holding.totalReturnPercent >= 0 ? "text-green-600" : "text-red-600"}`}
                          >
                            {holding.totalReturnPercent >= 0 ? "+" : ""}
                            {holding.totalReturnPercent.toFixed(2)}%
                            <div className="text-xs mt-1">
                              $
                              {Math.abs(holding.totalReturn).toLocaleString(
                                "en-US",
                                {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                },
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {selectedView === "activity" && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-slate-900">
                  Recent Activity
                </CardTitle>
                <CardDescription>
                  {transactions.length} total transactions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {transactions
                    .slice()
                    .reverse()
                    .slice(0, 20)
                    .map((txn, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-4 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center ${
                              txn.type === "BUY"
                                ? "bg-green-100"
                                : txn.type === "SELL"
                                  ? "bg-red-100"
                                  : "bg-blue-100"
                            }`}
                          >
                            {txn.type === "BUY" ? (
                              <ArrowUpRight className="w-5 h-5 text-green-600" />
                            ) : txn.type === "SELL" ? (
                              <ArrowDownRight className="w-5 h-5 text-red-600" />
                            ) : (
                              <DollarSign className="w-5 h-5 text-blue-600" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {txn.ticker}
                            </p>
                            <p className="text-sm text-slate-500">
                              {format(new Date(txn.date), "MMM dd, yyyy")}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge
                            variant={
                              txn.type === "BUY"
                                ? "default"
                                : txn.type === "SELL"
                                  ? "destructive"
                                  : "secondary"
                            }
                            className="mb-1"
                          >
                            {txn.type}
                          </Badge>
                          <p className="text-sm font-semibold text-slate-900">
                            $
                            {txn.amount.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </p>
                          {txn.quantity > 0 && (
                            <p className="text-xs text-slate-500">
                              {txn.quantity.toFixed(4)} @ $
                              {txn.price.toFixed(2)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}

          {selectedView === "analytics" && (
            <div className="space-y-6">
              {/* Sector Performance */}
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-slate-900">
                    Sector Performance
                  </CardTitle>
                  <CardDescription>Breakdown by sector</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={sectorAllocation}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#e2e8f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="sector"
                        stroke="#64748b"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#64748b"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#fff",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                        }}
                      />
                      <Bar
                        dataKey="value"
                        fill="#3b82f6"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Portfolio Stats */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle className="text-slate-900">
                      Portfolio Statistics
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between py-3 border-b border-slate-100">
                        <span className="text-sm text-slate-600">
                          Total Invested
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          $
                          {metrics.totalCost.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between py-3 border-b border-slate-100">
                        <span className="text-sm text-slate-600">
                          Current Value
                        </span>
                        <span className="text-sm font-semibold text-green-600">
                          $
                          {metrics.totalValue.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between py-3 border-b border-slate-100">
                        <span className="text-sm text-slate-600">
                          Unrealized Gain/Loss
                        </span>
                        <span
                          className={`text-sm font-semibold ${metrics.totalGain >= 0 ? "text-green-600" : "text-red-600"}`}
                        >
                          $
                          {Math.abs(metrics.totalGain).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between py-3 border-b border-slate-100">
                        <span className="text-sm text-slate-600">
                          Dividends Earned
                        </span>
                        <span className="text-sm font-semibold text-purple-600">
                          $
                          {metrics.totalDividends.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between py-3">
                        <span className="text-sm text-slate-600">
                          Number of Positions
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {holdings.length}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle className="text-slate-900">
                      Asset Distribution
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={
                            sectorAllocation as unknown as readonly Record<
                              string,
                              unknown
                            >[]
                          }
                          dataKey="value"
                          nameKey="sector"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label={({
                            sector,
                            percent,
                          }: {
                            sector?: string;
                            percent?: number;
                          }) => `${sector ?? ""} ${(percent ?? 0).toFixed(0)}%`}
                          labelLine={false}
                        >
                          {sectorAllocation.map((_, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={CHART_COLORS[index % CHART_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Stock Detail Dialog */}
      <Dialog open={!!selectedStock} onClose={() => setSelectedStock(null)}>
        <DialogContent>
          {selectedStock && (
            <StockDetailView
              holding={selectedStock}
              transactions={transactions}
              onClose={() => setSelectedStock(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* AI Advisor Chat */}
      <ComponentErrorBoundary name="AI Advisor">
        <AiAdvisor
          holdings={holdings}
          metrics={metrics}
          sectorAllocation={sectorAllocation}
        />
      </ComponentErrorBoundary>
    </div>
  );
}
