"use client";

import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
  Scatter,
  ComposedChart,
  Area,
} from "recharts";
import { format } from "date-fns";
import {
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  DollarSign,
  Activity,
  Brain,
  AlertTriangle,
  CheckCircle,
  Zap,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  getHistoricalPrices,
  calculateTechnicalIndicators,
} from "@/lib/api/stocks";
import { Transaction, Holding } from "@/lib/stores/portfolio-store";
import { QUERY_CONFIG } from "@/lib/config/constants";

interface StockDetailViewProps {
  holding: Holding;
  transactions: Transaction[];
  onClose: () => void;
}

interface ChartDataPoint {
  date: string;
  price: number;
  transaction?: {
    type: "BUY" | "SELL" | "DIV";
    quantity: number;
    amount: number;
    price: number;
  };
}

interface ScatterShapeProps {
  cx?: number;
  cy?: number;
  payload?: ChartDataPoint;
}

function StockChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartDataPoint }>;
}) {
  if (!active || !payload || !payload[0]) return null;

  const data = payload[0].payload;
  const txn = data.transaction;

  return (
    <div className="rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <p className="font-medium text-muted-foreground">
        {format(new Date(data.date), "MMM dd, yyyy")}
      </p>
      <p className="text-lg font-bold text-foreground">
        ${data.price.toFixed(2)}
      </p>

      {txn && (
        <div className="mt-2 border-t border-border pt-2">
          <Badge
            variant={
              txn.type === "BUY"
                ? "success"
                : txn.type === "SELL"
                  ? "destructive"
                  : "secondary"
            }
            className="mb-1"
          >
            {txn.type}
          </Badge>
          <p className="text-muted-foreground">
            Qty: {txn.quantity.toFixed(4)}
          </p>
          <p className="text-muted-foreground">
            Price: ${txn.price.toFixed(2)}
          </p>
          <p className="font-semibold text-foreground">
            Total: ${txn.amount.toFixed(2)}
          </p>
        </div>
      )}
    </div>
  );
}

export function StockDetailView({
  holding,
  transactions,
  onClose,
}: StockDetailViewProps) {
  // Filter transactions for this stock
  const stockTransactions = useMemo(() => {
    return transactions
      .filter((t) => t.ticker === holding.ticker)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [transactions, holding.ticker]);

  // Fetch historical prices
  const { data: historicalData = [], isLoading } = useQuery({
    queryKey: ["historical-prices", holding.ticker],
    queryFn: () => getHistoricalPrices(holding.ticker, "1y"),
    staleTime: QUERY_CONFIG.HISTORICAL_STALE_TIME_MS,
  });

  // Combine historical prices with transactions
  const chartData: ChartDataPoint[] = useMemo(() => {
    const data: ChartDataPoint[] = historicalData.map((h) => ({
      date: h.date,
      price: h.close,
    }));

    // Add transaction markers
    stockTransactions.forEach((txn) => {
      const txnDate = txn.date.split("T")[0];
      const dataPoint = data.find((d) => d.date === txnDate);

      if (dataPoint && txn.type !== "SPLIT") {
        dataPoint.transaction = {
          type: txn.type as "BUY" | "SELL" | "DIV",
          quantity: txn.quantity,
          amount: txn.amount,
          price: txn.price,
        };
      }
    });

    return data;
  }, [historicalData, stockTransactions]);

  // Calculate enhanced technical indicators
  const technicals = useMemo(() => {
    return calculateTechnicalIndicators(historicalData);
  }, [historicalData]);

  // Calculate AI signals with enhanced technical analysis
  const aiSignal = useMemo(() => {
    if (chartData.length < 50) return null;

    const currentPrice = holding.currentPrice;
    const avgCost = holding.avgCost;
    const gainPercent = holding.unrealizedGainPercent;

    // Use enhanced technical indicators if available
    let sma30: number, sma50: number, sma200: number | undefined;
    if (technicals) {
      sma30 = technicals.sma20; // Use SMA20 as proxy for SMA30
      sma50 = technicals.sma50;
      sma200 = technicals.sma200;
    } else {
      // Fallback to basic calculation
      const last30Days = chartData.slice(-30);
      sma30 =
        last30Days.reduce((sum, d) => sum + d.price, 0) / last30Days.length;
      const last50Days = chartData.slice(-50);
      sma50 =
        last50Days.reduce((sum, d) => sum + d.price, 0) / last50Days.length;
    }

    // Price momentum
    const last30Days = chartData.slice(-30);
    const priceChange30d =
      ((currentPrice - last30Days[0].price) / last30Days[0].price) * 100;

    // Use technical indicators signal if available
    if (technicals?.signal && technicals?.strength) {
      const reasons: string[] = [];

      // Add context-specific reasons
      if (technicals.signal === "BUY") {
        if (
          currentPrice > technicals.sma20 &&
          technicals.sma20 > technicals.sma50
        ) {
          reasons.push("Price above SMA20 and SMA50 (bullish trend)");
        }
        if (technicals.rsi && technicals.rsi < 30) {
          reasons.push(`RSI indicates oversold (${technicals.rsi.toFixed(1)})`);
        }
        if (gainPercent < -10) {
          reasons.push(
            "Trading below your cost basis - potential accumulation opportunity",
          );
        }
        if (priceChange30d > 5) {
          reasons.push(
            `Strong upward momentum (+${priceChange30d.toFixed(1)}% in 30d)`,
          );
        }
      } else if (technicals.signal === "SELL") {
        if (
          currentPrice < technicals.sma20 &&
          technicals.sma20 < technicals.sma50
        ) {
          reasons.push("Price below SMA20 and SMA50 (bearish trend)");
        }
        if (technicals.rsi && technicals.rsi > 70) {
          reasons.push(
            `RSI indicates overbought (${technicals.rsi.toFixed(1)})`,
          );
        }
        if (gainPercent > 50) {
          reasons.push(
            `Large unrealized gain (+${gainPercent.toFixed(1)}%) - consider profit taking`,
          );
        }
        if (priceChange30d < -5) {
          reasons.push(
            `Downward momentum (${priceChange30d.toFixed(1)}% in 30d)`,
          );
        }
      } else {
        reasons.push("Market consolidating - wait for clearer signal");
      }

      return {
        signal: technicals.signal,
        confidence: technicals.strength,
        reasons:
          reasons.length > 0
            ? reasons
            : ["Technical indicators suggest holding current position"],
        sma30: technicals.sma20,
        sma50: technicals.sma50,
        sma200: technicals.sma200,
        rsi: technicals.rsi,
        priceChange30d,
        enhanced: true,
      };
    }

    // Fallback to basic signal generation
    let signal: "BUY" | "SELL" | "HOLD" = "HOLD";
    let confidence = 0;
    let reasons: string[] = [];

    // Buy signals
    if (currentPrice > sma30 && sma30 > sma50) {
      signal = "BUY";
      confidence += 30;
      reasons.push("Price above both moving averages (bullish trend)");
    }
    if (priceChange30d > 5) {
      if (signal === "BUY") confidence += 20;
      reasons.push(
        `Strong upward momentum (+${priceChange30d.toFixed(1)}% in 30 days)`,
      );
    }
    if (gainPercent < -10) {
      signal = "BUY";
      confidence += 25;
      reasons.push("Currently undervalued relative to your cost basis");
    }

    // Sell signals
    if (currentPrice < sma30 && sma30 < sma50) {
      signal = "SELL";
      confidence = 30;
      reasons = ["Price below both moving averages (bearish trend)"];
    }
    if (priceChange30d < -5) {
      if (signal === "SELL") confidence += 20;
      reasons.push(
        `Downward momentum (${priceChange30d.toFixed(1)}% in 30 days)`,
      );
    }
    if (gainPercent > 50) {
      signal = "SELL";
      confidence += 20;
      reasons.push(`Take profits (+${gainPercent.toFixed(1)}% gain)`);
    }

    return {
      signal,
      confidence: Math.min(confidence, 100),
      reasons,
      sma30,
      sma50,
      sma200,
      priceChange30d,
      enhanced: false,
    };
  }, [chartData, holding, technicals, historicalData]);

  // Transaction stats
  const stats = useMemo(() => {
    const buys = stockTransactions.filter((t) => t.type === "BUY");
    const sells = stockTransactions.filter((t) => t.type === "SELL");
    const divs = stockTransactions.filter((t) => t.type === "DIV");

    return {
      totalBuys: buys.length,
      totalSells: sells.length,
      totalDividends: divs.reduce((sum, d) => sum + d.amount, 0),
      firstPurchase: buys[0]?.date,
      lastActivity: stockTransactions[stockTransactions.length - 1]?.date,
    };
  }, [stockTransactions]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-3xl font-bold text-blue-400">
              {holding.ticker}
            </h2>
            <Badge
              variant={
                holding.unrealizedGainPercent >= 0 ? "success" : "destructive"
              }
              className="text-lg px-3 py-1"
            >
              {holding.unrealizedGainPercent >= 0 ? "+" : ""}
              {holding.unrealizedGainPercent.toFixed(2)}%
            </Badge>
          </div>
          <p className="text-slate-400">
            {stats.totalBuys} buys • {stats.totalSells} sells • $
            {stats.totalDividends.toFixed(2)} dividends
          </p>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white transition-colors text-2xl"
        >
          ×
        </button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400 mb-1">Current Price</div>
            <div className="text-2xl font-bold text-white">
              ${holding.currentPrice.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400 mb-1">Avg Cost</div>
            <div className="text-2xl font-bold text-slate-300">
              ${holding.avgCost.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400 mb-1">Market Value</div>
            <div className="text-2xl font-bold text-green-400">
              ${holding.marketValue.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-400 mb-1">Total Return</div>
            <div
              className={`text-2xl font-bold ${holding.totalReturn >= 0 ? "text-green-400" : "text-red-400"}`}
            >
              ${holding.totalReturn.toFixed(2)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Signal */}
      {aiSignal && (
        <Card
          className={`border-2 ${
            aiSignal.signal === "BUY"
              ? "border-green-500/50 bg-green-500/5"
              : aiSignal.signal === "SELL"
                ? "border-red-500/50 bg-red-500/5"
                : "border-yellow-500/50 bg-yellow-500/5"
          }`}
        >
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Brain
                  className={`w-8 h-8 ${
                    aiSignal.signal === "BUY"
                      ? "text-green-400"
                      : aiSignal.signal === "SELL"
                        ? "text-red-400"
                        : "text-yellow-400"
                  }`}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-xl">AI Trading Signal</CardTitle>
                    {aiSignal.enhanced && (
                      <Badge variant="secondary" className="text-xs">
                        <Zap className="w-3 h-3 mr-1" />
                        Enhanced
                      </Badge>
                    )}
                  </div>
                  <CardDescription>
                    {aiSignal.enhanced
                      ? "Advanced technical indicators with RSI & MACD"
                      : "Based on moving averages and your position"}
                  </CardDescription>
                </div>
              </div>
              <div className="text-right">
                <div
                  className={`text-3xl font-bold ${
                    aiSignal.signal === "BUY"
                      ? "text-green-400"
                      : aiSignal.signal === "SELL"
                        ? "text-red-400"
                        : "text-yellow-400"
                  }`}
                >
                  {aiSignal.signal}
                </div>
                <div className="text-sm text-slate-400">
                  {aiSignal.confidence}% confidence
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {aiSignal.reasons.map((reason, idx) => (
                <div key={idx} className="flex items-start gap-2 text-sm">
                  {aiSignal.signal === "BUY" ? (
                    <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                  ) : aiSignal.signal === "SELL" ? (
                    <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                  ) : (
                    <Activity className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                  )}
                  <span className="text-slate-300">{reason}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-slate-400">SMA 30:</span>
                <span className="ml-2 font-semibold text-white">
                  ${aiSignal.sma30.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-400">SMA 50:</span>
                <span className="ml-2 font-semibold text-white">
                  ${aiSignal.sma50.toFixed(2)}
                </span>
              </div>
              {aiSignal.sma200 && (
                <div>
                  <span className="text-slate-400">SMA 200:</span>
                  <span className="ml-2 font-semibold text-white">
                    ${aiSignal.sma200.toFixed(2)}
                  </span>
                </div>
              )}
              {aiSignal.rsi && (
                <div>
                  <span className="text-slate-400">RSI:</span>
                  <span
                    className={`ml-2 font-semibold ${
                      aiSignal.rsi < 30
                        ? "text-green-400"
                        : aiSignal.rsi > 70
                          ? "text-red-400"
                          : "text-white"
                    }`}
                  >
                    {aiSignal.rsi.toFixed(1)}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Price Chart with Transaction Markers */}
      <Card>
        <CardHeader>
          <CardTitle>Price History & Your Transactions</CardTitle>
          <CardDescription>1-year chart with buy/sell markers</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-96 flex items-center justify-center">
              <div className="text-slate-400">Loading chart data...</div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart data={chartData}>
                <defs>
                  <linearGradient
                    id="priceGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis
                  dataKey="date"
                  stroke="#94a3b8"
                  tickFormatter={(date) => format(new Date(date), "MMM yy")}
                />
                <YAxis
                  stroke="#94a3b8"
                  domain={["auto", "auto"]}
                  tickFormatter={(value) => `$${value.toFixed(0)}`}
                />
                <ChartTooltip content={<StockChartTooltip />} />

                {/* Average cost line */}
                <ReferenceLine
                  y={holding.avgCost}
                  stroke="#fbbf24"
                  strokeDasharray="5 5"
                  label={{
                    value: "Your Avg Cost",
                    fill: "#fbbf24",
                    fontSize: 12,
                  }}
                />

                {/* Moving averages */}
                {aiSignal && (
                  <>
                    <ReferenceLine
                      y={aiSignal.sma30}
                      stroke="#10b981"
                      strokeDasharray="3 3"
                      strokeOpacity={0.5}
                      label={{
                        value: "SMA30",
                        fill: "#10b981",
                        fontSize: 10,
                        position: "right",
                      }}
                    />
                    <ReferenceLine
                      y={aiSignal.sma50}
                      stroke="#ef4444"
                      strokeDasharray="3 3"
                      strokeOpacity={0.5}
                      label={{
                        value: "SMA50",
                        fill: "#ef4444",
                        fontSize: 10,
                        position: "right",
                      }}
                    />
                    {aiSignal.sma200 && (
                      <ReferenceLine
                        y={aiSignal.sma200}
                        stroke="#8b5cf6"
                        strokeDasharray="5 5"
                        strokeOpacity={0.4}
                        label={{
                          value: "SMA200",
                          fill: "#8b5cf6",
                          fontSize: 10,
                          position: "right",
                        }}
                      />
                    )}
                  </>
                )}

                {/* Price area */}
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#priceGradient)"
                />

                {/* Transaction markers */}
                <Scatter
                  dataKey={(entry: ChartDataPoint) =>
                    entry.transaction ? entry.price : null
                  }
                  fill="#22c55e"
                  shape={(props: ScatterShapeProps) => {
                    const { cx = 0, cy = 0, payload } = props;
                    if (!payload?.transaction) return <></>;

                    const txn = payload.transaction;
                    const color =
                      txn.type === "BUY"
                        ? "#22c55e"
                        : txn.type === "SELL"
                          ? "#ef4444"
                          : "#a855f7";

                    return (
                      <g>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={8}
                          fill={color}
                          stroke="#fff"
                          strokeWidth={2}
                        />
                        {txn.type === "BUY" && (
                          <text
                            x={cx}
                            y={cy + 20}
                            textAnchor="middle"
                            fill={color}
                            fontSize={10}
                            fontWeight="bold"
                          >
                            BUY
                          </text>
                        )}
                        {txn.type === "SELL" && (
                          <text
                            x={cx}
                            y={cy + 20}
                            textAnchor="middle"
                            fill={color}
                            fontSize={10}
                            fontWeight="bold"
                          >
                            SELL
                          </text>
                        )}
                      </g>
                    );
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Transaction History */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>
            {stockTransactions.length} transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {stockTransactions.map((txn, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Badge
                    variant={
                      txn.type === "BUY"
                        ? "success"
                        : txn.type === "SELL"
                          ? "destructive"
                          : txn.type === "DIV"
                            ? "secondary"
                            : "default"
                    }
                  >
                    {txn.type}
                  </Badge>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {format(new Date(txn.date), "MMM dd, yyyy")}
                    </div>
                    {txn.quantity > 0 && (
                      <div className="text-xs text-slate-400">
                        {txn.quantity.toFixed(4)} shares @ $
                        {txn.price.toFixed(2)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-white">
                    ${txn.amount.toFixed(2)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
