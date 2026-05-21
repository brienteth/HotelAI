export default function Sidebar({ activeTab, setActiveTab }: any) {
  const tabs = [
    { id: 'overview', label: '📊 Genel Bakış', icon: '📊' },
    { id: 'revenue', label: '💰 Gelir Tahmini', icon: '💰' },
    { id: 'pricing', label: '📈 Fiyatlandırma', icon: '📈' },
    { id: 'maintenance', label: '🔧 Bakım Kuyruğu', icon: '🔧' },
    { id: 'sla', label: '⭐ SLA Performansı', icon: '⭐' },
  ];

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-6 border-b border-gray-200">
        <h1 className="text-2xl font-bold text-primary">OtelAI</h1>
        <p className="text-sm text-gray-600">Admin Dashboard</p>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`w-full text-left px-4 py-2 rounded-lg transition-colors ${
              activeTab === tab.id
                ? 'bg-primary text-white'
                : 'text-gray-700 hover:bg-light'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-200">
        <div className="text-xs text-gray-600">
          <p>🟢 Sistem Aktif</p>
          <p>⏰ {new Date().toLocaleTimeString('tr-TR')}</p>
        </div>
      </div>
    </aside>
  );
}
