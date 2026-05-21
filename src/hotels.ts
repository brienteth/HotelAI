import { HotelRecord, getNearbyH3Cells, matchesHotelQuery, hotelRecordFromCoordinates } from './h3-indexer';
import { scoreHotel, getH3HeatmapForArea, scoreAttractionsForHotel } from './h3-optimizer';
import { v4 as uuidv4 } from 'uuid';

const hotelCatalog: HotelRecord[] = [
  hotelRecordFromCoordinates({
    id: 'hotel-001',
    name: 'Sapphire Beach Resort',
    address: 'Deniz Caddesi 12, Antalya',
    lat: 36.8841,
    lng: 30.7056,
    rating: 4.9,
    tags: ['spa', 'beach', 'luxury', 'family'],
  }),
  hotelRecordFromCoordinates({
    id: 'hotel-002',
    name: 'Horizon City Hotel',
    address: 'Merkez Mah. 45, İstanbul',
    lat: 41.0082,
    lng: 28.9784,
    rating: 4.6,
    tags: ['city', 'business', 'conference', 'rooftop'],
  }),
  hotelRecordFromCoordinates({
    id: 'hotel-003',
    name: 'Aurora Mountain Suites',
    address: 'Yeşil Yayla Mevkii, Kaş',
    lat: 36.1930,
    lng: 29.7130,
    rating: 4.8,
    tags: ['nature', 'hiking', 'pool', 'quiet'],
  }),
];

export interface SearchPayload {
  query?: string;
  lat: number | null;
  lng: number | null;
  radiusKm?: number;
}

export interface ReservationPayload {
  guestId: string;
  hotelId: string;
  checkInDate: string;
  nights: number;
}

export interface SearchResult extends HotelRecord {
  dynamicPrice?: number;
  attractionScore?: number;
}

export function searchHotels({ query, lat, lng, radiusKm = 5 }: SearchPayload): SearchResult[] {
  const centerLat = lat ?? hotelCatalog[0].lat;
  const centerLng = lng ?? hotelCatalog[0].lng;
  const cells = getNearbyH3Cells(centerLat, centerLng, Math.max(1, Math.round((radiusKm || 5) / 2)));
  
  let results = hotelCatalog.filter((hotel) => cells.includes(hotel.h3Index) && matchesHotelQuery(hotel, query));

  // Score and enhance results with H3 optimization
  results = results.map((hotel) => {
    const score = scoreHotel(hotel.id, hotel.lat, hotel.lng, 200, query); // base price $200
    return {
      ...hotel,
      dynamicPrice: score.recommendedPrice,
      attractionScore: Math.round(score.overallScore * 100),
    };
  });

  // Sort by attraction score + dynamic pricing
  return results.sort((a, b) => (b.attractionScore || 0) - (a.attractionScore || 0));
}

export function reserveHotelRoom(payload: ReservationPayload) {
  const hotel = hotelCatalog.find((item) => item.id === payload.hotelId) ?? hotelCatalog[0];
  const roomNumber = `R-${Math.floor(Math.random() * 900 + 100)}`;
  const reservationId = uuidv4();

  return {
    reservationId,
    guestId: payload.guestId,
    hotel,
    roomNumber,
    checkInDate: payload.checkInDate,
    nights: payload.nights,
    digitalKey: `otelai-key:${reservationId}`,
    createdAt: new Date().toISOString(),
  };
}
