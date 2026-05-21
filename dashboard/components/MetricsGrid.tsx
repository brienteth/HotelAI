'use client';

export default function MetricsGrid({ stats }: any) {
  const metrics = [
    {
      label: 'Doluluk Oranı',
      value: `${stats?.occupancyRate || 75}%`,
      trend: '+5%',
      trendUp: true,
      color: 'bg-blue-50',
    },
    {
      label: 'Bugünkü Gelir',
      value: `₺${(stats?.todayRevenue || 15000).toLocaleString('tr-TR')}`,
      trend: '+12%',
      trendUp: true,
      color: 'bg-green-50',
    },
    {
      label: 'Ortalama Gecelik Fiyat',
      value: `₺${stats?.avgDailyRate || 350}`,
      trend: stats?.avgDailyRateChange || '+0%',
      trendUp: stats?.avgDailyRateUp ?? true,
      color: 'bg-indigo-50',
    },
    {
      label: 'Aktif Konuklar',
      value: stats?.activeGuests || 45,
      trend: '+3 konuk',
      trendUp: true,
      color: 'bg-purple-50',
    },
    {
      label: 'Beklemede Görevler',
      value: stats?.pendingTasks || 12,
      trend: '-2 görev',
      trendUp: false,
      color: 'bg-orange-50',
    },
    {
      label: 'Ortalama Puan',
      value: `${stats?.averageRating || 4.8}/5.0`,
      trend: '+0.2',
      trendUp: true,
      color: 'bg-yellow-50',
    },
    {
      label: 'Memnuniyet Skoru',
      value: `${stats?.satisfactionScore || 4.7}/5`,
      trend: stats?.satisfactionChange || '0',
      trendUp: stats?.satisfactionUp ?? true,
      color: 'bg-pink-50',
    },
    {
      label: 'Bakım İhtiyacı',
      value: stats?.maintenanceTickets || 8,
      trend: '+1',
      trendUp: false,
      color: 'bg-red-50',
    },
  ];

  return (
    <div className="grid grid-cols-4 gap-4">
      {metrics.map((metric, idx) => (
        <div key={idx} className={`card ${metric.color}`}>
          <p className="metric-label">{metric.label}</p>
          <p className="metric-value">{metric.value}</p>
          <p className={`metric-trend ${metric.trendUp ? 'up' : 'down'}`}>
            {metric.trend}
          </p>
        </div>
      ))}
    </div>
  );
}
