'use client';

import { useEffect, useRef } from 'react';
import h3 from 'h3-js';

export default function OccupancyHeatmap({ stats }: any) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !stats) return;

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    const width = canvasRef.current.width;
    const height = canvasRef.current.height;

    // Clear canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Generate H3 hexagons for Antalya region (36.9°N, 30.7°E)
    const centerLat = 36.9;
    const centerLng = 30.7;
    const resolution = 9; // Zoom level

    const centerIndex = h3.latLngToCell(centerLat, centerLng, resolution);
    const ring = h3.gridDisk(centerIndex, 3);

    // Mock occupancy data per H3 cell
    const occupancyMap: Record<string, number> = {};
    ring.forEach((cell, idx) => {
      occupancyMap[cell] = Math.random() * 100; // 0-100% occupancy
    });

    // Color scale for heatmap: 0% = cool blue, 100% = hot red
    const getHeatmapColor = (occupancy: number) => {
      if (occupancy < 25) return '#3b82f6'; // Blue
      if (occupancy < 50) return '#10b981'; // Green
      if (occupancy < 75) return '#f59e0b'; // Orange
      return '#ef4444'; // Red
    };

    // Draw hexagons
    const cellSize = 30;
    let x = 50,
      y = 50;

    ring.forEach((cell, idx) => {
      const occupancy = occupancyMap[cell] || 50;
      ctx.fillStyle = getHeatmapColor(occupancy);

      // Draw hexagon (simplified as circle)
      ctx.beginPath();
      ctx.arc(x, y, cellSize / 2, 0, 2 * Math.PI);
      ctx.fill();

      // Draw border
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Draw occupancy percentage
      ctx.fillStyle = '#1f2937';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(occupancy)}%`, x, y);

      // Grid layout
      x += cellSize + 20;
      if (x > width - 100) {
        x = 50;
        y += cellSize + 40;
      }
    });

    // Draw legend
    const legendY = height - 40;
    const legends = [
      { color: '#3b82f6', label: '0-25%' },
      { color: '#10b981', label: '25-50%' },
      { color: '#f59e0b', label: '50-75%' },
      { color: '#ef4444', label: '75-100%' },
    ];

    let legendX = 50;
    legends.forEach(({ color, label }) => {
      ctx.fillStyle = color;
      ctx.fillRect(legendX, legendY, 15, 15);
      ctx.fillStyle = '#1f2937';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, legendX + 20, legendY + 12);
      legendX += 100;
    });
  }, [stats]);

  return (
    <div className="card">
      <h3 className="text-lg font-bold mb-4">🗺️ Gerçek Zamanlı Doluluk Haritası (H3)</h3>
      <div className="bg-gray-50 rounded-lg p-4">
        <canvas
          ref={canvasRef}
          width={800}
          height={400}
          className="w-full border border-gray-200 rounded"
        />
      </div>
      <p className="text-xs text-gray-600 mt-2">
        ℹ️ Antalya bölgesi H3 hücreleri. Her renk doluluk yüzdesini gösterir.
      </p>
    </div>
  );
}
