'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import OccupancyHeatmap from '@/components/OccupancyHeatmap';
import RevenueChart from '@/components/RevenueChart';
import MetricsGrid from '@/components/MetricsGrid';
import MaintenanceQueue from '@/components/MaintenanceQueue';
import SLATracker from '@/components/SLATracker';
import AlertsPanel from '@/components/AlertsPanel';
import DynamicPricingPanel from '@/components/DynamicPricingPanel';

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/dashboard/stats`
        );
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 30000); // Refresh every 30s

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex h-screen bg-light">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        
        <main className="flex-1 overflow-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                <p className="mt-4 text-gray-600">Yükleniyor...</p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {activeTab === 'overview' && (
                <>
                  <MetricsGrid stats={stats} />
                  <div className="grid grid-cols-3 gap-6">
                    <div className="col-span-2">
                      <OccupancyHeatmap stats={stats} />
                    </div>
                    <div>
                      <AlertsPanel stats={stats} />
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'revenue' && (
                <>
                  <RevenueChart stats={stats} />
                  <MetricsGrid stats={stats} />
                </>
              )}

              {activeTab === 'pricing' && (
                <>
                  <DynamicPricingPanel stats={stats} />
                </>
              )}

              {activeTab === 'maintenance' && (
                <>
                  <MaintenanceQueue stats={stats} />
                </>
              )}

              {activeTab === 'sla' && (
                <>
                  <SLATracker stats={stats} />
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
