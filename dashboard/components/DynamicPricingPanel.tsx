'use client';

export default function DynamicPricingPanel({ stats }: any) {
  const pricing = stats?.dynamicPricing || [];
  const avgRate = stats?.avgDailyRate || 350;

  return (
    <div className="card">
      <h3 className="text-lg font-bold mb-4">📈 Dinamik Fiyatlandırma</h3>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-indigo-50 rounded-lg p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Ortalama Gecelik</p>
          <p className="text-2xl font-bold text-indigo-600">₺{avgRate}</p>
          <p className={`text-sm mt-1 ${stats?.avgDailyRateUp ? 'text-green-600' : 'text-red-600'}`}>
            {stats?.avgDailyRateChange || '0%'}
          </p>
        </div>
        <div className="bg-blue-50 rounded-lg p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">En Yüksek Multiplier</p>
          <p className="text-2xl font-bold text-blue-600">
            {pricing.length ? Math.max(...pricing.map((p: any) => p.multiplier)).toFixed(2) : '1.00'}x
          </p>
          <p className="text-xs text-gray-500 mt-1">Suite odası</p>
        </div>
        <div className="bg-green-50 rounded-lg p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Tahmini Ek Gelir</p>
          <p className="text-2xl font-bold text-green-600">₺4,250</p>
          <p className="text-xs text-gray-500 mt-1">Bu hafta</p>
        </div>
      </div>

      <h4 className="text-sm font-semibold text-gray-700 mb-3">Oda Tipine Göre Fiyatlandırma</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-2 px-3">Oda Tipi</th>
              <th className="text-right py-2 px-3">Baz Fiyat</th>
              <th className="text-right py-2 px-3">Dinamik Fiyat</th>
              <th className="text-right py-2 px-3">Artış</th>
              <th className="text-right py-2 px-3">Çarpan</th>
            </tr>
          </thead>
          <tbody>
            {pricing.map((item: any, idx: number) => {
              const change = ((item.dynamicPrice - item.basePrice) / item.basePrice * 100).toFixed(1);
              return (
                <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-2 px-3 font-semibold text-gray-800">{item.roomType}</td>
                  <td className="text-right py-2 px-3 text-gray-600">₺{item.basePrice}</td>
                  <td className="text-right py-2 px-3 font-bold text-indigo-600">₺{item.dynamicPrice}</td>
                  <td className={`text-right py-2 px-3 font-semibold ${parseFloat(change) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {parseFloat(change) >= 0 ? '+' : ''}{change}%
                  </td>
                  <td className="text-right py-2 px-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                      item.multiplier >= 1.2 ? 'bg-red-100 text-red-700' :
                      item.multiplier >= 1.1 ? 'bg-yellow-100 text-yellow-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                      {item.multiplier}x
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
        💡 Fiyatlar, H3 hücresindeki talep ve doluluk verilerine göre otomatik olarak ayarlanır.
      </div>
    </div>
  );
}
