export type ActivityPlaceSource = "CATALOG" | "USER" | "EVENT";

export interface PlaceSelectionCatalogOrUser {
  source: "CATALOG" | "USER";
  placeId: string;
  version: string;
  occurrenceDate?: undefined;
}

export interface PlaceSelectionEvent {
  source: "EVENT";
  placeId: string;
  version: string;
  occurrenceDate: string;
}

export type PlaceSelection = PlaceSelectionCatalogOrUser | PlaceSelectionEvent;

export interface ActivityPlaceSnapshot {
  name: string;
  address: string | null;
  city: string | null;
  capturedAt: string;
}

export interface SavedActivityPlace {
  source: ActivityPlaceSource;
  sourceId: string;
  snapshot: ActivityPlaceSnapshot;
}

export interface EventPlaceResource {
  eventId: string;
  occurrenceDate: string;
  scope: "OCCURRENCE";
  place: SavedActivityPlace | null;
  effectiveLocation: string | null;
  version: string;
}

export interface InteractionPlaceResource {
  place: SavedActivityPlace | null;
  version: string;
}
