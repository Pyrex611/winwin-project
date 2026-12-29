import type { HotelSearchResult, SearchState } from '../../shared/types.ts';

export interface SeedRatePlan {
  id: string;
  name: string;
  nightlyPriceEur: number;
  breakfastIncluded: boolean;
  freeCancellation: boolean;
  refundable: boolean;
  payAtProperty: boolean;
}

export interface SeedRoomType {
  id: string;
  name: string;
  maxAdults: number;
  maxChildren: number;
  availableRooms: number;
  areaSqm: number;
  bedConfiguration: 'double' | 'queen' | 'king' | 'separate_twins';
  separateTwinBeds: boolean;
  bedsideReadingLights: number;
  blackoutCurtains: boolean;
  soundproofed: boolean;
  noiseAwayFromBar: boolean;
  noiseAwayFromCorridor: boolean;
  naturalLight: boolean;
  yogaFloorSpace: boolean;
  balconyOrTerrace: boolean;
  separateSeatingArea: boolean;
  rainShower: boolean;
  bathtub: boolean;
  heatedBathroomFloor: boolean;
  wifiAvailable: boolean;
  wifiQuality: 'basic' | 'strong' | 'fiber';
  workDesk: boolean;
  espressoMachine: boolean;
  airConditioning: boolean;
  miniFridge: boolean;
  petFreeRoom: boolean;
  inRoomSafe: boolean;
  ratePlans: SeedRatePlan[];
}

export interface SeedProperty {
  id: string;
  name: string;
  destinationId: string;
  city: string;
  country: string;
  neighborhood: string;
  propertyType:
    | 'boutique_hotel'
    | 'guesthouse'
    | 'townhouse_inn'
    | 'city_hotel'
    | 'resort'
    | 'aparthotel';
  familyOperated: boolean;
  chainAffiliated: boolean;
  starRating: number;
  atmosphere: Array<'quiet' | 'cozy' | 'contemporary' | 'historic' | 'minimalist' | 'adults_oriented'>;
  adultsOnly: boolean;
  staffLanguages: string[];
  coworkingLounge: boolean;
  readingRoom: boolean;
  readingRoomNaturalLight: boolean;
  freeParking: boolean;
  evCharging: boolean;
  bicycleRental: boolean;
  fitnessRoom: boolean;
  saunaOrSpa: boolean;
  swimmingPool: boolean;
  restaurantOnSite: boolean;
  frontDesk24h: boolean;
  luggageStorage: boolean;
  petFriendly: boolean;
  accessibleEntrance: boolean;
  elevator: boolean;
  ecoCertified: boolean;
  guestRating: number;
  reviewCount: number;
  distanceToCenterKm: number;
  distanceToStationKm: number;
  waterfrontOrCanal: boolean;
  imageUrl: string;
  roomTypes: SeedRoomType[];
}

export interface HotelInventoryProvider {
  search(state: SearchState, searchId: string, nowIso: string): HotelSearchResult;
}
