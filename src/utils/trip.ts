import type { PhotoAsset, RoutePoint, TripDraft, TripDay } from "../types";

const monthFormatter = new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" });

function toDateKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function toDateLabel(value: string) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return monthFormatter.format(date);
}

function spotName(index: number) {
  const names = [
    "第一站",
    "观景停留",
    "湖边步道",
    "雪山路口",
    "森林小径",
    "返程风景"
  ];
  return names[index % names.length];
}

function routePointsForDay(dayPhotos: PhotoAsset[]) {
  const gpsPhotos = dayPhotos
    .filter((photo) => photo.gps)
    .sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime());

  if (!gpsPhotos.length) return [];

  const points: RoutePoint[] = [];
  for (const photo of gpsPhotos) {
    const existing = points.find((point) => {
      if (typeof point.lat !== "number" || typeof point.lon !== "number" || !photo.gps) return false;
      return Math.abs(point.lat - photo.gps.lat) < 0.018 && Math.abs(point.lon - photo.gps.lon) < 0.018;
    });

    if (existing) {
      existing.photoIds.push(photo.id);
    } else {
      points.push({
        id: `route-${photo.id}`,
        lat: photo.gps?.lat,
        lon: photo.gps?.lon,
        time: photo.capturedAt,
        name: spotName(points.length),
        photoIds: [photo.id]
      });
    }
  }

  return points.slice(0, 7);
}

export function dateRangeLabel(days: TripDay[]) {
  if (!days.length) return "添加照片开始生成";
  const first = days[0].dateKey;
  const last = days[days.length - 1].dateKey;
  if (first === last) return toDateLabel(first);
  return `${toDateLabel(first)} - ${toDateLabel(last)}`;
}

export function markCandidatePhotos(photos: PhotoAsset[]) {
  const byDay = new Map<string, PhotoAsset[]>();
  photos.forEach((photo) => {
    const key = toDateKey(photo.capturedAt);
    byDay.set(key, [...(byDay.get(key) || []), photo]);
  });

  const candidateIds = new Set<string>();
  for (const dayPhotos of byDay.values()) {
    const sorted = [...dayPhotos].sort((a, b) => b.localScore - a.localScore);
    sorted.slice(0, Math.min(12, Math.max(4, Math.ceil(sorted.length * 0.5)))).forEach((photo) => {
      candidateIds.add(photo.id);
    });
  }

  const global = [...photos].sort((a, b) => b.localScore - a.localScore);
  global.slice(0, Math.min(30, Math.max(8, Math.ceil(global.length * 0.4)))).forEach((photo) => {
    candidateIds.add(photo.id);
  });

  return photos.map((photo) => ({
    ...photo,
    candidate: candidateIds.has(photo.id),
    selected: photo.selected || candidateIds.has(photo.id)
  }));
}

export function buildTripDraft(photos: PhotoAsset[]): TripDraft {
  const grouped = new Map<string, PhotoAsset[]>();
  photos.forEach((photo) => {
    const key = toDateKey(photo.capturedAt);
    grouped.set(key, [...(grouped.get(key) || []), photo]);
  });

  const days: TripDay[] = [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, dayPhotos], index) => {
      const sorted = [...dayPhotos].sort(
        (a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime()
      );
      return {
        id: `day-${dateKey}`,
        dateKey,
        label: toDateLabel(dateKey),
        enabled: true,
        photoIds: sorted.map((photo) => photo.id),
        routePoints: routePointsForDay(sorted),
        caption:
          index === 0
            ? "第一天先定下旅行的节奏：几张高光照片，一段值得留下来的路线。"
            : "把路上的停留、景点和小细节收进今天的页面里。"
      };
    });

  return {
    title: days.length > 1 ? `${days.length} 日旅行手帐` : "一日旅行手帐",
    dateRange: dateRangeLabel(days),
    introCaption: "根据本地照片时间、路线痕迹和 AI 精选瞬间生成的旅行手帐。",
    days
  };
}
