import type { LayoutSettings, PhotoAsset, TripDraft } from "../types";

const cardWidth = 1240;
const cardHeight = 2170;

const styleTokens = {
  coral: { accent: "#f25757", secondary: "#9aaa7b", pale: "#f7d8cf" },
  green: { accent: "#7d9464", secondary: "#f25757", pale: "#dfe9d5" },
  sand: { accent: "#d4b676", secondary: "#d45f51", pale: "#f2e3bd" },
  ink: { accent: "#3d3d3d", secondary: "#9aaa7b", pale: "#dedbd4" },
  sky: { accent: "#8db5d2", secondary: "#ef675f", pale: "#dcebf4" }
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`无法加载图片 ${src}`));
    image.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawFallbackPaper(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#f7f0e5";
  ctx.fillRect(0, 0, cardWidth, cardHeight);
  ctx.fillStyle = "rgba(67, 53, 39, 0.035)";
  for (let index = 0; index < 2400; index += 1) {
    const x = (index * 89) % cardWidth;
    const y = (index * 131) % cardHeight;
    ctx.fillRect(x, y, 1, 1);
  }
}

async function drawPaper(ctx: CanvasRenderingContext2D) {
  try {
    const paper = await loadImage("/generated-assets/journal-collage-v02.png");
    const scale = Math.max(cardWidth / paper.naturalWidth, cardHeight / paper.naturalHeight);
    const drawW = paper.naturalWidth * scale;
    const drawH = paper.naturalHeight * scale;
    ctx.drawImage(paper, (cardWidth - drawW) / 2, (cardHeight - drawH) / 2, drawW, drawH);
    ctx.fillStyle = "rgba(247, 240, 229, 0.08)";
    ctx.fillRect(0, 0, cardWidth, cardHeight);
  } catch {
    drawFallbackPaper(ctx);
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const hasCjk = /[\u3400-\u9fff]/.test(text);
  const words = hasCjk ? Array.from(text.replace(/\s+/g, "")) : text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? (hasCjk ? `${current}${word}` : `${current} ${word}`) : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawTextBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const lines = wrapText(ctx, text, maxWidth);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return lines.length * lineHeight;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let output = text;
  while (output.length > 4 && ctx.measureText(`${output}...`).width > maxWidth) {
    output = output.slice(0, -1);
  }
  return `${output.trim()}...`;
}

function photoCaption(photo: PhotoAsset | undefined, fallback: string, maxLength = 25) {
  if (!photo) return fallback;
  const clean = photo.fileName.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ").trim();
  return clean ? clean.slice(0, maxLength) : fallback;
}

function drawTape(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, rotate = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotate);
  ctx.fillStyle = "rgba(214, 190, 149, 0.68)";
  ctx.fillRect(-width / 2, -18, width, 36);
  ctx.strokeStyle = "rgba(130, 102, 64, 0.12)";
  for (let offset = -width / 2; offset < width / 2; offset += 18) {
    ctx.beginPath();
    ctx.moveTo(offset, -18);
    ctx.lineTo(offset + 8, 18);
    ctx.stroke();
  }
  ctx.restore();
}

async function drawPolaroid(
  ctx: CanvasRenderingContext2D,
  photo: PhotoAsset | undefined,
  x: number,
  y: number,
  width: number,
  height: number,
  caption: string,
  rotate: number,
  showTape: boolean
) {
  if (!photo) return;
  const image = await loadImage(photo.thumbnailUrl);
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(rotate);
  ctx.shadowColor = "rgba(45, 35, 26, 0.2)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.shadowColor = "transparent";

  const imageX = -width / 2 + 28;
  const imageY = -height / 2 + 28;
  const imageW = width - 56;
  const imageH = height - 122;
  const scale = Math.max(imageW / image.naturalWidth, imageH / image.naturalHeight);
  const drawW = image.naturalWidth * scale;
  const drawH = image.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(imageX, imageY, imageW, imageH);
  ctx.clip();
  ctx.drawImage(image, imageX + (imageW - drawW) / 2, imageY + (imageH - drawH) / 2, drawW, drawH);
  ctx.restore();

  ctx.fillStyle = "#3b3027";
  ctx.font = "32px Georgia, serif";
  ctx.fillText(caption, imageX, height / 2 - 34);
  ctx.restore();

  if (showTape) drawTape(ctx, x + width / 2, y + 2, 160, rotate + 0.05);
}

function drawMapLabels(ctx: CanvasRenderingContext2D, trip: TripDraft, x: number, y: number, width: number, height: number, accent: string) {
  const points = trip.days
    .filter((day) => day.enabled)
    .map((day) => day.routePoints[0])
    .filter(Boolean)
    .filter((point) => typeof point.lat === "number" && typeof point.lon === "number");

  ctx.save();
  ctx.translate(x, y);
  const normalized = points.length
    ? points.map((point, index) => ({
        x: width * 0.43 + Math.sin(index * 1.12) * width * 0.2,
        y: 72 + index * ((height - 144) / Math.max(1, points.length - 1)),
        label: point.name
      }))
    : trip.days.map((day, index) => ({
        x: width * 0.46 + Math.sin(index * 1.12) * width * 0.2,
        y: 72 + index * ((height - 144) / Math.max(1, trip.days.length - 1)),
        label: day.routePoints[0]?.name || day.label
      }));

  normalized.forEach((point, index) => {
    const label = fitText(ctx, point.label || `第 ${index + 1} 站`, width - point.x - 32);
    const labelW = ctx.measureText(label).width + 36;
    ctx.fillStyle = "rgba(255, 249, 238, 0.62)";
    roundRect(ctx, point.x + 14, point.y - 18, labelW, 34, 7);
    ctx.fill();
    ctx.fillStyle = `${accent}b8`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3b3027";
    ctx.font = "24px Arial, sans-serif";
    ctx.fillText(label, point.x + 30, point.y + 8);
  });
  ctx.restore();
}

export async function exportShareCard(
  photos: PhotoAsset[],
  trip: TripDraft,
  settings: LayoutSettings,
  format: "png" | "jpeg"
) {
  const token = styleTokens[settings.style];
  const selected = photos.filter((photo) => photo.selected);
  const canvas = document.createElement("canvas");
  canvas.width = cardWidth;
  canvas.height = cardHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器不支持画布导出。");

  await drawPaper(ctx);
  ctx.strokeStyle = "rgba(67, 53, 39, 0.08)";
  ctx.lineWidth = 3;
  roundRect(ctx, 52, 52, cardWidth - 104, cardHeight - 104, 34);
  ctx.stroke();

  ctx.fillStyle = "#2d261f";
  ctx.font = settings.showHandwriting ? "52px Georgia, serif" : "50px Arial, sans-serif";
  const maxTitleWidth = 520;
  const wrappedTitle = wrapText(ctx, trip.title, maxTitleWidth);
  const titleLines = wrappedTitle.slice(0, 2).map((line) => fitText(ctx, line, maxTitleWidth));
  if (wrappedTitle.length > 2) {
    const last = titleLines[titleLines.length - 1] || "";
    titleLines[titleLines.length - 1] = fitText(ctx, `${last}...`, maxTitleWidth);
  }
  titleLines.forEach((line, index) => {
    ctx.fillText(line, 132, 178 + index * 58);
  });

  const dateY = 182 + (titleLines.length - 1) * 58;
  ctx.fillStyle = "#3b3027";
  ctx.font = "28px Arial, sans-serif";
  ctx.fillText(trip.dateRange, 136, dateY + 78);

  ctx.fillStyle = "#4f4339";
  ctx.font = "29px Georgia, serif";
  drawTextBlock(ctx, trip.introCaption, 136, dateY + 154, 420, 41);

  await drawPolaroid(
    ctx,
    selected[0] || photos[0],
    712,
    154,
    336,
    448,
    photoCaption(selected[0] || photos[0], "精选瞬间"),
    0.06,
    settings.showTapes
  );

  if (settings.showMap) {
    drawMapLabels(ctx, trip, 676, 730, 424, 680, token.accent);
  }

  ctx.strokeStyle = "rgba(67, 53, 39, 0.22)";
  ctx.setLineDash([8, 13]);
  ctx.beginPath();
  ctx.moveTo(158, 705);
  ctx.lineTo(158, 1582);
  ctx.stroke();
  ctx.setLineDash([]);

  let dayY = 724;
  const visibleDays = trip.days.filter((day) => day.enabled);
  for (let index = 0; index < visibleDays.length; index += 1) {
    const day = visibleDays[index];
    ctx.fillStyle = "rgba(255, 247, 238, 0.72)";
    roundRect(ctx, 122, dayY - 31, 92, 42, 7);
    ctx.fill();
    ctx.fillStyle = "#2d261f";
    ctx.font = "24px Arial, sans-serif";
    ctx.fillText(`第 ${index + 1} 天`, 132, dayY);
    ctx.fillStyle = "#2d261f";
    ctx.font = "30px Georgia, serif";
    ctx.fillText(fitText(ctx, day.routePoints[0]?.name || day.label, 320), 246, dayY);
    ctx.fillStyle = "#5f5145";
    ctx.font = "23px Georgia, serif";
    dayY += 36 + drawTextBlock(ctx, day.caption, 246, dayY + 30, 330, 31);
    dayY += 30;
  }

  await drawPolaroid(
    ctx,
    selected[1] || selected[0] || photos[0],
    744,
    1446,
    326,
    420,
    "路线纪念照",
    -0.04,
    settings.showTapes
  );

  ctx.fillStyle = "#2d261f";
  ctx.font = "34px Georgia, serif";
  ctx.fillText("收藏这一路", 158, 1818);
  ctx.fillText("好看的瞬间。", 158, 1858);

  ctx.strokeStyle = token.secondary;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(536, 1844, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = "23px Arial, sans-serif";
  ctx.fillStyle = token.secondary;
  ctx.fillText("旅迹", 512, 1839);
  ctx.fillText("手帐", 512, 1872);

  const mime = format === "png" ? "image/png" : "image/jpeg";
  const dataUrl = canvas.toDataURL(mime, format === "jpeg" ? 0.92 : undefined);
  const link = document.createElement("a");
  link.download = `旅迹手帐-${Date.now()}.${format === "png" ? "png" : "jpg"}`;
  link.href = dataUrl;
  link.click();
}
