'use client';

import React, { useMemo } from 'react';
import { TrendingUp, Target, AlertCircle, Lightbulb, ArrowUpRight, DollarSign, PieChart as PieChartIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Holding } from '@/lib/stores/portfolio-store';
import { SectorAllocation } from '@/lib/utils/portfolio-calculator';

interface GrowthRecommendationsProps {
  holdings: Holding[];
  sectorAllocation: SectorAllocation[];
  totalValue: number;
  totalGainPercent: number;
}

interface Recommendation {
  type: 'opportunity' | 'risk' | 'rebalance' | 'action';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  action: string;
  impact?: string;
}

export function GrowthRecommendations({
  holdings,
  sectorAllocation,
  totalValue,
  totalGainPercent
}: GrowthRecommendationsProps) {

  const recommendations = useMemo(() => {
    const recs: Recommendation[] = [];

    // 1. Identify underperformers with high potential
    const underperformers = holdings
      .filter(h => h.unrealizedGainPercent < -15 && h.marketValue > totalValue * 0.02)
      .sort((a, b) => a.unrealizedGainPercent - b.unrealizedGainPercent);

    if (underperformers.length > 0) {
      const worst = underperformers[0];
      recs.push({
        type: 'risk',
        priority: 'high',
        title: `${worst.ticker} is down ${Math.abs(worst.unrealizedGainPercent).toFixed(1)}%`,
        description: `Consider reviewing this position. Market value: $${worst.marketValue.toFixed(2)}`,
        action: 'Review fundamentals or consider dollar-cost averaging if confident in long-term prospects',
        impact: `Potential to reduce overall portfolio risk by ${((worst.marketValue / totalValue) * 100).toFixed(1)}%`,
      });
    }

    // 2. Profit-taking opportunities
    const bigWinners = holdings
      .filter(h => h.unrealizedGainPercent > 100)
      .sort((a, b) => b.unrealizedGainPercent - a.unrealizedGainPercent);

    if (bigWinners.length > 0) {
      const top = bigWinners[0];
      recs.push({
        type: 'opportunity',
        priority: 'medium',
        title: `${top.ticker} up ${top.unrealizedGainPercent.toFixed(1)}% - Consider profit taking`,
        description: `Unrealized gain: $${top.unrealizedGain.toFixed(2)}. Lock in some profits while maintaining exposure.`,
        action: 'Consider selling 25-30% of position to realize gains while keeping upside potential',
        impact: `Could realize $${(top.unrealizedGain * 0.25).toFixed(2)} in gains`,
      });
    }

    // 3. Sector concentration risks
    const topSector = sectorAllocation[0];
    if (topSector && topSector.percent > 35) {
      recs.push({
        type: 'rebalance',
        priority: 'high',
        title: `Overconcentrated in ${topSector.sector} (${topSector.percent.toFixed(1)}%)`,
        description: `High sector concentration increases risk. Consider diversifying into other sectors.`,
        action: `Reduce ${topSector.sector} exposure to 25-30% by trimming winners and buying other sectors`,
        impact: 'Improve risk-adjusted returns through better diversification',
      });
    }

    // 4. Position size recommendations
    const topHolding = holdings[0];
    if (topHolding && (topHolding.marketValue / totalValue) * 100 > 25) {
      const holdingPercent = (topHolding.marketValue / totalValue) * 100;
      recs.push({
        type: 'risk',
        priority: 'high',
        title: `${topHolding.ticker} is ${holdingPercent.toFixed(1)}% of portfolio`,
        description: 'Single position concentration increases portfolio volatility and risk.',
        action: 'Trim position to 15-20% of portfolio and diversify proceeds',
        impact: `Reduce single-position risk while maintaining ~$${(topHolding.marketValue * 0.7).toFixed(2)} exposure`,
      });
    }

    // 5. Small positions to consolidate
    const smallPositions = holdings.filter(h => (h.marketValue / totalValue) * 100 < 2);
    if (smallPositions.length > 5) {
      recs.push({
        type: 'action',
        priority: 'low',
        title: `${smallPositions.length} positions under 2% of portfolio`,
        description: 'Small positions may not meaningfully impact portfolio performance.',
        action: 'Consider consolidating 3-5 smallest positions into stronger conviction holdings',
        impact: 'Simplify portfolio management and increase impact of best ideas',
      });
    }

    // 6. Dividend growth opportunities
    const highDividendHoldings = holdings
      .filter(h => h.dividends > h.totalCost * 0.05)
      .sort((a, b) => (b.dividends / b.totalCost) - (a.dividends / a.totalCost));

    if (highDividendHoldings.length > 0) {
      const bestDividend = highDividendHoldings[0];
      const dividendYield = (bestDividend.dividends / bestDividend.totalCost) * 100;
      recs.push({
        type: 'opportunity',
        priority: 'medium',
        title: `${bestDividend.ticker} has strong dividend performance`,
        description: `Dividend yield on cost: ${dividendYield.toFixed(1)}%. Total dividends: $${bestDividend.dividends.toFixed(2)}`,
        action: 'Consider adding to this income-generating position during market dips',
        impact: 'Increase passive income while maintaining growth potential',
      });
    }

    // 7. Momentum opportunities
    const momentumPlays = holdings.filter(h =>
      h.unrealizedGainPercent > 20 &&
      h.unrealizedGainPercent < 40 &&
      (h.marketValue / totalValue) * 100 < 15
    );

    if (momentumPlays.length > 0) {
      const momentum = momentumPlays[0];
      recs.push({
        type: 'opportunity',
        priority: 'medium',
        title: `${momentum.ticker} showing strong momentum (+${momentum.unrealizedGainPercent.toFixed(1)}%)`,
        description: `Position size: ${((momentum.marketValue / totalValue) * 100).toFixed(1)}% - room to increase`,
        action: 'Consider adding to this winning position while maintaining diversification',
        impact: 'Capitalize on momentum while position is still reasonably sized',
      });
    }

    // 8. Portfolio-wide recommendation
    if (totalGainPercent > 30) {
      recs.push({
        type: 'action',
        priority: 'medium',
        title: 'Portfolio up significantly - Consider risk management',
        description: `Total portfolio gain: ${totalGainPercent.toFixed(1)}%. Strong performance presents rebalancing opportunity.`,
        action: 'Review stop-loss levels and consider taking partial profits on largest winners',
        impact: 'Protect gains while maintaining long-term exposure',
      });
    } else if (totalGainPercent < -10) {
      recs.push({
        type: 'opportunity',
        priority: 'high',
        title: 'Portfolio drawdown presents buying opportunity',
        description: `Portfolio down ${Math.abs(totalGainPercent).toFixed(1)}%. Quality stocks may be on sale.`,
        action: 'Review high-conviction holdings and consider adding during weakness',
        impact: 'Lower average cost basis and position for future recovery',
      });
    }

    // Sort by priority
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return recs.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  }, [holdings, sectorAllocation, totalValue, totalGainPercent]);

  const getIcon = (type: Recommendation['type']) => {
    switch (type) {
      case 'opportunity': return <TrendingUp className="w-5 h-5" />;
      case 'risk': return <AlertCircle className="w-5 h-5" />;
      case 'rebalance': return <PieChartIcon className="w-5 h-5" />;
      case 'action': return <Target className="w-5 h-5" />;
    }
  };

  const getColor = (priority: Recommendation['priority']) => {
    switch (priority) {
      case 'high': return 'text-red-400';
      case 'medium': return 'text-yellow-400';
      case 'low': return 'text-blue-400';
    }
  };

  const getBadgeVariant = (type: Recommendation['type']) => {
    switch (type) {
      case 'opportunity': return 'success';
      case 'risk': return 'destructive';
      case 'rebalance': return 'secondary';
      case 'action': return 'default';
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Lightbulb className="w-6 h-6 text-yellow-400" />
          <div>
            <CardTitle>Growth Recommendations</CardTitle>
            <CardDescription>AI-powered insights to optimize your portfolio</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {recommendations.length === 0 ? (
          <div className="text-center py-8 text-slate-400">
            <Target className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Your portfolio looks well-balanced!</p>
            <p className="text-sm mt-1">Keep monitoring for new opportunities</p>
          </div>
        ) : (
          <div className="space-y-4">
            {recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="border border-white/10 rounded-lg p-4 hover:border-blue-500/30 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className={`mt-1 ${getColor(rec.priority)}`}>
                    {getIcon(rec.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h4 className="font-semibold text-white">{rec.title}</h4>
                      <Badge variant={getBadgeVariant(rec.type)} className="text-xs">
                        {rec.priority.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-300 mb-2">{rec.description}</p>
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-md p-3 mb-2">
                      <div className="flex items-start gap-2">
                        <ArrowUpRight className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                        <p className="text-sm text-blue-300">{rec.action}</p>
                      </div>
                    </div>
                    {rec.impact && (
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <DollarSign className="w-3 h-3" />
                        <span>{rec.impact}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
