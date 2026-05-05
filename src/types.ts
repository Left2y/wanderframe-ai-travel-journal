export type GpsPoint = {
  lat: number;
  lon: number;
};

export type PhotoAsset = {
  id: string;
  fileName: string;
  thumbnailUrl: string;
  previewUrl: string;
  capturedAt: string;
  gps?: GpsPoint;
  width: number;
  height: number;
  localScore: number;
  selected: boolean;
  candidate: boolean;
  source: "seed" | "upload";
};

export type RoutePoint = {
  id: string;
  lat?: number;
  lon?: number;
  time?: string;
  name: string;
  photoIds: string[];
};

export type TripDay = {
  id: string;
  dateKey: string;
  label: string;
  enabled: boolean;
  photoIds: string[];
  routePoints: RoutePoint[];
  caption: string;
};

export type TripDraft = {
  title: string;
  dateRange: string;
  introCaption: string;
  days: TripDay[];
};

export type StyleKey = "coral" | "green" | "sand" | "ink" | "sky";

export type LayoutSettings = {
  style: StyleKey;
  showPolaroids: boolean;
  showTapes: boolean;
  showHandwriting: boolean;
  showMap: boolean;
};

export type AiTripDraftResponse = {
  provider: string;
  privacy: {
    receivedPhotos: number;
    receivedOriginals: number;
    receivedOnlyCandidateThumbnails: boolean;
  };
  selectedPhotoIds: string[];
  title: string;
  introCaption: string;
  days: Array<{
    id: string;
    dateKey: string;
    caption: string;
    spotLabels: Array<{ id: string; name: string }>;
  }>;
};
