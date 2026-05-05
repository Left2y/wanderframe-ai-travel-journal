import type { GpsPoint } from "../types";

type ExifResult = {
  capturedAt?: string;
  gps?: GpsPoint;
};

type TiffReader = {
  view: DataView;
  little: boolean;
  base: number;
};

const TAG_DATE_TIME = 0x0132;
const TAG_EXIF_IFD = 0x8769;
const TAG_GPS_IFD = 0x8825;
const TAG_DATE_TIME_ORIGINAL = 0x9003;

const GPS_LAT_REF = 0x0001;
const GPS_LAT = 0x0002;
const GPS_LON_REF = 0x0003;
const GPS_LON = 0x0004;

const TYPE_SIZES: Record<number, number> = {
  1: 1,
  2: 1,
  3: 2,
  4: 4,
  5: 8,
  7: 1,
  9: 4,
  10: 8
};

function getUint16(reader: TiffReader, offset: number) {
  return reader.view.getUint16(offset, reader.little);
}

function getUint32(reader: TiffReader, offset: number) {
  return reader.view.getUint32(offset, reader.little);
}

function getInt32(reader: TiffReader, offset: number) {
  return reader.view.getInt32(offset, reader.little);
}

function valueOffset(reader: TiffReader, entryOffset: number) {
  const type = getUint16(reader, entryOffset + 2);
  const count = getUint32(reader, entryOffset + 4);
  const bytes = (TYPE_SIZES[type] || 1) * count;
  return bytes <= 4 ? entryOffset + 8 : reader.base + getUint32(reader, entryOffset + 8);
}

function readAscii(reader: TiffReader, entryOffset: number) {
  const count = getUint32(reader, entryOffset + 4);
  const offset = valueOffset(reader, entryOffset);
  let output = "";
  for (let index = 0; index < count; index += 1) {
    const code = reader.view.getUint8(offset + index);
    if (code === 0) break;
    output += String.fromCharCode(code);
  }
  return output.trim();
}

function readRational(reader: TiffReader, offset: number) {
  const numerator = getUint32(reader, offset);
  const denominator = getUint32(reader, offset + 4);
  return denominator ? numerator / denominator : 0;
}

function readSignedRational(reader: TiffReader, offset: number) {
  const numerator = getInt32(reader, offset);
  const denominator = getInt32(reader, offset + 4);
  return denominator ? numerator / denominator : 0;
}

function readNumber(reader: TiffReader, entryOffset: number) {
  const type = getUint16(reader, entryOffset + 2);
  const offset = valueOffset(reader, entryOffset);
  if (type === 3) return getUint16(reader, offset);
  if (type === 4) return getUint32(reader, offset);
  if (type === 5) return readRational(reader, offset);
  if (type === 9) return getInt32(reader, offset);
  if (type === 10) return readSignedRational(reader, offset);
  return 0;
}

function readDms(reader: TiffReader, entryOffset: number) {
  const offset = valueOffset(reader, entryOffset);
  const degrees = readRational(reader, offset);
  const minutes = readRational(reader, offset + 8);
  const seconds = readRational(reader, offset + 16);
  return degrees + minutes / 60 + seconds / 3600;
}

function readIfd(reader: TiffReader, ifdOffset: number) {
  const offset = reader.base + ifdOffset;
  const entries = getUint16(reader, offset);
  const tags = new Map<number, number>();
  for (let index = 0; index < entries; index += 1) {
    const entryOffset = offset + 2 + index * 12;
    tags.set(getUint16(reader, entryOffset), entryOffset);
  }
  return tags;
}

function parseExifDate(raw?: string) {
  if (!raw) return undefined;
  const match = raw.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return undefined;
  const [, year, month, day, hour, minute, second] = match;
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

function parseGps(reader: TiffReader, gpsIfdOffset: number): GpsPoint | undefined {
  const gpsTags = readIfd(reader, gpsIfdOffset);
  const latEntry = gpsTags.get(GPS_LAT);
  const lonEntry = gpsTags.get(GPS_LON);
  if (!latEntry || !lonEntry) return undefined;

  const latRef = gpsTags.get(GPS_LAT_REF) ? readAscii(reader, gpsTags.get(GPS_LAT_REF)!) : "N";
  const lonRef = gpsTags.get(GPS_LON_REF) ? readAscii(reader, gpsTags.get(GPS_LON_REF)!) : "E";
  const lat = readDms(reader, latEntry) * (latRef.toUpperCase().startsWith("S") ? -1 : 1);
  const lon = readDms(reader, lonEntry) * (lonRef.toUpperCase().startsWith("W") ? -1 : 1);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return undefined;
  return { lat, lon };
}

export function parseExif(buffer: ArrayBuffer): ExifResult {
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return {};

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset);
    const size = view.getUint16(offset + 2);
    if (marker === 0xffe1) {
      const headerOffset = offset + 4;
      const header = String.fromCharCode(
        view.getUint8(headerOffset),
        view.getUint8(headerOffset + 1),
        view.getUint8(headerOffset + 2),
        view.getUint8(headerOffset + 3)
      );
      if (header !== "Exif") return {};

      const base = headerOffset + 6;
      const endian = String.fromCharCode(view.getUint8(base), view.getUint8(base + 1));
      const little = endian === "II";
      const reader = { view, little, base };
      const firstIfdOffset = getUint32(reader, base + 4);
      const rootTags = readIfd(reader, firstIfdOffset);
      const exifIfdPointer = rootTags.get(TAG_EXIF_IFD);
      const gpsIfdPointer = rootTags.get(TAG_GPS_IFD);

      let capturedAt = rootTags.get(TAG_DATE_TIME)
        ? parseExifDate(readAscii(reader, rootTags.get(TAG_DATE_TIME)!))
        : undefined;

      if (exifIfdPointer) {
        const exifTags = readIfd(reader, readNumber(reader, exifIfdPointer));
        const originalEntry = exifTags.get(TAG_DATE_TIME_ORIGINAL);
        capturedAt = originalEntry ? parseExifDate(readAscii(reader, originalEntry)) : capturedAt;
      }

      return {
        capturedAt,
        gps: gpsIfdPointer ? parseGps(reader, readNumber(reader, gpsIfdPointer)) : undefined
      };
    }

    if (size < 2) break;
    offset += 2 + size;
  }

  return {};
}
