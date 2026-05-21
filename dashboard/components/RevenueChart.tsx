'use client';

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

export default function RevenueChart({ stats }: any) {
  // Mock data for last 7 days
  const revenueData = [
    { day: 'Pzt', revenue: 12000, forecast: 13000 },
    { day: 'Sal', revenue: 14000, forecast: 14500 },
    { day: 'Çar', revenue: 11500, forecast: 12000 },
    { day: 'Per', revenue: 15000, forecast: 15500 },
    { day: 'Cum', revenue: 18000, forecast: 17500 },
    { day: 'Cmt', revenue: 21000, forecast: 20000 },
    { day: 'Paz', revenue: 19000, forecast: 19500 },
  ];

  const roomTypeData = [
    { type: 'Standart', revenue: 8000, bookings: 45 },
    { type: 'Deluxe', revenue: 15000, bookings: 28 },
    { type: 'Suite', revenue: 12000, bookings: 12 },
    { type: 'VIP', revenue: 18000, bookings: 8 },
  ];

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-bold mb-4">💰 7 Günlük Gelir Tahmini</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={revenueData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis />
            <Tooltip formatter={(value) => `₺${value.toLocaleString('tr-TR')}`} />
            <Legend />
            <Line
              type="monotone"
              dataKey="revenue"
              stroke="#10b981"
              name="Gerçek Gelir"
            />
            <Line
              type="monotone"
              dataKey="forecast"
              stroke="#f59e0b"
              strokeDasharray="5 5"
              name="AI Tahmini"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold mb-4">📊 Oda Türü Başına Gelir</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={roomTypeData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="type" />
            <YAxis />
            <Tooltip formatter={(value) => `₺${value.toLocaleString('tr-TR')}`} />
            <Legend />
            <Bar dataKey="revenue" fill="#7c3aed" name="Gelir (₺)" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
