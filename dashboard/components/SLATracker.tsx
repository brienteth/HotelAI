export default function SLATracker({ stats }: any) {
  const staffData = [
    {
      id: 'staff-001',
      name: 'Ahmet Yılmaz',
      role: 'Housekeeping',
      avgResponseTime: '8 min',
      slaCompliance: 98,
      reputation: 4.9,
      tasksCompleted: 156,
    },
    {
      id: 'staff-002',
      name: 'Fatma Kaya',
      role: 'Maintenance',
      avgResponseTime: '12 min',
      slaCompliance: 95,
      reputation: 4.7,
      tasksCompleted: 134,
    },
    {
      id: 'staff-003',
      name: 'İbrahim Demir',
      role: 'Concierge',
      avgResponseTime: '5 min',
      slaCompliance: 99,
      reputation: 5.0,
      tasksCompleted: 234,
    },
    {
      id: 'staff-004',
      name: 'Gül Çetin',
      role: 'Guest Services',
      avgResponseTime: '10 min',
      slaCompliance: 92,
      reputation: 4.6,
      tasksCompleted: 167,
    },
  ];

  const getSLAColor = (compliance: number) => {
    if (compliance >= 95) return 'text-success';
    if (compliance >= 90) return 'text-warning';
    return 'text-danger';
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-bold mb-4">⭐ Personel SLA Performansı</h3>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-2">Ad</th>
                <th className="text-left py-2 px-2">Rol</th>
                <th className="text-left py-2 px-2">Ort. Yanıt Süresi</th>
                <th className="text-left py-2 px-2">SLA Uyumu</th>
                <th className="text-left py-2 px-2">Yıldız</th>
                <th className="text-left py-2 px-2">Görev Tamamı</th>
              </tr>
            </thead>
            <tbody>
              {staffData.map((staff) => (
                <tr
                  key={staff.id}
                  className="border-b border-gray-100 hover:bg-gray-50"
                >
                  <td className="py-3 px-2 font-medium">{staff.name}</td>
                  <td className="py-3 px-2 text-gray-600">{staff.role}</td>
                  <td className="py-3 px-2 font-mono">{staff.avgResponseTime}</td>
                  <td className={`py-3 px-2 font-bold ${getSLAColor(staff.slaCompliance)}`}>
                    {staff.slaCompliance}%
                  </td>
                  <td className="py-3 px-2">
                    {'⭐'.repeat(Math.floor(staff.reputation))}
                    <span className="text-gray-600 ml-1">{staff.reputation}</span>
                  </td>
                  <td className="py-3 px-2">{staff.tasksCompleted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 p-3 bg-green-50 rounded text-sm text-green-800">
          ✅ <strong>Takım Ortalaması:</strong> SLA Uyumu 96%, Ortalama Puan 4.8/5
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="card">
          <h4 className="font-bold mb-3">⏱️ Yanıt Süresi (dakika)</h4>
          <div className="space-y-2">
            {staffData.map((staff) => (
              <div key={staff.id} className="flex justify-between items-center">
                <span className="text-sm text-gray-600">{staff.name}</span>
                <div className="w-32 bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full"
                    style={{ width: `${(parseInt(staff.avgResponseTime) / 15) * 100}%` }}
                  ></div>
                </div>
                <span className="text-sm font-mono">{staff.avgResponseTime}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h4 className="font-bold mb-3">📊 Görev Dağılımı</h4>
          <div className="space-y-2">
            {staffData.map((staff) => {
              const maxTasks = Math.max(...staffData.map((s) => s.tasksCompleted));
              return (
                <div key={staff.id} className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">{staff.name}</span>
                  <div className="w-32 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-secondary h-2 rounded-full"
                      style={{ width: `${(staff.tasksCompleted / maxTasks) * 100}%` }}
                    ></div>
                  </div>
                  <span className="text-sm font-bold">{staff.tasksCompleted}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
