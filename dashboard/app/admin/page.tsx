'use client';

import React, { useState } from 'react';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState('hotels');
  const [hotels, setHotels] = useState([
    {
      id: 'hotel-001',
      name: 'Antalya Luxury Resort',
      city: 'Antalya',
      rooms: 150,
      staffBotToken: 'bot_token_123...',
      createdAt: '2026-05-15',
    },
  ]);

  const [formData, setFormData] = useState({
    hotelName: '',
    city: '',
    totalRooms: '',
    staffBotToken: '',
  });

  const handleAddHotel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.hotelName || !formData.staffBotToken) {
      alert('Lütfen tüm alanları doldurun');
      return;
    }

    const newHotel = {
      id: `hotel-${Date.now()}`,
      name: formData.hotelName,
      city: formData.city,
      rooms: parseInt(formData.totalRooms) || 0,
      staffBotToken: formData.staffBotToken,
      createdAt: new Date().toLocaleDateString('tr-TR'),
    };

    setHotels([...hotels, newHotel]);
    setFormData({ hotelName: '', city: '', totalRooms: '', staffBotToken: '' });
  };

  return (
    <div className="min-h-screen bg-light p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-dark mb-2">⚙️ Admin Kontrol Paneli</h1>
          <p className="text-gray-600">Otel provizyon ve personel yönetimi</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-6 border-b border-gray-200">
          {[
            { id: 'hotels', label: '🏨 Oteller' },
            { id: 'staff', label: '👥 Personel Bot Tokenleri' },
            { id: 'webhooks', label: '🔗 Webhook\'ler' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-600 hover:text-dark'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Hotels Tab */}
        {activeTab === 'hotels' && (
          <div className="grid grid-cols-3 gap-6">
            <div className="card col-span-1">
              <h3 className="text-lg font-bold mb-4">+ Yeni Otel Ekle</h3>
              <form onSubmit={handleAddHotel} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Otel Adı
                  </label>
                  <input
                    type="text"
                    value={formData.hotelName}
                    onChange={(e) =>
                      setFormData({ ...formData, hotelName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Otel adı"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Şehir
                  </label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Şehir"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Toplam Oda Sayısı
                  </label>
                  <input
                    type="number"
                    value={formData.totalRooms}
                    onChange={(e) =>
                      setFormData({ ...formData, totalRooms: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="150"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Telegram Bot Token (Staff)
                  </label>
                  <textarea
                    value={formData.staffBotToken}
                    onChange={(e) =>
                      setFormData({ ...formData, staffBotToken: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-xs font-mono"
                    placeholder="123456:ABC-DEF..."
                    rows={3}
                  />
                </div>
                <button type="submit" className="btn-primary w-full">
                  Oteli Kaydet
                </button>
              </form>
            </div>

            <div className="col-span-2 space-y-4">
              <h3 className="text-lg font-bold">Kayıtlı Oteller ({hotels.length})</h3>
              {hotels.map((hotel) => (
                <div key={hotel.id} className="card">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-bold text-lg">{hotel.name}</h4>
                      <p className="text-sm text-gray-600">{hotel.city}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">{hotel.rooms} oda</p>
                      <p className="text-xs text-gray-600">{hotel.createdAt}</p>
                    </div>
                  </div>

                  <div className="bg-gray-50 p-3 rounded text-xs font-mono mb-3">
                    <p className="text-gray-600 mb-1">Token Preview:</p>
                    <p className="text-primary truncate">{hotel.staffBotToken}</p>
                  </div>

                  <div className="flex gap-2">
                    <button className="btn-primary flex-1 text-sm">
                      ✅ Test Token
                    </button>
                    <button className="btn-secondary flex-1 text-sm">
                      🔄 Regenerate
                    </button>
                    <button className="btn-danger flex-1 text-sm">
                      🗑️ Sil
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Staff Tab */}
        {activeTab === 'staff' && (
          <div className="card">
            <h3 className="text-lg font-bold mb-4">👥 Personel Bot Tokenleri</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 px-2">Otel</th>
                    <th className="text-left py-2 px-2">Token</th>
                    <th className="text-left py-2 px-2">Durum</th>
                    <th className="text-left py-2 px-2">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {hotels.map((hotel) => (
                    <tr key={hotel.id} className="border-b border-gray-100">
                      <td className="py-3 px-2 font-medium">{hotel.name}</td>
                      <td className="py-3 px-2 font-mono text-xs">
                        {hotel.staffBotToken.slice(0, 20)}...
                      </td>
                      <td className="py-3 px-2">
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">
                          ✅ Aktif
                        </span>
                      </td>
                      <td className="py-3 px-2 space-x-2">
                        <button className="text-primary text-xs hover:underline">
                          Test
                        </button>
                        <button className="text-danger text-xs hover:underline">
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Webhooks Tab */}
        {activeTab === 'webhooks' && (
          <div className="card">
            <h3 className="text-lg font-bold mb-4">🔗 Webhook Konfigürasyon</h3>
            <div className="space-y-4">
              {[
                {
                  name: 'Guest Webhook',
                  url: '/api/telegram/webhook',
                  desc: 'Telegram mini app konuk işlemleri',
                },
                {
                  name: 'Staff Webhook',
                  url: '/api/staff/webhook',
                  desc: 'Personel bot işlemleri',
                },
                {
                  name: 'IoT Webhook',
                  url: '/api/hotel/:hotelId/automation',
                  desc: 'IoT cihaz entegrasyonu',
                },
              ].map((webhook, idx) => (
                <div key={idx} className="border border-gray-200 p-4 rounded-lg">
                  <h4 className="font-bold mb-2">{webhook.name}</h4>
                  <p className="text-sm text-gray-600 mb-3">{webhook.desc}</p>
                  <div className="bg-gray-50 p-2 rounded font-mono text-xs mb-3">
                    POST {webhook.url}
                  </div>
                  <button className="btn-primary text-sm">
                    🔄 Webhook'ü Yenile
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
