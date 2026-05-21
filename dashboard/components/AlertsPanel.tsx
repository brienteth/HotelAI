export default function AlertsPanel({ stats }: any) {
  const alerts = [
    {
      id: 1,
      type: 'urgent',
      message: 'Oda 307 tuvalet arızası - SLA 30 min',
      timestamp: '2 min önce',
    },
    {
      id: 2,
      type: 'warning',
      message: 'Doluluk oranı %85 - Ek kat hizmetleri etkinleştir',
      timestamp: '15 min önce',
    },
    {
      id: 3,
      type: 'info',
      message: 'Bugünkü gelir hedefi %98 başarı ile ulaşıldı',
      timestamp: '45 min önce',
    },
    {
      id: 4,
      type: 'warning',
      message: 'Personel Ahmet - SLA uyumu %92 (hedef %95)',
      timestamp: '1 saat önce',
    },
  ];

  const alertColors = {
    urgent: 'border-l-4 border-danger bg-red-50 text-red-800',
    warning: 'border-l-4 border-warning bg-yellow-50 text-yellow-800',
    info: 'border-l-4 border-primary bg-blue-50 text-blue-800',
  };

  const alertIcons = {
    urgent: '🔴',
    warning: '🟡',
    info: 'ℹ️',
  };

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold">🔔 Uyarılar</h3>
        <span className="bg-danger text-white px-2 py-1 rounded-full text-xs font-bold">
          {alerts.filter((a) => a.type === 'urgent').length}
        </span>
      </div>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className={`p-3 rounded ${alertColors[alert.type as keyof typeof alertColors]}`}
          >
            <div className="flex gap-2">
              <span className="text-lg">{alertIcons[alert.type as keyof typeof alertIcons]}</span>
              <div className="flex-1">
                <p className="font-medium text-sm">{alert.message}</p>
                <p className="text-xs opacity-75 mt-1">{alert.timestamp}</p>
              </div>
              <button className="text-xs underline hover:no-underline">Gözden Geçir</button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-3 border-t border-gray-200">
        <button className="w-full text-sm text-primary hover:underline font-medium">
          Tüm Uyarıları Göster →
        </button>
      </div>
    </div>
  );
}
