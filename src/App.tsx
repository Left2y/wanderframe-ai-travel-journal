import {
  BringToFront,
  Copy,
  Download,
  Frame,
  Group,
  Hand,
  ImagePlus,
  Layers3,
  Maximize2,
  MousePointer2,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Ungroup,
  UploadCloud,
  Wand2,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ChangeEvent,
  CSSProperties,
  PointerEvent as ReactPointerEvent
} from "react";
import { seedPhotos } from "./data/seed";
import type { PhotoAsset } from "./types";
import { filesToPhotoAssets } from "./utils/images";

const BOARD_WIDTH = 16000;
const BOARD_HEIGHT = 12000;
const BOARD_ORIGIN_X = 7200;
const BOARD_ORIGIN_Y = 4700;
const MIN_ZOOM = 32;
const MAX_ZOOM = 150;
const SHEET_WIDTH = 1024;
const SHEET_HEIGHT = 1536;
const STICKER_SHEET = "/generated-assets/sticker-sheet-v03.png";
const PAPER_BACKGROUND = "/generated-assets/journal-paper-v01.png";
const COLLAGE_BACKGROUND = "/generated-assets/journal-collage-v02.png";
const DEMO_GROUP_ID = "group-demo-travel";

type BoardItemKind = "background" | "polaroid" | "sticker" | "person" | "text" | "note";

type StickerCrop = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
};

type BoardItem = {
  id: string;
  kind: BoardItemKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  z: number;
  src?: string;
  crop?: StickerCrop;
  photoId?: string;
  caption?: string;
  text?: string;
  groupId?: string;
  locked?: boolean;
};

type StickerDefinition = {
  id: string;
  name: string;
  crop: StickerCrop;
  w: number;
  h: number;
  rotation?: number;
};

type DragState = {
  startClientX: number;
  startClientY: number;
  origin: Record<string, { x: number; y: number }>;
};

type PanState = {
  startClientX: number;
  startClientY: number;
  startScrollLeft: number;
  startScrollTop: number;
};

type MarqueeState = {
  startClientX: number;
  startClientY: number;
  currentClientX: number;
  currentClientY: number;
  additive: boolean;
};

type CanvasTool = "select" | "pan";
type ResizeHandle = "nw" | "ne" | "sw" | "se";

type TransformState =
  | {
      type: "resize";
      itemId: string;
      handle: ResizeHandle;
      startClientX: number;
      startClientY: number;
      origin: BoardItem;
    }
  | {
      type: "rotate";
      itemId: string;
      startAngle: number;
      originRotation: number;
      centerClientX: number;
      centerClientY: number;
    };

type WebKitGestureEvent = Event & {
  scale?: number;
  clientX?: number;
  clientY?: number;
};

const stickerLibrary: StickerDefinition[] = [
  {
    id: "title-paper",
    name: "撕边标题纸",
    crop: { sx: 50, sy: 28, sw: 520, sh: 300 },
    w: 280,
    h: 162,
    rotation: -3
  },
  {
    id: "snow-mountain",
    name: "雪山湖泊贴",
    crop: { sx: 610, sy: 18, sw: 385, sh: 260 },
    w: 210,
    h: 142,
    rotation: 5
  },
  {
    id: "date-ticket",
    name: "日期票根",
    crop: { sx: 110, sy: 372, sw: 345, sh: 105 },
    w: 210,
    h: 64,
    rotation: -4
  },
  {
    id: "linen-tag",
    name: "小标签",
    crop: { sx: 530, sy: 342, sw: 365, sh: 122 },
    w: 210,
    h: 72,
    rotation: 4
  },
  {
    id: "note-paper",
    name: "空白便签",
    crop: { sx: 54, sy: 512, sw: 310, sh: 445 },
    w: 200,
    h: 286,
    rotation: 2
  },
  {
    id: "blank-polaroid",
    name: "空白拍立得",
    crop: { sx: 420, sy: 500, sw: 285, sh: 365 },
    w: 168,
    h: 216,
    rotation: -6
  },
  {
    id: "green-tape",
    name: "绿胶带",
    crop: { sx: 754, sy: 512, sw: 238, sh: 82 },
    w: 170,
    h: 58,
    rotation: -2
  },
  {
    id: "coral-tape",
    name: "粉胶带",
    crop: { sx: 754, sy: 622, sw: 238, sh: 86 },
    w: 170,
    h: 62,
    rotation: 2
  },
  {
    id: "map-fragment",
    name: "地图碎片",
    crop: { sx: 72, sy: 960, sw: 300, sh: 188 },
    w: 230,
    h: 144,
    rotation: 7
  },
  {
    id: "route-line",
    name: "路线留痕",
    crop: { sx: 396, sy: 905, sw: 265, sh: 250 },
    w: 190,
    h: 180,
    rotation: -2
  },
  {
    id: "lake-sticker",
    name: "湖水贴纸",
    crop: { sx: 600, sy: 948, sw: 380, sh: 210 },
    w: 270,
    h: 150,
    rotation: 4
  },
  {
    id: "pine-trees",
    name: "松树贴纸",
    crop: { sx: 48, sy: 1168, sw: 292, sh: 270 },
    w: 190,
    h: 176,
    rotation: -3
  },
  {
    id: "small-flower",
    name: "白花贴纸",
    crop: { sx: 326, sy: 1160, sw: 178, sh: 262 },
    w: 118,
    h: 174,
    rotation: 8
  },
  {
    id: "big-flower",
    name: "圆花贴纸",
    crop: { sx: 510, sy: 1192, sw: 140, sh: 170 },
    w: 96,
    h: 118,
    rotation: -8
  },
  {
    id: "pinecone",
    name: "松果贴纸",
    crop: { sx: 670, sy: 1185, sw: 166, sh: 178 },
    w: 112,
    h: 120,
    rotation: -12
  },
  {
    id: "camera",
    name: "相机贴纸",
    crop: { sx: 572, sy: 1390, sw: 162, sh: 120 },
    w: 122,
    h: 90,
    rotation: 6
  },
  {
    id: "location-pin",
    name: "定位贴纸",
    crop: { sx: 785, sy: 1378, sw: 120, sh: 145 },
    w: 82,
    h: 98,
    rotation: 0
  },
  {
    id: "heart",
    name: "爱心贴纸",
    crop: { sx: 822, sy: 1195, sw: 154, sh: 168 },
    w: 96,
    h: 104,
    rotation: 9
  }
];

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function createItemId(kind: BoardItemKind) {
  return `${kind}-${Date.now()}-${Math.round(Math.random() * 10000)}`;
}

function clampZoom(value: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value)));
}

function getPhoto(photoId: string | undefined, photos: PhotoAsset[]) {
  return photos.find((photo) => photo.id === photoId);
}

function makePolaroid(
  photo: PhotoAsset,
  index: number,
  x: number,
  y: number,
  w: number,
  rotation: number,
  caption: string,
  groupId = DEMO_GROUP_ID
): BoardItem {
  return {
    id: `demo-polaroid-${index}`,
    kind: "polaroid",
    name: photo.fileName,
    photoId: photo.id,
    caption,
    x,
    y,
    w,
    h: Math.round(w * 1.32),
    rotation,
    z: 20 + index,
    groupId
  };
}

function makeSticker(
  id: string,
  definitionId: string,
  x: number,
  y: number,
  scale = 1,
  rotation?: number,
  z = 10,
  groupId = DEMO_GROUP_ID
): BoardItem {
  const definition = stickerLibrary.find((item) => item.id === definitionId);
  if (!definition) throw new Error(`Unknown sticker ${definitionId}`);
  return {
    id,
    kind: "sticker",
    name: definition.name,
    crop: definition.crop,
    x,
    y,
    w: Math.round(definition.w * scale),
    h: Math.round(definition.h * scale),
    rotation: rotation ?? definition.rotation ?? 0,
    z,
    groupId
  };
}

function createInitialItems(): BoardItem[] {
  const initialItems: BoardItem[] = [
    {
      id: "demo-paper-background",
      kind: "background",
      name: "AI 手帐纸张背景",
      src: PAPER_BACKGROUND,
      x: 780,
      y: 135,
      w: 760,
      h: 1280,
      rotation: 0,
      z: 1,
      groupId: DEMO_GROUP_ID
    },
    makeSticker("demo-title-paper", "title-paper", 846, 176, 1.28, -2, 3),
    {
      id: "demo-title",
      kind: "text",
      name: "标题",
      text: "川西雪山\n拼贴手帐",
      x: 910,
      y: 222,
      w: 330,
      h: 150,
      rotation: -1,
      z: 24,
      groupId: DEMO_GROUP_ID
    },
    {
      id: "demo-date-note",
      kind: "note",
      name: "日期与引言",
      text: "3/27 - 3/30\n湖水、雪山、公路和停留的风，都贴进这一页。",
      x: 905,
      y: 382,
      w: 320,
      h: 132,
      rotation: 1,
      z: 23,
      groupId: DEMO_GROUP_ID
    },
    makePolaroid(seedPhotos[0], 0, 1288, 240, 230, 7, "海子边的清透水色"),
    makePolaroid(seedPhotos[2], 1, 878, 720, 238, -8, "雪地森林的人像"),
    makePolaroid(seedPhotos[4], 2, 1168, 882, 280, 5, "理小路雪景"),
    makePolaroid(seedPhotos[6], 3, 1018, 1118, 258, -4, "返程前的雪山"),
    {
      id: "demo-person",
      kind: "person",
      name: "人物白边贴纸",
      photoId: seedPhotos[7].id,
      caption: "人物贴纸",
      x: 1312,
      y: 662,
      w: 225,
      h: 250,
      rotation: 8,
      z: 35,
      groupId: DEMO_GROUP_ID
    },
    makeSticker("demo-route", "route-line", 1008, 560, 1.48, -8, 8),
    makeSticker("demo-mountain", "snow-mountain", 1228, 512, 1.05, 3, 7),
    makeSticker("demo-lake", "lake-sticker", 806, 1038, 1.1, -5, 6),
    makeSticker("demo-pines", "pine-trees", 1310, 1134, 1.08, 4, 9),
    makeSticker("demo-ticket", "date-ticket", 1184, 165, 0.88, 5, 26),
    makeSticker("demo-map", "map-fragment", 780, 1230, 0.94, 9, 6),
    makeSticker("demo-flower", "small-flower", 742, 545, 0.95, -10, 28),
    makeSticker("demo-heart", "heart", 1436, 438, 0.72, 10, 29),
    makeSticker("demo-pin", "location-pin", 1454, 1048, 0.76, -2, 30),
    makeSticker("demo-camera", "camera", 818, 908, 0.84, -6, 30),
    makeSticker("demo-green-tape", "green-tape", 1232, 222, 1.05, -6, 31),
    makeSticker("demo-coral-tape", "coral-tape", 836, 681, 1.05, 7, 31)
  ];
  return initialItems.map((item) => ({ ...item, x: item.x - 740 }));
}

function loadCanvasImage(src: string) {
  const cached = imageCache.get(src);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`无法加载图片：${src}`));
    image.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

function drawRoundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.arcTo(x + width, y, x + width, y + height, safeRadius);
  context.arcTo(x + width, y + height, x, y + height, safeRadius);
  context.arcTo(x, y + height, x, y, safeRadius);
  context.arcTo(x, y, x + width, y, safeRadius);
  context.closePath();
}

function drawImageCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const sourceRatio = image.naturalWidth / Math.max(1, image.naturalHeight);
  const targetRatio = width / Math.max(1, height);
  let sx = 0;
  let sy = 0;
  let sw = image.naturalWidth;
  let sh = image.naturalHeight;

  if (sourceRatio > targetRatio) {
    sw = image.naturalHeight * targetRatio;
    sx = (image.naturalWidth - sw) / 2;
  } else {
    sh = image.naturalWidth / targetRatio;
    sy = (image.naturalHeight - sh) / 2;
  }

  context.drawImage(image, sx, sy, sw, sh, x, y, width, height);
}

function drawPersonCutoutPath(context: CanvasRenderingContext2D, width: number, height: number) {
  context.beginPath();
  context.moveTo(width * 0.5, height * 0.02);
  context.bezierCurveTo(width * 0.68, height * 0.02, width * 0.76, height * 0.14, width * 0.74, height * 0.31);
  context.bezierCurveTo(width * 0.85, height * 0.36, width * 0.96, height * 0.48, width * 0.96, height * 0.64);
  context.bezierCurveTo(width * 0.96, height * 0.84, width * 0.78, height * 0.99, width * 0.58, height * 0.98);
  context.bezierCurveTo(width * 0.46, height * 1.02, width * 0.25, height * 0.99, width * 0.13, height * 0.84);
  context.bezierCurveTo(width * 0.01, height * 0.68, width * 0.04, height * 0.48, width * 0.18, height * 0.38);
  context.bezierCurveTo(width * 0.25, height * 0.33, width * 0.27, height * 0.31, width * 0.26, height * 0.22);
  context.bezierCurveTo(width * 0.26, height * 0.1, width * 0.34, height * 0.02, width * 0.5, height * 0.02);
  context.closePath();
}

function drawWrappedText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  lineHeight: number,
  maxLines = 8
) {
  let lineCount = 0;
  const paragraphs = text.split("\n");

  for (const paragraph of paragraphs) {
    let line = "";
    for (const char of Array.from(paragraph)) {
      const nextLine = line + char;
      if (context.measureText(nextLine).width > width && line) {
        context.fillText(line, x, y + lineCount * lineHeight);
        lineCount += 1;
        line = char;
        if (lineCount >= maxLines) return;
      } else {
        line = nextLine;
      }
    }

    context.fillText(line, x, y + lineCount * lineHeight);
    lineCount += 1;
    if (lineCount >= maxLines) return;
  }
}

function StickerCropImage({ crop }: { crop: StickerCrop }) {
  return (
    <div className="cropSticker">
      <img
        alt=""
        src={STICKER_SHEET}
        style={{
          width: `${(SHEET_WIDTH / crop.sw) * 100}%`,
          height: `${(SHEET_HEIGHT / crop.sh) * 100}%`,
          left: `${(-crop.sx / crop.sw) * 100}%`,
          top: `${(-crop.sy / crop.sh) * 100}%`
        }}
      />
    </div>
  );
}

export default function App() {
  const [photos, setPhotos] = useState<PhotoAsset[]>(seedPhotos);
  const [items, setItems] = useState<BoardItem[]>(() => createInitialItems());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState(62);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [panState, setPanState] = useState<PanState | null>(null);
  const [marqueeState, setMarqueeState] = useState<MarqueeState | null>(null);
  const [transformState, setTransformState] = useState<TransformState | null>(null);
  const [isDropping, setIsDropping] = useState(false);
  const [uploadNote, setUploadNote] = useState("已载入 demo 照片与 AI 免扣素材");
  const [exporting, setExporting] = useState(false);
  const [assetsOpen, setAssetsOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [canvasTool, setCanvasTool] = useState<CanvasTool>("select");
  const viewportRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoom);
  const gestureStartZoomRef = useRef(zoom);
  const spacePressedRef = useRef(false);

  const scale = zoom / 100;
  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds]
  );
  const primaryItem = selectedItems[0];
  const sortedItems = useMemo(() => [...items].sort((a, b) => a.z - b.z), [items]);
  const maxZ = useMemo(() => Math.max(...items.map((item) => item.z), 0), [items]);
  const activeGroupId = primaryItem?.groupId;
  const groupedCount = activeGroupId
    ? items.filter((item) => item.groupId === activeGroupId).length
    : 0;

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    requestAnimationFrame(() => focusItemsInViewport(items, { fit: false }));
  }, []);

  useEffect(() => {
    if (!dragState) return;
    const activeDrag = dragState;

    function handlePointerMove(event: globalThis.PointerEvent) {
      const deltaX = (event.clientX - activeDrag.startClientX) / scale;
      const deltaY = (event.clientY - activeDrag.startClientY) / scale;

      setItems((current) =>
        current.map((item) => {
          const origin = activeDrag.origin[item.id];
          if (!origin) return item;
          return {
            ...item,
            x: Math.round(origin.x + deltaX),
            y: Math.round(origin.y + deltaY)
          };
        })
      );
    }

    function handlePointerUp() {
      setDragState(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [dragState, scale]);

  useEffect(() => {
    if (!panState) return;
    const activePan = panState;

    function handlePointerMove(event: globalThis.PointerEvent) {
      const viewport = viewportRef.current;
      if (!viewport) return;
      viewport.scrollLeft = activePan.startScrollLeft - (event.clientX - activePan.startClientX);
      viewport.scrollTop = activePan.startScrollTop - (event.clientY - activePan.startClientY);
    }

    function handlePointerUp() {
      setPanState(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [panState]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select, [contenteditable='true']")) return;
      spacePressedRef.current = true;
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") spacePressedRef.current = false;
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  useEffect(() => {
    if (!marqueeState) return;
    const activeMarquee = marqueeState;

    function handlePointerMove(event: globalThis.PointerEvent) {
      setMarqueeState((current) =>
        current
          ? {
              ...current,
              currentClientX: event.clientX,
              currentClientY: event.clientY
            }
          : current
      );
    }

    function handlePointerUp(event: globalThis.PointerEvent) {
      finishMarqueeSelection(activeMarquee, event.clientX, event.clientY);
      setMarqueeState(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [marqueeState, items, selectedIds]);

  useEffect(() => {
    if (!transformState) return;
    const activeTransform = transformState;

    function handlePointerMove(event: globalThis.PointerEvent) {
      if (activeTransform.type === "resize") {
        const deltaX = (event.clientX - activeTransform.startClientX) / scale;
        const deltaY = (event.clientY - activeTransform.startClientY) / scale;
        const minSize = activeTransform.origin.kind === "text" ? 72 : 44;

        setItems((current) =>
          current.map((item) => {
            if (item.id !== activeTransform.itemId) return item;

            let nextX = activeTransform.origin.x;
            let nextY = activeTransform.origin.y;
            let nextW = activeTransform.origin.w;
            let nextH = activeTransform.origin.h;

            if (activeTransform.handle.includes("e")) {
              nextW = activeTransform.origin.w + deltaX;
            }
            if (activeTransform.handle.includes("s")) {
              nextH = activeTransform.origin.h + deltaY;
            }
            if (activeTransform.handle.includes("w")) {
              nextW = activeTransform.origin.w - deltaX;
              nextX = activeTransform.origin.x + deltaX;
            }
            if (activeTransform.handle.includes("n")) {
              nextH = activeTransform.origin.h - deltaY;
              nextY = activeTransform.origin.y + deltaY;
            }

            if (nextW < minSize) {
              if (activeTransform.handle.includes("w")) {
                nextX = activeTransform.origin.x + activeTransform.origin.w - minSize;
              }
              nextW = minSize;
            }

            if (nextH < minSize) {
              if (activeTransform.handle.includes("n")) {
                nextY = activeTransform.origin.y + activeTransform.origin.h - minSize;
              }
              nextH = minSize;
            }

            return {
              ...item,
              x: Math.round(nextX),
              y: Math.round(nextY),
              w: Math.round(nextW),
              h: Math.round(nextH)
            };
          })
        );
        return;
      }

      const currentAngle = Math.atan2(
        event.clientY - activeTransform.centerClientY,
        event.clientX - activeTransform.centerClientX
      );
      const rotation =
        activeTransform.originRotation + ((currentAngle - activeTransform.startAngle) * 180) / Math.PI;

      setItems((current) =>
        current.map((item) =>
          item.id === activeTransform.itemId ? { ...item, rotation: Math.round(rotation) } : item
        )
      );
    }

    function handlePointerUp() {
      setTransformState(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [transformState, scale]);

  async function handleFiles(files: FileList | File[]) {
    setUploadNote("正在读取照片缩略图");
    const { assets, errors } = await filesToPhotoAssets(files);

    if (!assets.length && errors.length) {
      setUploadNote(errors.join("，"));
      return;
    }

    setPhotos((current) => [...assets, ...current]);
    const startPoint = getViewportDropPoint(560, 520);
    const placedItems = assets.slice(0, 6).map((photo, index) =>
      makePolaroid(
        photo,
        Date.now() + index,
        startPoint.x + index * 86,
        startPoint.y + index * 92,
        index % 2 === 0 ? 220 : 245,
        index % 2 === 0 ? -6 : 5,
        photo.fileName.replace(/\.[^.]+$/, ""),
        undefined
      )
    );
    placedItems.forEach((item, index) => {
      item.id = createItemId("polaroid");
      item.z = maxZ + index + 1;
    });
    setItems((current) => [...current, ...placedItems]);
    setSelectedIds(placedItems.map((item) => item.id));
    setUploadNote(
      errors.length
        ? `已加入 ${assets.length} 张，${errors.length} 张未能读取`
        : `已加入 ${assets.length} 张照片`
    );
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) void handleFiles(event.target.files);
    event.target.value = "";
  }

  function setZoomWithAnchor(nextZoomValue: number, clientX?: number, clientY?: number) {
    const viewport = viewportRef.current;
    const nextZoom = clampZoom(nextZoomValue);
    const currentZoom = zoomRef.current;
    const currentScale = currentZoom / 100;

    if (!viewport) {
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
      return;
    }

    const rect = viewport.getBoundingClientRect();
    const anchorX = typeof clientX === "number" ? clientX - rect.left : viewport.clientWidth / 2;
    const anchorY = typeof clientY === "number" ? clientY - rect.top : viewport.clientHeight / 2;
    const worldX = (viewport.scrollLeft + anchorX) / currentScale;
    const worldY = (viewport.scrollTop + anchorY) / currentScale;

    zoomRef.current = nextZoom;
    setZoom(nextZoom);
    requestAnimationFrame(() => {
      const nextScale = nextZoom / 100;
      viewport.scrollLeft = Math.max(0, worldX * nextScale - anchorX);
      viewport.scrollTop = Math.max(0, worldY * nextScale - anchorY);
    });
  }

  function getViewportInsets(viewport: HTMLDivElement) {
    const compact = viewport.clientWidth < 1080;
    return {
      left: assetsOpen && !compact ? 356 : 32,
      right: inspectorOpen && !compact ? 344 : 32,
      top: 96,
      bottom: 76
    };
  }

  function getCanvasPointForItem(item: BoardItem) {
    return {
      x: BOARD_ORIGIN_X + item.x,
      y: BOARD_ORIGIN_Y + item.y
    };
  }

  function focusItemsInViewport(
    targetItems: BoardItem[],
    options: { fit: boolean; maxZoom?: number } = { fit: true }
  ) {
    const viewport = viewportRef.current;
    if (!viewport || !targetItems.length) return;

    const minX = Math.min(...targetItems.map((item) => getCanvasPointForItem(item).x));
    const minY = Math.min(...targetItems.map((item) => getCanvasPointForItem(item).y));
    const maxX = Math.max(...targetItems.map((item) => getCanvasPointForItem(item).x + item.w));
    const maxY = Math.max(...targetItems.map((item) => getCanvasPointForItem(item).y + item.h));
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);
    const insets = getViewportInsets(viewport);
    const safeWidth = Math.max(260, viewport.clientWidth - insets.left - insets.right);
    const safeHeight = Math.max(260, viewport.clientHeight - insets.top - insets.bottom);
    const nextZoom = options.fit
      ? clampZoom(Math.min((safeWidth / width) * 100, (safeHeight / height) * 100, options.maxZoom ?? 96))
      : zoomRef.current;

    zoomRef.current = nextZoom;
    setZoom(nextZoom);
    requestAnimationFrame(() => {
      const nextScale = nextZoom / 100;
      viewport.scrollLeft = Math.max(
        0,
        (minX + width / 2) * nextScale - (insets.left + safeWidth / 2)
      );
      viewport.scrollTop = Math.max(
        0,
        (minY + height / 2) * nextScale - (insets.top + safeHeight / 2)
      );
    });
  }

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    function handleTrackpadZoom(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();

      const deltaModeMultiplier = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 120 : 1;
      const normalizedDelta = event.deltaY * deltaModeMultiplier;
      const zoomFactor = Math.exp(-normalizedDelta * 0.002);
      setZoomWithAnchor(zoomRef.current * zoomFactor, event.clientX, event.clientY);
    }

    function handleGestureStart(event: Event) {
      event.preventDefault();
      gestureStartZoomRef.current = zoomRef.current;
    }

    function handleGestureChange(event: Event) {
      const gestureEvent = event as WebKitGestureEvent;
      if (!gestureEvent.scale) return;
      event.preventDefault();
      setZoomWithAnchor(
        gestureStartZoomRef.current * gestureEvent.scale,
        gestureEvent.clientX,
        gestureEvent.clientY
      );
    }

    viewport.addEventListener("wheel", handleTrackpadZoom, { passive: false });
    viewport.addEventListener("gesturestart", handleGestureStart, { passive: false });
    viewport.addEventListener("gesturechange", handleGestureChange, { passive: false });

    return () => {
      viewport.removeEventListener("wheel", handleTrackpadZoom);
      viewport.removeEventListener("gesturestart", handleGestureStart);
      viewport.removeEventListener("gesturechange", handleGestureChange);
    };
  }, []);

  function getViewportDropPoint(width: number, height: number) {
    const viewport = viewportRef.current;
    if (!viewport) {
      return { x: 620, y: 360 };
    }

    return {
      x: Math.round((viewport.scrollLeft + viewport.clientWidth / 2) / scale - BOARD_ORIGIN_X - width / 2),
      y: Math.round((viewport.scrollTop + viewport.clientHeight / 2) / scale - BOARD_ORIGIN_Y - height / 2)
    };
  }

  function fitCanvasToItems(targetItems = selectedItems.length ? selectedItems : items) {
    focusItemsInViewport(targetItems, { fit: true });
  }

  function clientPointToWorld(clientX: number, clientY: number) {
    const viewport = viewportRef.current;
    if (!viewport) return { x: 0, y: 0 };
    const rect = viewport.getBoundingClientRect();
    const activeScale = zoomRef.current / 100;
    return {
      x: (viewport.scrollLeft + clientX - rect.left) / activeScale - BOARD_ORIGIN_X,
      y: (viewport.scrollTop + clientY - rect.top) / activeScale - BOARD_ORIGIN_Y
    };
  }

  function finishMarqueeSelection(marquee: MarqueeState, endClientX: number, endClientY: number) {
    const moved =
      Math.abs(endClientX - marquee.startClientX) + Math.abs(endClientY - marquee.startClientY);

    if (moved < 8) {
      if (!marquee.additive) setSelectedIds([]);
      return;
    }

    const start = clientPointToWorld(marquee.startClientX, marquee.startClientY);
    const end = clientPointToWorld(endClientX, endClientY);
    const rect = {
      left: Math.min(start.x, end.x),
      right: Math.max(start.x, end.x),
      top: Math.min(start.y, end.y),
      bottom: Math.max(start.y, end.y)
    };
    const hitIds = items
      .filter((item) => {
        const itemRect = {
          left: item.x,
          right: item.x + item.w,
          top: item.y,
          bottom: item.y + item.h
        };
        return !(
          itemRect.right < rect.left ||
          itemRect.left > rect.right ||
          itemRect.bottom < rect.top ||
          itemRect.top > rect.bottom
        );
      })
      .map((item) => item.id);
    const selectionIds = expandIdsToGroups(hitIds);

    if (marquee.additive) {
      setSelectedIds((current) => Array.from(new Set([...current, ...selectionIds])));
    } else {
      setSelectedIds(selectionIds);
    }
    setUploadNote(selectionIds.length ? `框选 ${selectionIds.length} 个元素` : "未框选到元素");
  }

  function getGroupMemberIds(groupId: string | undefined) {
    if (!groupId) return [];
    return items.filter((candidate) => candidate.groupId === groupId).map((candidate) => candidate.id);
  }

  function expandIdsToGroups(ids: string[]) {
    const expanded = new Set<string>();

    ids.forEach((id) => {
      const item = items.find((candidate) => candidate.id === id);
      if (!item) return;

      if (item.groupId) {
        getGroupMemberIds(item.groupId).forEach((groupId) => expanded.add(groupId));
      } else {
        expanded.add(item.id);
      }
    });

    return Array.from(expanded);
  }

  function getIdsForPointer(item: BoardItem, additive: boolean) {
    const targetIds = item.groupId ? getGroupMemberIds(item.groupId) : [item.id];

    if (additive) {
      const targetSelected = targetIds.every((id) => selectedIds.includes(id));
      return targetSelected
        ? selectedIds.filter((id) => !targetIds.includes(id))
        : Array.from(new Set([...selectedIds, ...targetIds]));
    }

    return targetIds;
  }

  function handleItemPointerDown(event: ReactPointerEvent<HTMLDivElement>, item: BoardItem) {
    event.stopPropagation();
    const additive = event.shiftKey || event.metaKey;
    const nextSelection = getIdsForPointer(item, additive);
    setSelectedIds(nextSelection);

    const movingIds = nextSelection.filter((id) => !items.find((target) => target.id === id)?.locked);
    if (!movingIds.length) return;

    const origin = movingIds.reduce<Record<string, { x: number; y: number }>>((acc, id) => {
      const target = items.find((candidate) => candidate.id === id);
      if (target) acc[id] = { x: target.x, y: target.y };
      return acc;
    }, {});

    setDragState({
      startClientX: event.clientX,
      startClientY: event.clientY,
      origin
    });
  }

  function handleResizePointerDown(
    event: ReactPointerEvent<HTMLButtonElement>,
    item: BoardItem,
    handle: ResizeHandle
  ) {
    event.preventDefault();
    event.stopPropagation();
    if (item.locked) return;

    setSelectedIds([item.id]);
    setTransformState({
      type: "resize",
      itemId: item.id,
      handle,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origin: { ...item }
    });
  }

  function handleRotatePointerDown(event: ReactPointerEvent<HTMLButtonElement>, item: BoardItem) {
    event.preventDefault();
    event.stopPropagation();
    if (item.locked) return;

    const viewport = viewportRef.current;
    if (!viewport) return;

    const rect = viewport.getBoundingClientRect();
    const activeScale = zoomRef.current / 100;
    const centerClientX =
      rect.left + (BOARD_ORIGIN_X + item.x + item.w / 2) * activeScale - viewport.scrollLeft;
    const centerClientY =
      rect.top + (BOARD_ORIGIN_Y + item.y + item.h / 2) * activeScale - viewport.scrollTop;

    setSelectedIds([item.id]);
    setTransformState({
      type: "rotate",
      itemId: item.id,
      startAngle: Math.atan2(event.clientY - centerClientY, event.clientX - centerClientX),
      originRotation: item.rotation,
      centerClientX,
      centerClientY
    });
  }

  function addSticker(definition: StickerDefinition) {
    const offset = (items.length % 8) * 24;
    const point = getViewportDropPoint(definition.w, definition.h);
    const item: BoardItem = {
      id: createItemId("sticker"),
      kind: "sticker",
      name: definition.name,
      crop: definition.crop,
      x: point.x + offset,
      y: point.y + offset,
      w: definition.w,
      h: definition.h,
      rotation: definition.rotation ?? 0,
      z: maxZ + 1
    };
    setItems((current) => [...current, item]);
    setSelectedIds([item.id]);
  }

  function addPhotoAsPolaroid(photo: PhotoAsset) {
    const offset = (items.length % 7) * 34;
    const width = photo.width > photo.height ? 280 : 230;
    const point = getViewportDropPoint(width, Math.round(width * 1.32));
    const item = makePolaroid(
      photo,
      Date.now(),
      point.x + offset,
      point.y + offset,
      width,
      offset % 2 === 0 ? -5 : 5,
      photo.fileName.replace(/\.[^.]+$/, ""),
      undefined
    );
    item.id = createItemId("polaroid");
    item.z = maxZ + 1;
    setItems((current) => [...current, item]);
    setSelectedIds([item.id]);
  }

  function addPhotoAsPerson(photo: PhotoAsset) {
    const point = getViewportDropPoint(220, 260);
    const item: BoardItem = {
      id: createItemId("person"),
      kind: "person",
      name: "人物白边贴纸",
      photoId: photo.id,
      caption: "人物贴纸",
      x: point.x + (items.length % 5) * 28,
      y: point.y + (items.length % 5) * 28,
      w: 220,
      h: 260,
      rotation: 5,
      z: maxZ + 1
    };
    setItems((current) => [...current, item]);
    setSelectedIds([item.id]);
  }

  function addTextItem(kind: "text" | "note") {
    const width = kind === "text" ? 260 : 260;
    const height = kind === "text" ? 120 : 140;
    const point = getViewportDropPoint(width, height);
    const item: BoardItem = {
      id: createItemId(kind),
      kind,
      name: kind === "text" ? "文字" : "便签",
      text: kind === "text" ? "新的手写标题" : "这一段路值得被贴在这里。",
      x: point.x + (items.length % 5) * 24,
      y: point.y + (items.length % 5) * 24,
      w: width,
      h: height,
      rotation: kind === "text" ? -2 : 2,
      z: maxZ + 1
    };
    setItems((current) => [...current, item]);
    setSelectedIds([item.id]);
  }

  function addBackground(src: string, name: string) {
    const width = src === COLLAGE_BACKGROUND ? 620 : 760;
    const height = src === COLLAGE_BACKGROUND ? 1306 : 1280;
    const point = getViewportDropPoint(width, height);
    const item: BoardItem = {
      id: createItemId("background"),
      kind: "background",
      name,
      src,
      x: point.x + (items.length % 3) * 32,
      y: point.y + (items.length % 3) * 32,
      w: width,
      h: height,
      rotation: 0,
      z: maxZ + 1
    };
    setItems((current) => [...current, item]);
    setSelectedIds([item.id]);
  }

  function updateSelected(patch: Partial<BoardItem>) {
    setItems((current) =>
      current.map((item) => (selectedIds.includes(item.id) ? { ...item, ...patch } : item))
    );
  }

  function updatePrimaryText(text: string) {
    if (!primaryItem) return;
    setItems((current) =>
      current.map((item) => (item.id === primaryItem.id ? { ...item, text } : item))
    );
  }

  function removeSelected() {
    if (!selectedIds.length) return;
    setItems((current) => current.filter((item) => !selectedIds.includes(item.id)));
    setSelectedIds([]);
    setUploadNote("已删除选中元素");
  }

  function duplicateSelected() {
    if (!selectedItems.length) return;
    const copies = selectedItems.map((item, index) => ({
      ...item,
      id: createItemId(item.kind),
      x: item.x + 44,
      y: item.y + 44,
      z: maxZ + index + 1,
      groupId: undefined
    }));
    setItems((current) => [...current, ...copies]);
    setSelectedIds(copies.map((item) => item.id));
    setUploadNote(`已复制 ${copies.length} 个元素`);
  }

  function bringSelectedToFront() {
    if (!selectedIds.length) return;
    setItems((current) => {
      let nextZ = Math.max(...current.map((item) => item.z), 0) + 1;
      return current.map((item) =>
        selectedIds.includes(item.id) ? { ...item, z: nextZ++ } : item
      );
    });
  }

  function groupSelected() {
    if (selectedIds.length < 2) {
      setUploadNote("至少选择 2 个元素才能打组");
      return;
    }

    const groupId = `group-${Date.now()}`;
    setItems((current) =>
      current.map((item) => (selectedIds.includes(item.id) ? { ...item, groupId } : item))
    );
    setUploadNote(`已将 ${selectedIds.length} 个元素打组`);
  }

  function selectGroup(groupId: string | undefined) {
    if (!groupId) return;
    const groupIds = items.filter((item) => item.groupId === groupId).map((item) => item.id);
    setSelectedIds(groupIds);
    setUploadNote(`已选中整组 ${groupIds.length} 个元素`);
  }

  function ungroupSelected() {
    const groupIds = new Set(
      selectedItems.map((item) => item.groupId).filter((groupId): groupId is string => Boolean(groupId))
    );

    if (!groupIds.size) {
      setUploadNote("当前选区没有可解组的元素");
      return;
    }

    setItems((current) =>
      current.map((item) => (item.groupId && groupIds.has(item.groupId) ? { ...item, groupId: undefined } : item))
    );
    setUploadNote(`已解组 ${groupIds.size} 个组`);
  }

  async function drawCanvasItem(
    context: CanvasRenderingContext2D,
    item: BoardItem,
    exportPhotos: PhotoAsset[],
    minX: number,
    minY: number,
    exportScale: number
  ) {
    context.save();
    context.translate(
      (item.x - minX + item.w / 2) * exportScale,
      (item.y - minY + item.h / 2) * exportScale
    );
    context.rotate((item.rotation * Math.PI) / 180);
    context.scale(exportScale, exportScale);
    context.translate(-item.w / 2, -item.h / 2);

    if (item.kind === "background" && item.src) {
      const image = await loadCanvasImage(item.src);
      drawRoundRect(context, 0, 0, item.w, item.h, 22);
      context.clip();
      drawImageCover(context, image, 0, 0, item.w, item.h);
    }

    if (item.kind === "sticker" && item.crop) {
      const sheet = await loadCanvasImage(STICKER_SHEET);
      context.drawImage(
        sheet,
        item.crop.sx,
        item.crop.sy,
        item.crop.sw,
        item.crop.sh,
        0,
        0,
        item.w,
        item.h
      );
    }

    if (item.kind === "polaroid") {
      const photo = getPhoto(item.photoId, exportPhotos);
      if (photo) {
        context.shadowColor = "rgba(54, 39, 27, 0.20)";
        context.shadowBlur = 22;
        context.shadowOffsetY = 14;
        context.fillStyle = "#fffdf8";
        context.fillRect(0, 0, item.w, item.h);
        context.shadowColor = "transparent";

        const framePad = Math.max(14, item.w * 0.07);
        const captionSpace = Math.max(46, item.h * 0.19);
        const image = await loadCanvasImage(photo.thumbnailUrl);
        drawImageCover(
          context,
          image,
          framePad,
          framePad,
          item.w - framePad * 2,
          item.h - framePad * 2 - captionSpace
        );
        context.fillStyle = "#40362f";
        context.font =
          "600 17px \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", sans-serif";
        drawWrappedText(
          context,
          item.caption || "旅行照片",
          framePad,
          item.h - captionSpace + 24,
          item.w - framePad * 2,
          22,
          2
        );
      }
    }

    if (item.kind === "person") {
      const photo = getPhoto(item.photoId, exportPhotos);
      if (photo) {
        const image = await loadCanvasImage(photo.thumbnailUrl);
        context.shadowColor = "rgba(45, 35, 27, 0.18)";
        context.shadowBlur = 22;
        context.shadowOffsetY = 14;
        context.strokeStyle = "#fffdf8";
        context.lineWidth = 20;
        drawPersonCutoutPath(context, item.w, item.h);
        context.stroke();
        context.shadowColor = "transparent";
        context.save();
        drawPersonCutoutPath(context, item.w, item.h);
        context.clip();
        drawImageCover(context, image, 0, 0, item.w, item.h);
        context.restore();
        context.strokeStyle = "#fffdf8";
        context.lineWidth = 12;
        drawPersonCutoutPath(context, item.w, item.h);
        context.stroke();
      }
    }

    if (item.kind === "text") {
      context.fillStyle = "#2d2924";
      context.font =
        "800 46px \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", sans-serif";
      drawWrappedText(context, item.text || "", 0, 44, item.w, 52, 4);
    }

    if (item.kind === "note") {
      context.fillStyle = "rgba(255, 247, 235, 0.92)";
      drawRoundRect(context, 0, 0, item.w, item.h, 8);
      context.fill();
      context.fillStyle = "#463d35";
      context.font =
        "600 24px \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", sans-serif";
      drawWrappedText(context, item.text || "", 18, 34, item.w - 36, 32, 4);
    }

    context.restore();
  }

  async function exportSelectedGroup() {
    const exportIds = selectedIds.length ? selectedIds : items.map((item) => item.id);
    const exportItems = items
      .filter((item) => exportIds.includes(item.id))
      .sort((a, b) => a.z - b.z);

    if (!exportItems.length) {
      setUploadNote("请先选择需要导出的元素");
      return;
    }

    setExporting(true);
    try {
      const margin = 72;
      const minX = Math.min(...exportItems.map((item) => item.x)) - margin;
      const minY = Math.min(...exportItems.map((item) => item.y)) - margin;
      const maxX = Math.max(...exportItems.map((item) => item.x + item.w)) + margin;
      const maxY = Math.max(...exportItems.map((item) => item.y + item.h)) + margin;
      const exportScale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil((maxX - minX) * exportScale);
      canvas.height = Math.ceil((maxY - minY) * exportScale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("当前浏览器不支持导出画布。");

      context.fillStyle = "#f6f2ea";
      context.fillRect(0, 0, canvas.width, canvas.height);

      for (const item of exportItems) {
        await drawCanvasItem(context, item, photos, minX, minY, exportScale);
      }

      const link = document.createElement("a");
      link.download = `旅迹画板-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      setUploadNote(`已导出 ${exportItems.length} 个元素`);
    } catch (error) {
      setUploadNote(error instanceof Error ? error.message : "导出失败");
    } finally {
      setExporting(false);
    }
  }

  function renderBoardItem(item: BoardItem) {
    const photo = getPhoto(item.photoId, photos);

    if (item.kind === "background") {
      return <img className="boardBackgroundImage" alt={item.name} src={item.src} />;
    }

    if (item.kind === "polaroid" && photo) {
      return (
        <div className="polaroid">
          <div className="polaroidImage">
            <img alt={item.caption || photo.fileName} src={photo.thumbnailUrl} />
          </div>
          <span>{item.caption}</span>
        </div>
      );
    }

    if (item.kind === "person" && photo) {
      return (
        <div className="personSticker">
          <img alt={item.caption || photo.fileName} src={photo.thumbnailUrl} />
        </div>
      );
    }

    if (item.kind === "sticker" && item.crop) {
      return <StickerCropImage crop={item.crop} />;
    }

    if (item.kind === "text") {
      return <div className="textBlock">{item.text}</div>;
    }

    if (item.kind === "note") {
      return <div className="noteBlock">{item.text}</div>;
    }

    return null;
  }

  return (
    <main className="appShell">
      <header className="topbar">
        <div className="brand">
          <div className="brandMark">W</div>
          <div>
            <strong>Wanderframe</strong>
            <span>AI 旅行拼贴画板 v0.1</span>
          </div>
        </div>

        <div className="topStatus">
          <Sparkles size={16} />
          <span>{uploadNote}</span>
        </div>

        <div className="topbarActions">
          <button
            className={`toolButton panelToggle ${assetsOpen ? "activeTool" : ""}`}
            onClick={() => setAssetsOpen((value) => !value)}
          >
            <ImagePlus size={16} />
            素材
          </button>
          <button
            className={`toolButton panelToggle ${inspectorOpen ? "activeTool" : ""}`}
            onClick={() => setInspectorOpen((value) => !value)}
          >
            <Layers3 size={16} />
            属性
          </button>
          <button
            className={`toolButton panelToggle ${canvasTool === "select" ? "activeTool" : ""}`}
            onClick={() => setCanvasTool("select")}
          >
            <MousePointer2 size={16} />
            框选
          </button>
          <button
            className={`toolButton panelToggle ${canvasTool === "pan" ? "activeTool" : ""}`}
            onClick={() => setCanvasTool("pan")}
          >
            <Hand size={16} />
            平移
          </button>
          <button className="iconButton" onClick={() => setZoomWithAnchor(zoom - 8)}>
            <ZoomOut size={18} />
          </button>
          <div className="zoomLabel">{zoom}%</div>
          <input
            aria-label="画布缩放"
            className="zoomSlider"
            max={MAX_ZOOM}
            min={MIN_ZOOM}
            step={1}
            type="range"
            value={zoom}
            onChange={(event) => setZoomWithAnchor(Number(event.target.value))}
          />
          <button className="iconButton" onClick={() => setZoomWithAnchor(zoom + 8)}>
            <ZoomIn size={18} />
          </button>
          <button className="toolButton" onClick={() => fitCanvasToItems()}>
            <Maximize2 size={16} />
            适配
          </button>
          <button className="toolButton" onClick={groupSelected}>
            <Group size={17} />
            打组
          </button>
          <button className="toolButton" onClick={ungroupSelected}>
            <Ungroup size={17} />
            解组
          </button>
          <button className="exportButton" disabled={exporting} onClick={exportSelectedGroup}>
            <Download size={18} />
            {exporting ? "导出中" : selectedIds.length ? "导出选中组" : "导出当前画板"}
          </button>
        </div>
      </header>

      <section className="workspace">
        <aside className={`leftPanel ${assetsOpen ? "panelOpen" : "panelClosed"}`}>
          <label
            className={`dropzone ${isDropping ? "dropzoneActive" : ""}`}
            onDragEnter={(event) => {
              event.preventDefault();
              setIsDropping(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setIsDropping(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDropping(false);
              void handleFiles(event.dataTransfer.files);
            }}
          >
            <UploadCloud size={24} />
            <strong>上传挑好的旅行照片</strong>
            <span>本地生成缩略图，不默认上传原图</span>
            <input accept="image/*" multiple type="file" onChange={handleFileInput} />
          </label>

          <section className="panelSection">
            <div className="sectionTitle">
              <ImagePlus size={16} />
              <span>照片</span>
            </div>
            <div className="photoGrid">
              {photos.map((photo) => (
                <div className="photoTile" key={photo.id}>
                  <img alt={photo.fileName} src={photo.thumbnailUrl} />
                  <div className="photoTileActions">
                    <button onClick={() => addPhotoAsPolaroid(photo)}>
                      <Frame size={14} />
                      拍立得
                    </button>
                    <button onClick={() => addPhotoAsPerson(photo)}>
                      <MousePointer2 size={14} />
                      抠图
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="panelSection">
            <div className="sectionTitle">
              <Palette size={16} />
              <span>AI 素材</span>
            </div>
            <div className="assetButtons">
              <button onClick={() => addBackground(PAPER_BACKGROUND, "纸张背景")}>
                <Layers3 size={15} />
                纸张背景
              </button>
              <button onClick={() => addBackground(COLLAGE_BACKGROUND, "整页灵感背景")}>
                <Wand2 size={15} />
                灵感背景
              </button>
              <button onClick={() => addTextItem("text")}>
                <Type size={15} />
                标题
              </button>
              <button onClick={() => addTextItem("note")}>
                <Plus size={15} />
                便签
              </button>
            </div>
            <div className="stickerPalette">
              {stickerLibrary.map((definition) => (
                <button
                  aria-label={definition.name}
                  className="stickerButton"
                  key={definition.id}
                  title={definition.name}
                  onClick={() => addSticker(definition)}
                >
                  <StickerCropImage crop={definition.crop} />
                </button>
              ))}
            </div>
          </section>
        </aside>

        <section className="boardColumn">
          <div className="boardToolbar">
            <span>
              {selectedIds.length
                ? `选中 ${selectedIds.length} 个元素${activeGroupId ? ` · 当前组 ${groupedCount} 个` : ""}`
                : "当前画板"}
            </span>
            <div>
              {activeGroupId && (
                <button onClick={() => selectGroup(activeGroupId)}>
                  <Group size={15} />
                  选择整组
                </button>
              )}
              <button onClick={duplicateSelected}>
                <Copy size={15} />
                复制
              </button>
              <button onClick={bringSelectedToFront}>
                <BringToFront size={15} />
                置顶
              </button>
              <button onClick={removeSelected}>
                <Trash2 size={15} />
                删除
              </button>
            </div>
          </div>

          <div
            className={`boardViewport ${canvasTool === "select" ? "isSelecting" : "isHandTool"} ${
              panState ? "isPanning" : ""
            } ${marqueeState ? "isMarqueeActive" : ""}`}
            ref={viewportRef}
            onPointerDown={(event) => {
              const target = event.target as HTMLElement;
              if (target.closest(".boardItem")) return;
              if (event.button !== 0 && event.button !== 1) return;
              if (canvasTool === "pan" || spacePressedRef.current || event.button === 1) {
                setSelectedIds([]);
                setPanState({
                  startClientX: event.clientX,
                  startClientY: event.clientY,
                  startScrollLeft: event.currentTarget.scrollLeft,
                  startScrollTop: event.currentTarget.scrollTop
                });
                return;
              }

              setMarqueeState({
                startClientX: event.clientX,
                startClientY: event.clientY,
                currentClientX: event.clientX,
                currentClientY: event.clientY,
                additive: event.shiftKey || event.metaKey
              });
            }}
          >
            {marqueeState && (
              <div
                className="selectionMarquee"
                style={{
                  left: Math.min(marqueeState.startClientX, marqueeState.currentClientX),
                  top: Math.min(marqueeState.startClientY, marqueeState.currentClientY),
                  width: Math.abs(marqueeState.currentClientX - marqueeState.startClientX),
                  height: Math.abs(marqueeState.currentClientY - marqueeState.startClientY)
                }}
              />
            )}
            <div
              className="boardSpace"
              style={{ width: BOARD_WIDTH * scale, height: BOARD_HEIGHT * scale }}
            >
              <div
                className="boardCanvas"
                style={{
                  width: BOARD_WIDTH,
                  height: BOARD_HEIGHT,
                  transform: `scale(${scale})`
                }}
              >
                {sortedItems.map((item) => {
                  const style: CSSProperties = {
                    width: item.w,
                    height: item.h,
                    transform: `translate(${BOARD_ORIGIN_X + item.x}px, ${BOARD_ORIGIN_Y + item.y}px) rotate(${item.rotation}deg)`,
                    zIndex: item.z
                  };

                  return (
                    <div
                      className={`boardItem ${item.kind}Item ${
                        selectedIds.includes(item.id) ? "selected" : ""
                      }`}
                      key={item.id}
                      style={style}
                      onPointerDown={(event) => handleItemPointerDown(event, item)}
                      onDoubleClick={() => selectGroup(item.groupId)}
                    >
                      {renderBoardItem(item)}
                      {selectedIds.length === 1 && selectedIds[0] === item.id && (
                        <div className="transformHandles">
                          {(["nw", "ne", "sw", "se"] as ResizeHandle[]).map((handle) => (
                            <button
                              aria-label={`缩放 ${handle}`}
                              className={`resizeHandle resizeHandle-${handle}`}
                              key={handle}
                              type="button"
                              onPointerDown={(event) => handleResizePointerDown(event, item, handle)}
                            />
                          ))}
                          <button
                            aria-label="旋转"
                            className="rotateHandle"
                            type="button"
                            onPointerDown={(event) => handleRotatePointerDown(event, item)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <aside className={`rightPanel ${inspectorOpen ? "panelOpen" : "panelClosed"}`}>
          <section className="inspectorHeader">
            <div>
              <span>属性</span>
              <strong>{primaryItem?.name || "未选择元素"}</strong>
            </div>
            <button
              onClick={() =>
                setSelectedIds(
                  items.filter((item) => item.groupId === DEMO_GROUP_ID).map((item) => item.id)
                )
              }
            >
              <RotateCcw size={15} />
              选中默认组
            </button>
          </section>

          {primaryItem ? (
            <>
              {primaryItem.groupId && (
                <section className="panelSection compactSection">
                  <div className="groupNotice">
                    <span>该元素属于一个组</span>
                    <strong>{groupedCount} 个元素</strong>
                  </div>
                  <div className="inlineActions">
                    <button onClick={() => selectGroup(primaryItem.groupId)}>
                      <Group size={15} />
                      选择整组
                    </button>
                    <button onClick={ungroupSelected}>
                      <Ungroup size={15} />
                      解组
                    </button>
                  </div>
                </section>
              )}

              <section className="panelSection compactSection">
                <div className="fieldGrid">
                  <label>
                    X
                    <input
                      type="number"
                      value={Math.round(primaryItem.x)}
                      onChange={(event) => updateSelected({ x: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    Y
                    <input
                      type="number"
                      value={Math.round(primaryItem.y)}
                      onChange={(event) => updateSelected({ y: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    宽
                    <input
                      min={40}
                      type="number"
                      value={Math.round(primaryItem.w)}
                      onChange={(event) => updateSelected({ w: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    高
                    <input
                      min={40}
                      type="number"
                      value={Math.round(primaryItem.h)}
                      onChange={(event) => updateSelected({ h: Number(event.target.value) })}
                    />
                  </label>
                </div>
                <label className="rangeField">
                  旋转 {Math.round(primaryItem.rotation)}°
                  <input
                    max={30}
                    min={-30}
                    type="range"
                    value={primaryItem.rotation}
                    onChange={(event) => updateSelected({ rotation: Number(event.target.value) })}
                  />
                </label>
              </section>

              {(primaryItem.kind === "text" || primaryItem.kind === "note") && (
                <section className="panelSection compactSection">
                  <div className="sectionTitle">
                    <Type size={16} />
                    <span>文字</span>
                  </div>
                  <textarea
                    value={primaryItem.text || ""}
                    onChange={(event) => updatePrimaryText(event.target.value)}
                  />
                </section>
              )}

              <section className="panelSection compactSection">
                <div className="sectionTitle">
                  <Layers3 size={16} />
                  <span>选区</span>
                </div>
                <div className="selectionList">
                  {selectedItems.map((item) => (
                    <button key={item.id} onClick={() => setSelectedIds([item.id])}>
                      <span>{item.name}</span>
                      <small>{item.kind}</small>
                    </button>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <section className="emptyInspector">
              <Hand size={22} />
            </section>
          )}
        </aside>
      </section>
    </main>
  );
}
