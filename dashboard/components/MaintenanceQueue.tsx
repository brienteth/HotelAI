'use client';

import MaintenancePredictions from './MaintenancePredictions';

export default function MaintenanceQueue({ stats }: any) {
  const tickets = [
    {
      id: 'MNT-001',
      room: '307',
      issue: 'Tuvalet sızıyor',
      priority: 'urgent',
      status: 'pending',
      createdAt: '2 saat önce',
    },
    {
      id: 'MNT-002',
      room: '412',
      issue: 'Klima sesli çalışıyor',
      priority: 'high',
      status: 'in_progress',
      createdAt: '30 dakika önce',
    },
    {
      id: 'MNT-003',
      room: '205',
      issue: 'Lampa yanmıyor',
      priority: 'medium',
      status: 'pending',
      createdAt: '1 saat önce',
    },
    {
      id: 'MNT-004',
      room: '510',
      issue: 'Mini bar kapısı kapalı kalıyor',
      priority: 'low',
      status: 'pending',
      createdAt: '4 saat önce',
    },
  ];

  const priorityColors = {
    urgent: 'bg-red-100 text-red-800',
    high: 'bg-orange-100 text-orange-800',
    medium: 'bg-yellow-100 text-yellow-800',
    low: 'bg-blue-100 text-blue-800',
  };

  const statusLabels = {
    pending: '⏳ Beklemede',
    in_progress: '🔧 İşlemde',
    completed: '✅ Tamamlandı',
  };

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold">🔧 Bakım Kuyruğu ({tickets.length})</h3>
        <button className="btn-primary text-sm">+ Yeni Ticket</button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-2 px-2">Ticket ID</th>
              <th className="text-left py-2 px-2">Oda</th>
              <th className="text-left py-2 px-2">Sorun</th>
              <th className="text-left py-2 px-2">Öncelik</th>
              <th className="text-left py-2 px-2">Durum</th>
              <th className="text-left py-2 px-2">Zaman</th>
              <th className="text-left py-2 px-2">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr
                key={ticket.id}
                className="border-b border-gray-100 hover:bg-gray-50"
              >
                <td className="py-3 px-2 font-mono text-xs text-primary">
                  {ticket.id}
                </td>
                <td className="py-3 px-2 font-bold">Oda {ticket.room}</td>
                <td className="py-3 px-2">{ticket.issue}</td>
                <td className="py-3 px-2">
                  <span
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      priorityColors[ticket.priority as keyof typeof priorityColors]
                    }`}
                  >
                    {ticket.priority === 'urgent' && '🔴'}
                    {ticket.priority === 'high' && '🟠'}
                    {ticket.priority === 'medium' && '🟡'}
                    {ticket.priority === 'low' && '🔵'}
                  </span>
                </td>
                <td className="py-3 px-2">
                  {statusLabels[ticket.status as keyof typeof statusLabels]}
                </td>
                <td className="py-3 px-2 text-gray-600">{ticket.createdAt}</td>
                <td className="py-3 px-2">
                  <button className="text-primary hover:underline text-xs">
                    Ata
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 p-3 bg-blue-50 rounded text-sm text-blue-800">
        ℹ️ <strong>SLA:</strong> Urgent: 30 min, High: 2 saat, Medium: 4 saat, Low: 24 saat
      </div>

      {stats?.predictedMaintenance?.length > 0 && (
        <div className="mt-6">
          <MaintenancePredictions stats={stats} />
        </div>
      )}
    </div>
  );
}
