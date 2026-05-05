const titlePlaces = [
  "雪山慢游手帐",
  "高原胶片日记",
  "湖泊与雪山路线",
  "川西留痕小记",
  "山路风景手帐"
];

const captionPool = [
  "雪山把云压得很低，路上的每一次停留都值得被收藏。",
  "湖水、树影和风一起变慢，适合把照片排成一页手帐。",
  "这一天的记忆很轻：几张好看的照片，一段弯弯的路线。",
  "从观景点到公路边，地图上每一个点都有自己的颜色。",
  "把冷空气、雪线和笑起来的瞬间，都放进今天的页面里。"
];

const spotNames = [
  "湖边停留",
  "雪地人像",
  "路牌打卡",
  "雪山观景",
  "森林步道",
  "公路返程",
  "海子边",
  "山谷风景"
];

function hashString(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

function formatDateRange(days = []) {
  if (!days.length) return "一日旅行";
  const labels = days.map((day) => day.label || day.dateKey).filter(Boolean);
  if (labels.length <= 1) return labels[0] || "一日旅行";
  return `${labels[0]} - ${labels[labels.length - 1]}`;
}

function pickPhotos(candidates = [], days = []) {
  const selected = new Set();

  for (const day of days) {
    const dayPhotoIds = new Set(day.photoIds || []);
    const dayPhotos = candidates
      .filter((photo) => dayPhotoIds.has(photo.id))
      .sort((a, b) => (b.localScore || 0) - (a.localScore || 0));

    for (const photo of dayPhotos.slice(0, 3)) {
      selected.add(photo.id);
    }
  }

  const globalTop = [...candidates].sort((a, b) => (b.localScore || 0) - (a.localScore || 0));
  for (const photo of globalTop) {
    if (selected.size >= Math.min(14, Math.max(6, Math.ceil(candidates.length * 0.35)))) break;
    selected.add(photo.id);
  }

  return [...selected];
}

export function createTripDraft(input = {}) {
  const candidates = Array.isArray(input.candidates) ? input.candidates : [];
  const days = Array.isArray(input.days) ? input.days : [];
  const selectedPhotoIds = pickPhotos(candidates, days);
  const seed = hashString(`${candidates.length}-${days.length}-${selectedPhotoIds.join("|")}`);
  const titleSuffix = titlePlaces[seed % titlePlaces.length];
  const dateRange = formatDateRange(days);

  return {
    provider: "mock-cloud-ai",
    privacy: {
      receivedPhotos: candidates.length,
      receivedOriginals: 0,
      receivedOnlyCandidateThumbnails: true
    },
    selectedPhotoIds,
    title: days.length > 1 ? `${days.length} 日${titleSuffix}` : titleSuffix,
    introCaption:
      days.length > 1
        ? `${dateRange}，把精选照片、路线痕迹和当天的小情绪整理成一张旅行手帐。`
        : "把精选照片、路线痕迹和当天的小情绪整理成一张旅行手帐。",
    days: days.map((day, index) => {
      const routePoints = Array.isArray(day.routePoints) ? day.routePoints : [];
      return {
        id: day.id,
        dateKey: day.dateKey,
        caption: captionPool[(seed + index) % captionPool.length],
        spotLabels: routePoints.map((point, pointIndex) => ({
          id: point.id,
          name:
            point.name ||
            spotNames[(seed + index + pointIndex) % spotNames.length] ||
            `第 ${pointIndex + 1} 站`
        }))
      };
    })
  };
}

export async function createTripDraftWithProvider(input = {}) {
  const providerUrl = process.env.AI_PROVIDER_URL;
  if (!providerUrl) return createTripDraft(input);

  try {
    const response = await fetch(providerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.AI_PROVIDER_TOKEN
          ? { Authorization: `Bearer ${process.env.AI_PROVIDER_TOKEN}` }
          : {})
      },
      body: JSON.stringify(input)
    });

    if (!response.ok) {
      throw new Error(`外部 AI 服务返回状态码 ${response.status}`);
    }

    const payload = await response.json();
    return {
      ...payload,
      provider: payload.provider || "external-cloud-ai"
    };
  } catch (error) {
    return {
      ...createTripDraft(input),
      provider: "mock-cloud-ai-fallback",
      warning: error instanceof Error ? error.message : "外部 AI 服务调用失败"
    };
  }
}

export function reverseGeocode(input = {}) {
  const points = Array.isArray(input.points) ? input.points : [];
  return {
    points: points.map((point, index) => {
      const lat = typeof point.lat === "number" ? point.lat : 0;
      const lon = typeof point.lon === "number" ? point.lon : 0;
      return {
        id: point.id || `geo-${index}`,
        name: `约 ${lat.toFixed(2)}, ${lon.toFixed(2)}`
      };
    })
  };
}
