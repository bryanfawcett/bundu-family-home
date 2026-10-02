"use client";

import React from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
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

interface LineChartViewProps {
  data: PriceData[];
  ticker: string;
}

export function LineChartView({ data, ticker }: LineChartViewProps) {
  const avgPrice = data.reduce((sum, d) => sum + d.close, 0) / data.length;
  const maxPrice = Math.max(...data.map((d) => d.high));
  const minPrice = Math.min(...data.map((d) => d.low));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">
          Line Chart - Closing Prices
        </h3>
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-px bg-blue-500"></div>
            <span className="text-slate-400">Close Price</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-px bg-yellow-500 border-dashed"></div>
            <span className="text-slate-400">Average</span>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={data}>
          <defs>
            <linearGradient id="colorClose" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
          </defs>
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
            domain={["auto", "auto"]}
            tickFormatter={(value) => `$${value.toFixed(0)}`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload[0]) return null;
              const data = payload[0].payload;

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
                      <span className="text-slate-400">High:</span>
                      <span className="font-semibold text-green-400">
                        ${data.high.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Low:</span>
                      <span className="font-semibold text-red-400">
                        ${data.low.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pt-1 border-t border-white/10">
                      <span className="text-slate-400">Close:</span>
                      <span className="font-bold text-blue-400">
                        ${data.close.toFixed(2)}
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
          <ReferenceLine
            y={avgPrice}
            stroke="#fbbf24"
            strokeDasharray="5 5"
            label={{
              value: `Avg $${avgPrice.toFixed(2)}`,
              fill: "#fbbf24",
              fontSize: 12,
              position: "right",
            }}
          />
          <Line
            type="monotone"
            dataKey="close"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
            activeDot={{
              r: 6,
              fill: "#3b82f6",
              stroke: "#fff",
              strokeWidth: 2,
            }}
          />
        </LineChart>
      </ResponsiveContainer>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Period High</div>
          <div className="text-xl font-bold text-green-400">
            ${maxPrice.toFixed(2)}
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Period Low</div>
          <div className="text-xl font-bold text-red-400">
            ${minPrice.toFixed(2)}
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Average Price</div>
          <div className="text-xl font-bold text-yellow-400">
            ${avgPrice.toFixed(2)}
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Range</div>
          <div className="text-xl font-bold text-white">
            {(((maxPrice - minPrice) / minPrice) * 100).toFixed(1)}%
          </div>
        </div>
      </div>
    </div>
  );
}
