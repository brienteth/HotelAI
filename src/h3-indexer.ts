import { latLngToCell, gridRing } from 'h3-js';

export interface HotelRecord {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  h3Index: string;
  rating: number;
  tags: string[];
  dynamicPrice?: number;
  attractionScore?: number;
}

export function locationToH3(lat: number, lng: number, resolution = 8): string {
  return latLngToCell(lat, lng, resolution);
}

export function hotelRecordFromCoordinates(hotel: Omit<HotelRecord, 'h3Index'>): HotelRecord {
  return {
    ...hotel,
    h3Index: locationToH3(hotel.lat, hotel.lng),
  };
}

export function getNearbyH3Cells(lat: number, lng: number, radius = 1): string[] {
  const center = locationToH3(lat, lng);
  return gridRing(center, radius);
}

export function matchesHotelQuery(hotel: HotelRecord, query?: string): boolean {
  if (!query) return true;
  const normalized = query.toLowerCase();
  return [hotel.name, hotel.address, ...hotel.tags].some((value) => value.toLowerCase().includes(normalized));
}
