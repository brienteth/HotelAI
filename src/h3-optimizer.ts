/**
 * H3-based Geospatial Indexing for Hotels
 * Supports discovery, pricing optimization, and worker routing
 */

import { latLngToCell, cellToBoundary, gridRing } from 'h3-js';

export interface AttractionScore {
  type: 'beach' | 'nightlife' | 'restaurant' | 'museum' | 'nature' | 'airport' | 'other';
  name: string;
  distance: number;
  relevance: number; // 0-1
}

export interface HotelScore {
  hotelId: string;
  overallScore: number;
  attractionBonus: number;
  demandSignal: number;
  recommendedPrice: number;
}

// Simulated attraction database (in prod: connect to POI service)
const attractions = [
  { lat: 36.8841, lng: 30.7056, name: 'Konyaaltı Beach', type: 'beach' as const },
  { lat: 36.8900, lng: 30.7100, name: 'Atatürk Park', type: 'other' as const },
  { lat: 36.8750, lng: 30.6900, name: 'Old Town Restaurants', type: 'restaurant' as const },
  { lat: 41.0082, lng: 28.9784, name: 'Taksim Nightlife', type: 'nightlife' as const },
  { lat: 41.0150, lng: 28.9200, name: 'Istanbul Airport', type: 'airport' as const },
  { lat: 36.1930, lng: 29.7130, name: 'Butterfly Valley', type: 'nature' as const },
];

function calcDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function scoreAttractionsForHotel(hotelLat: number, hotelLng: number, query?: string): AttractionScore[] {
  return attractions
    .map((attr) => {
      const distance = calcDistance(hotelLat, hotelLng, attr.lat, attr.lng);
      const relevance = query ? (attr.name.toLowerCase().includes(query.toLowerCase()) ? 0.8 : 0.3) : 0.5;
      return {
        name: attr.name,
        type: attr.type,
        distance,
        relevance: Math.max(0, 1 - distance / 20) * relevance, // decay with distance
      };
    })
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 5);
}

export function estimateDemandSignal(h3Index: string): number {
  // In production: query analytics service for occupancy, events, tourism data
  // For now: hash-based simulation
  const hash = h3Index.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return (hash % 100) / 100; // 0-1 demand level
}

export function recommendDynamicPrice(basePrice: number, demandSignal: number, attractionBonus: number): number {
  const demandMultiplier = 1 + demandSignal * 0.3; // 0-30% increase
  const attractionMultiplier = 1 + attractionBonus * 0.2; // 0-20% increase
  return Math.round(basePrice * demandMultiplier * attractionMultiplier);
}

export function scoreHotel(hotelId: string, hotelLat: number, hotelLng: number, basePrice: number, query?: string): HotelScore {
  const attractions = scoreAttractionsForHotel(hotelLat, hotelLng, query);
  const attractionBonus = attractions.reduce((sum, a) => sum + a.relevance, 0) / Math.max(1, attractions.length);
  const demandSignal = estimateDemandSignal(latLngToCell(hotelLat, hotelLng, 8));
  const recommendedPrice = recommendDynamicPrice(basePrice, demandSignal, attractionBonus);

  return {
    hotelId,
    overallScore: (attractionBonus + demandSignal) / 2,
    attractionBonus,
    demandSignal,
    recommendedPrice,
  };
}

export function getH3HeatmapForArea(centerLat: number, centerLng: number, radiusKm: number): Record<string, number> {
  const centerH3 = latLngToCell(centerLat, centerLng, 8);
  const nearbyH3 = gridRing(centerH3, Math.max(1, Math.round(radiusKm / 2)));

  const heatmap: Record<string, number> = {};
  nearbyH3.forEach((h3) => {
    heatmap[h3] = estimateDemandSignal(h3);
  });
  return heatmap;
}
