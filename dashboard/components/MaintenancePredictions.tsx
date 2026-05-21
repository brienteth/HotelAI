'use client';

export default function MaintenancePredictions({ stats }: any) {
  const predictions = stats?.predictedMaintenance || [];

  const riskBadge = (risk: string) => {
    switch (risk) {
      case 'high': return 'bg-red-100 text-red-700 border-red-200';
      case 'medium': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'low': return 'bg-green-100 text-green-700 border-green-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const riskLabel = (risk: string) => {
    switch (risk) {
      case 'high': return '🔴 Yüksek';
      case 'medium': return '🟡 Orta';
      case 'low': return '🟢 Düşük';
      default: return risk;
    }
  };

  return (
    <div className="card">
      <h3 className="text-lg font-bold mb-4">🔍 Bakım Tahminleri (IoT)</h3>

      {predictions.length === 0 ? (
        <p className="text-gray-500 text-sm text-center py-4">Tahmin verisi yok.</p>
      ) : (
        <div className="space-y-3">
          {predictions.map((item: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 border border-gray-100">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold text-gray-800">{item.roomId}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${riskBadge(item.risk)}`}>
                    {riskLabel(item.risk)}
                  </span>
                </div>
                <p className="text-sm text-gray-600">{item.issue}</p>
                <p className="text-xs text-gray-400 mt-1">
                  ⏱️ Tahmini müdahale: {item.etaDays} gün içinde
                </p>
              </div>
              <button
                className="btn btn-secondary btn-small"
                onClick={() => {
                  fetch('/api/maintenance/create-ticket', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      roomId: item.roomId,
                      hotelId: 'hotel-001',
                      issueType: 'predictive',
                      description: `[IoT Tahmini] ${item.issue}`,
                    }),
                  })
                    .then(r => r.json())
                    .then(d => alert(`✅ Ticket ${d.ticket?.ticketId} oluşturuldu`))
                    .catch(() => alert('❌ Ticket oluşturulamadı'));
                }}
              >
                Ticket Aç
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 p-3 bg-gray-50 rounded-lg text-sm text-gray-600">
        ℹ️ İhtiyaç duyulması 0–45 gün arasındaki oda bakımları, IoT sensör verileri ve algoritma tahminlerine göre listelenir.
      </div>
    </div>
  );
}
