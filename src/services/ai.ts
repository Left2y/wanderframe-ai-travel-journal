import type { AiTripDraftResponse, PhotoAsset, TripDraft } from "../types";

export async function requestTripDraft(photos: PhotoAsset[], trip: TripDraft) {
  const candidates = photos
    .filter((photo) => photo.candidate)
    .map((photo) => ({
      id: photo.id,
      fileName: photo.fileName,
      thumbnailUrl: photo.thumbnailUrl,
      capturedAt: photo.capturedAt,
      gps: photo.gps,
      width: photo.width,
      height: photo.height,
      localScore: photo.localScore
    }));

  const days = trip.days.map((day) => ({
    id: day.id,
    dateKey: day.dateKey,
    label: day.label,
    photoIds: day.photoIds,
    routePoints: day.routePoints.map((point) => ({
      id: point.id,
      lat: point.lat,
      lon: point.lon,
      time: point.time,
      name: point.name,
      photoIds: point.photoIds
    }))
  }));

  const response = await fetch("/api/ai/trip-draft", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ candidates, days })
  });

  if (!response.ok) {
    throw new Error(`云端 AI 草稿生成失败，状态码 ${response.status}。`);
  }

  return (await response.json()) as AiTripDraftResponse;
}
