"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { format } from "date-fns";

interface PriceData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface BarChartViewProps {
  data: PriceData[];
  ticker: string;
}

export function BarChartView({ data, ticker }: BarChartViewProps) {
  const chartData = data.map((d) => ({
    date: d.date,
    change: d.close - d.open,
    open: d.open,
    close: d.close,
    high: d.high,
    low: d.low,
    volume: d.volume,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">
          Bar Chart - Daily Price Change
        </h3>
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500"></div>
            <span className="text-slate-400">Bullish (Close &gt; Open)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-red-500"></div>
            <span className="text-slate-400">Bearish (Close &lt; Open)</span>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
          <XAxis
            dataKey="date"
            stroke="#94a3b8"
            tickFormatter={(date) => format(new Date(date), "MMM dd")}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis
            stroke="#94a3b8"
            tickFormatter={(value) => `$${value.toFixed(2)}`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload[0]) return null;
              const data = payload[0].payload;
              const isPositive = data.change >= 0;

              return (
                <div className="bg-slate-800 border border-white/20 rounded-lg p-3 shadow-xl">
                  <p className="text-xs text-slate-400 mb-2">
                    {format(new Date(data.date), "MMM dd, yyyy")}
                  </p>
                  <div className="space-y-1">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Open:</span>
                      <span className="font-semibold text-white">
                        ${data.open.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Close:</span>
                      <span className="font-semibold text-white">
                        ${data.close.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pt-1 border-t border-white/10">
                      <span className="text-slate-400">Change:</span>
                      <span
                        className={`font-bold ${isPositive ? "text-green-400" : "text-red-400"}`}
                      >
                        {isPositive ? "+" : ""}${data.change.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Volume:</span>
                      <span className="text-slate-300">
                        {(data.volume / 1000000).toFixed(2)}M
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="change" radius={[4, 4, 0, 0]}>
            {chartData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.change >= 0 ? "#22c55e" : "#ef4444"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Bullish Days</div>
          <div className="text-xl font-bold text-green-400">
            {chartData.filter((d) => d.change >= 0).length}
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Bearish Days</div>
          <div className="text-xl font-bold text-red-400">
            {chartData.filter((d) => d.change < 0).length}
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Avg Change</div>
          <div className="text-xl font-bold text-white">
            $
            {(
              chartData.reduce((sum, d) => sum + d.change, 0) / chartData.length
            ).toFixed(2)}
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Win Rate</div>
          <div className="text-xl font-bold text-blue-400">
            {(
              (chartData.filter((d) => d.change >= 0).length /
                chartData.length) *
              100
            ).toFixed(1)}
            %
          </div>
        </div>
      </div>
    </div>
  );
}
