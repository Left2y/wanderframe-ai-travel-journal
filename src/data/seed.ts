import type { PhotoAsset, TripDraft } from "../types";
import { buildTripDraft } from "../utils/trip";

const seedBase = [
  {
    id: "demo-haizi",
    fileName: "生成素材-高山湖泊.png",
    thumbnailUrl: "/demo-photos-generated/generated-haizi.png",
    capturedAt: "2026-03-27T11:42:00",
    gps: { lat: 31.082, lon: 102.946 },
    width: 1024,
    height: 1365,
    score: 93
  },
  {
    id: "demo-lake",
    fileName: "生成素材-雾气森林.png",
    thumbnailUrl: "/demo-photos-generated/generated-lake.png",
    capturedAt: "2026-03-27T14:04:00",
    gps: { lat: 31.091, lon: 102.954 },
    width: 1400,
    height: 1050,
    score: 96
  },
  {
    id: "demo-forest-portrait",
    fileName: "生成素材-雪山弯道.png",
    thumbnailUrl: "/demo-photos-generated/generated-forest.png",
    capturedAt: "2026-03-28T15:00:00",
    gps: { lat: 31.137, lon: 102.989 },
    width: 1024,
    height: 1365,
    score: 91
  },
  {
    id: "demo-swing",
    fileName: "生成素材-山谷公路.png",
    thumbnailUrl: "/demo-photos-generated/generated-swing.png",
    capturedAt: "2026-03-28T15:16:00",
    gps: { lat: 31.139, lon: 102.992 },
    width: 1024,
    height: 1365,
    score: 88
  },
  {
    id: "demo-snow-sign",
    fileName: "生成素材-日落山谷.png",
    thumbnailUrl: "/demo-photos-generated/generated-snow-sign.png",
    capturedAt: "2026-03-29T11:02:00",
    gps: { lat: 31.222, lon: 102.974 },
    width: 1400,
    height: 788,
    score: 95
  },
  {
    id: "demo-snow-portrait",
    fileName: "生成素材-湖边木屋.png",
    thumbnailUrl: "/demo-photos-generated/generated-snow-portrait.png",
    capturedAt: "2026-03-28T16:43:00",
    gps: { lat: 31.151, lon: 102.996 },
    width: 1024,
    height: 1365,
    score: 94
  },
  {
    id: "demo-mountain",
    fileName: "生成素材-旅行桌面.png",
    thumbnailUrl: "/demo-photos-generated/generated-mountain.png",
    capturedAt: "2026-03-30T14:12:00",
    gps: { lat: 31.258, lon: 102.915 },
    width: 1400,
    height: 1050,
    score: 92
  },
  {
    id: "demo-road-portrait",
    fileName: "生成素材-山脊远景.png",
    thumbnailUrl: "/demo-photos-generated/generated-road.png",
    capturedAt: "2026-03-30T15:25:00",
    gps: { lat: 31.263, lon: 102.908 },
    width: 1400,
    height: 1050,
    score: 90
  }
];

export const seedPhotos: PhotoAsset[] = seedBase.map((photo, index) => ({
  id: photo.id,
  fileName: photo.fileName,
  thumbnailUrl: photo.thumbnailUrl,
  previewUrl: photo.thumbnailUrl,
  capturedAt: photo.capturedAt,
  gps: photo.gps,
  width: photo.width,
  height: photo.height,
  localScore: photo.score,
  selected: index < 8,
  candidate: true,
  source: "seed"
}));

export function createSeedTrip(): TripDraft {
  const draft = buildTripDraft(seedPhotos);
  const dayNames = [
    "高山海子",
    "雪地森林",
    "理小路雪景",
    "雪山公路"
  ];
  return {
    ...draft,
    title: "川西 4 日雪山手帐",
    introCaption:
      "从蓝绿色海子到雪山公路，把这几天的光、风和停留都收进一张手帐长图。",
    days: draft.days.map((day, index) => ({
      ...day,
      routePoints: day.routePoints.map((point, pointIndex) => ({
        ...point,
        name: pointIndex === 0 ? dayNames[index] || point.name : point.name
      })),
      caption:
        [
          "水色像玻璃一样清，第一天的节奏从湖边慢慢展开。",
          "雪地、树林和人像刚好凑成这一趟最柔软的记忆。",
          "路牌、雾气和雪山同框，是路上最有旅行感的一站。",
          "公路尽头还是雪山，把返程前的风景认真留住。"
        ][index] || day.caption
    }))
  };
}
