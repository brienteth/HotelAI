export default function Header() {
  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
      <div>
        <h2 className="text-xl font-bold text-dark">Admin Dashboard</h2>
        <p className="text-sm text-gray-600">Gerçek zamanlı otel yönetimi ve analitics</p>
      </div>

      <div className="flex items-center gap-4">
        <button className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-blue-700 text-sm font-medium">
          ⚙️ Ayarlar
        </button>
        <button className="px-4 py-2 bg-secondary text-white rounded-lg hover:bg-purple-700 text-sm font-medium">
          👤 Çıkış
        </button>
      </div>
    </header>
  );
}
