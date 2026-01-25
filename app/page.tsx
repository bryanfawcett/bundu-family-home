'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Area, AreaChart
} from 'recharts';
import {
  TrendingUp, TrendingDown, DollarSign, Activity, Menu, X, RefreshCw,
  Brain, Zap, Plus, Download, Upload, AlertCircle, Target, PieChart as PieIcon,
  BarChart3, Clock, Bell, Star, TrendingUpDown
} from 'lucide-react';
import { format, subDays, subMonths } from 'date-fns';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { StockDetailView } from '@/components/portfolio/stock-detail-view';
import { GrowthRecommendations } from '@/components/portfolio/growth-recommendations';
import { usePortfolioStore } from '@/lib/stores/portfolio-store';
import {
  calculateHoldings,
  calculatePortfolioMetrics,
  calculateSectorAllocation,
  calculateDiversificationScore
} from '@/lib/utils/portfolio-calculator';
import { getMultipleQuotes } from '@/lib/api/stocks';
import { Holding } from '@/lib/stores/portfolio-store';
import { legacyTransactions } from '@/data/legacy-transactions';
import { QUERY_CONFIG, CHART_COLORS, API_LIMITS } from '@/lib/config/constants';

export default function AIPortfolioManager() {
  const [selectedView, setSelectedView] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [timeRange, setTimeRange] = useState<'1D' | '1W' | '1M' | '3M' | '1Y' | 'ALL'>('1M');
  const [selectedStock, setSelectedStock] = useState<Holding | null>(null);

  const { transactions, importTransactions, lastUpdate, setLastUpdate } = usePortfolioStore();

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
    return Array.from(new Set(transactions.map(t => t.ticker)));
  }, [transactions]);

  // Fetch stock prices
  const { data: stockPrices = {}, refetch: refetchPrices, isLoading: pricesLoading } = useQuery({
    queryKey: ['stock-prices', tickers],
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white p-4">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              Bundu Family Portfolio
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Nyuchi Africa • Professional Portfolio Manager
              {lastUpdate && ` • Updated ${format(new Date(lastUpdate), 'HH:mm:ss')}`}
            </p>
          </div>
          <Button onClick={() => refetchPrices()} disabled={pricesLoading} size="sm">
            <RefreshCw className={`w-4 h-4 mr-2 ${pricesLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Portfolio Value</span>
              <DollarSign className="w-4 h-4 text-green-400" />
            </div>
            <p className="text-2xl font-bold text-green-400">${metrics.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <p className="text-xs text-slate-400 mt-1">{holdings.length} positions</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Total Return</span>
              {metrics.totalReturnPercent >= 0 ? <TrendingUp className="w-4 h-4 text-green-400" /> : <TrendingDown className="w-4 h-4 text-red-400" />}
            </div>
            <p className={`text-2xl font-bold ${metrics.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {metrics.totalReturnPercent >= 0 ? '+' : ''}{metrics.totalReturnPercent.toFixed(2)}%
            </p>
            <p className="text-xs text-slate-400 mt-1">${metrics.totalReturn.toFixed(2)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Unrealized P&L</span>
              <Activity className="w-4 h-4 text-blue-400" />
            </div>
            <p className={`text-2xl font-bold ${metrics.totalGain >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              ${metrics.totalGain.toFixed(2)}
            </p>
            <p className="text-xs text-slate-400 mt-1">{metrics.totalGainPercent.toFixed(2)}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Dividends</span>
              <TrendingUp className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-2xl font-bold text-purple-400">${metrics.totalDividends.toFixed(2)}</p>
            <p className="text-xs text-slate-400 mt-1">Passive income</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Diversification</span>
              <Target className="w-4 h-4 text-yellow-400" />
            </div>
            <p className={`text-2xl font-bold ${
              diversificationScore.score >= 75 ? 'text-green-400' :
              diversificationScore.score >= 60 ? 'text-yellow-400' : 'text-red-400'
            }`}>
              {diversificationScore.score}/100
            </p>
            <p className="text-xs text-slate-400 mt-1">{diversificationScore.message}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs>
        <TabsList className="mb-4">
          <TabsTrigger
            active={selectedView === 'dashboard'}
            onClick={() => setSelectedView('dashboard')}
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            Dashboard
          </TabsTrigger>
          <TabsTrigger
            active={selectedView === 'holdings'}
            onClick={() => setSelectedView('holdings')}
          >
            <PieIcon className="w-4 h-4 mr-2" />
            Holdings
          </TabsTrigger>
          <TabsTrigger
            active={selectedView === 'transactions'}
            onClick={() => setSelectedView('transactions')}
          >
            <Clock className="w-4 h-4 mr-2" />
            Transactions
          </TabsTrigger>
          <TabsTrigger
            active={selectedView === 'analytics'}
            onClick={() => setSelectedView('analytics')}
          >
            <TrendingUpDown className="w-4 h-4 mr-2" />
            Analytics
          </TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        {selectedView === 'dashboard' && (
          <TabsContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Sector Allocation Pie Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Sector Allocation</CardTitle>
                  <CardDescription>Breakdown by sector and asset class</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={sectorAllocation as any}
                        dataKey="value"
                        nameKey="sector"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={(props: any) => {
                          const sector = props.sector || props.payload?.sector;
                          const percent = props.percent || props.payload?.percent;
                          return sector && percent !== undefined ? `${sector} ${(percent).toFixed(0)}%` : '';
                        }}
                      >
                        {sectorAllocation.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Top Performers */}
              <Card>
                <CardHeader>
                  <CardTitle>Top Performers</CardTitle>
                  <CardDescription>Best performing assets by total return</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {holdings
                      .sort((a, b) => b.totalReturnPercent - a.totalReturnPercent)
                      .slice(0, 5)
                      .map((holding, idx) => (
                        <div
                          key={idx}
                          onClick={() => setSelectedStock(holding)}
                          className="flex justify-between items-center p-3 bg-white/5 rounded-lg hover:bg-blue-500/20 transition-colors cursor-pointer group"
                        >
                          <div>
                            <p className="font-bold text-blue-400 group-hover:text-blue-300">{holding.ticker}</p>
                            <p className="text-xs text-slate-400">
                              {holding.quantity.toFixed(2)} @ ${holding.currentPrice.toFixed(2)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className={`font-bold ${holding.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {holding.totalReturnPercent >= 0 ? '+' : ''}{holding.totalReturnPercent.toFixed(2)}%
                            </p>
                            <p className="text-xs text-slate-400">${holding.totalReturn.toFixed(2)}</p>
                          </div>
                        </div>
                      ))}
                  </div>
                </CardContent>
              </Card>

              {/* Diversification Analysis */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Diversification Analysis</CardTitle>
                  <CardDescription>Portfolio risk assessment and recommendations</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300">Diversification Score</span>
                      <Badge variant={
                        diversificationScore.score >= 75 ? 'success' :
                        diversificationScore.score >= 60 ? 'default' : 'destructive'
                      }>
                        {diversificationScore.score}/100 - {diversificationScore.message}
                      </Badge>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-3">
                      <div
                        className={`h-3 rounded-full ${
                          diversificationScore.score >= 75 ? 'bg-green-500' :
                          diversificationScore.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${diversificationScore.score}%` }}
                      />
                    </div>
                    {diversificationScore.suggestions.length > 0 && (
                      <div className="mt-4 space-y-2">
                        <p className="text-sm font-semibold text-slate-300">Suggestions:</p>
                        {diversificationScore.suggestions.map((suggestion, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-sm text-slate-400">
                            <AlertCircle className="w-4 h-4 mt-0.5 text-yellow-400 flex-shrink-0" />
                            <span>{suggestion}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}

        {/* Holdings Tab */}
        {selectedView === 'holdings' && (
          <TabsContent>
            <Card>
              <CardHeader>
                <CardTitle>Current Holdings</CardTitle>
                <CardDescription>All active positions in your portfolio</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white/20">
                        <th className="text-left py-3 px-4 text-sm font-semibold">Ticker</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Qty</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Avg Cost</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Current Price</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Market Value</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Gain/Loss</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Total Return</th>
                      </tr>
                    </thead>
                    <tbody>
                      {holdings.map((holding, idx) => (
                        <tr
                          key={idx}
                          onClick={() => setSelectedStock(holding)}
                          className="border-b border-white/10 hover:bg-blue-500/10 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-blue-400 group-hover:text-blue-300">{holding.ticker}</span>
                              <span className="text-xs text-slate-500 group-hover:text-slate-400">Click for details →</span>
                            </div>
                          </td>
                          <td className="text-right py-3 px-4 text-sm">{holding.quantity.toFixed(4)}</td>
                          <td className="text-right py-3 px-4 text-sm">${holding.avgCost.toFixed(2)}</td>
                          <td className="text-right py-3 px-4 text-sm font-semibold">${holding.currentPrice.toFixed(2)}</td>
                          <td className="text-right py-3 px-4 text-sm font-bold">${holding.marketValue.toFixed(2)}</td>
                          <td className={`text-right py-3 px-4 text-sm font-bold ${holding.unrealizedGainPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {holding.unrealizedGainPercent >= 0 ? '+' : ''}{holding.unrealizedGainPercent.toFixed(2)}%
                            <div className="text-xs">${holding.unrealizedGain.toFixed(2)}</div>
                          </td>
                          <td className={`text-right py-3 px-4 text-sm font-bold ${holding.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {holding.totalReturnPercent >= 0 ? '+' : ''}{holding.totalReturnPercent.toFixed(2)}%
                            <div className="text-xs">${holding.totalReturn.toFixed(2)}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Transactions Tab */}
        {selectedView === 'transactions' && (
          <TabsContent>
            <Card>
              <CardHeader>
                <CardTitle>Transaction History</CardTitle>
                <CardDescription>{transactions.length} total transactions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white/20">
                        <th className="text-left py-3 px-4 text-sm font-semibold">Date</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold">Type</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold">Ticker</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Quantity</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Price</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.slice().reverse().slice(0, API_LIMITS.MAX_TRANSACTIONS_DISPLAY).map((txn, idx) => (
                        <tr key={idx} className="border-b border-white/10 hover:bg-white/5 transition-colors">
                          <td className="py-3 px-4 text-sm">{format(new Date(txn.date), 'MMM dd, yyyy')}</td>
                          <td className="py-3 px-4">
                            <Badge variant={
                              txn.type === 'BUY' ? 'success' :
                              txn.type === 'SELL' ? 'destructive' :
                              txn.type === 'DIV' ? 'secondary' : 'default'
                            }>
                              {txn.type}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-sm font-semibold text-blue-400">{txn.ticker}</td>
                          <td className="text-right py-3 px-4 text-sm">{txn.quantity > 0 ? txn.quantity.toFixed(4) : '-'}</td>
                          <td className="text-right py-3 px-4 text-sm">{txn.price > 0 ? `$${txn.price.toFixed(2)}` : '-'}</td>
                          <td className="text-right py-3 px-4 text-sm font-semibold">${txn.amount.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Analytics Tab */}
        {selectedView === 'analytics' && (
          <TabsContent>
            <div className="grid grid-cols-1 gap-6">
              {/* Growth Recommendations - Top Priority */}
              <GrowthRecommendations
                holdings={holdings}
                sectorAllocation={sectorAllocation}
                totalValue={metrics.totalValue}
                totalGainPercent={metrics.totalGainPercent}
              />

              <Card>
                <CardHeader>
                  <CardTitle>Sector Breakdown</CardTitle>
                  <CardDescription>Detailed allocation by sector</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={sectorAllocation}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff20" />
                      <XAxis dataKey="sector" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155' }}
                        labelStyle={{ color: '#e2e8f0' }}
                      />
                      <Bar dataKey="value" fill="#3b82f6" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Asset Allocation</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {sectorAllocation.map((sector, idx) => (
                        <div key={idx} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="text-slate-300">{sector.sector}</span>
                            <span className="font-semibold">{sector.percent.toFixed(1)}%</span>
                          </div>
                          <div className="w-full bg-white/10 rounded-full h-2">
                            <div
                              className="h-2 rounded-full"
                              style={{
                                width: `${sector.percent}%`,
                                backgroundColor: CHART_COLORS[idx % CHART_COLORS.length]
                              }}
                            />
                          </div>
                          <div className="flex gap-1 flex-wrap">
                            {sector.tickers.map((ticker, tidx) => (
                              <Badge key={tidx} variant="outline" className="text-xs">
                                {ticker}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Portfolio Stats</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Total Invested</span>
                        <span className="font-semibold">${metrics.totalCost.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Current Value</span>
                        <span className="font-semibold text-green-400">${metrics.totalValue.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Unrealized Gain/Loss</span>
                        <span className={`font-semibold ${metrics.totalGain >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          ${metrics.totalGain.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Dividends Earned</span>
                        <span className="font-semibold text-purple-400">${metrics.totalDividends.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Total Return</span>
                        <span className={`font-semibold ${metrics.totalReturn >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          ${metrics.totalReturn.toFixed(2)} ({metrics.totalReturnPercent.toFixed(2)}%)
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-slate-300">Number of Positions</span>
                        <span className="font-semibold">{holdings.length}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        )}
      </Tabs>

      {/* Footer */}
      <div className="mt-12 text-center text-slate-400 text-sm">
        <p>Bundu Family Portfolio Manager • Built with Next.js + React Query + Zustand</p>
        <p className="mt-1">Nyuchi Africa • Zimbabwe 🇿🇼 • Real-time Market Data</p>
      </div>

      {/* Stock Detail Dialog */}
      <Dialog open={!!selectedStock}>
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
    </div>
  );
}
