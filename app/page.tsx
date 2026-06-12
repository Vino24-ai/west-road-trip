"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import BaiduMap, {
  BAIDU_ROUTE_CACHE_KEY,
  type PlaceCoord,
} from "./BaiduMap";
import { routeDays, type RouteDay } from "./routeData";

const STORAGE_KEY = "west-road-trip-route-v1";
const PLACE_STORAGE_KEY = "west-road-trip-place-coords-v1";
const DAY_RECORDS_STORAGE_KEY = "west-road-trip-day-records-v1";
const DAY_PHOTOS_STORAGE_KEY = "west-road-trip-day-photos-v1";
const GPX_TRACKS_STORAGE_KEY = "west-road-trip-gpx-tracks-v1";
const DAY_EXPENSES_STORAGE_KEY = "west-road-trip-day-expenses-v1";
const VIEW_MODE_STORAGE_KEY = "west-road-trip-view-mode-v1";
const MODULE_ORDER_STORAGE_KEY = "west-road-trip-module-order-v1";
const BUNDLED_SHARE_LOADED_KEY = "west-road-trip-bundled-share-loaded-v1";
const LEGACY_ROUTE_CACHE_KEY = "west-road-trip-baidu-route-cache-v1";

type ModuleKey =
  | "actual-record"
  | "expense"
  | "photo"
  | "gpx"
  | "place"
  | "map";

const DEFAULT_MODULE_ORDER: ModuleKey[] = [
  "actual-record",
  "expense",
  "photo",
  "gpx",
  "place",
  "map",
];

const MODULE_META: Record<
  ModuleKey,
  {
    label: string;
    sectionId: string;
    title: string;
    subtitle: string;
  }
> = {
  "actual-record": {
    label: "实际记录",
    sectionId: "actual-record-section",
    title: "实际记录",
    subtitle: "游记 / 路况 / 补给 / 轨迹",
  },
  expense: {
    label: "费用",
    sectionId: "expense-section",
    title: "费用记录",
    subtitle: "油费 / 过路费 / 停车 / 住宿 / 餐饮 / 门票",
  },
  photo: {
    label: "照片",
    sectionId: "photo-section",
    title: "照片管理 v1",
    subtitle: "照片文件名 / 文件夹 / 标题 / 地点 / 备注",
  },
  gpx: {
    label: "GPX",
    sectionId: "gpx-section",
    title: "GPX 轨迹 v1",
    subtitle: "导入 GPX 并在地图中显示实际轨迹",
  },
  place: {
    label: "点位",
    sectionId: "place-section",
    title: "点位搜索 / 当前路线点位校准",
    subtitle: "搜索百度点位并保存到前端点位库",
  },
  map: {
    label: "地图",
    sectionId: "map-section",
    title: "路线地图",
    subtitle: "百度地图计划路线 + GPX 实际轨迹",
  },
};

type EditableRouteDay = RouteDay & {
  waypoints?: string[];
  distanceText?: string;
  durationText?: string;
  distanceMeters?: number;
  durationSeconds?: number;
};

type EditForm = {
  title: string;
  start: string;
  end: string;
  overnight: string;
  roadsText: string;
  waypointsText: string;
  nature: string;
  highlightsText: string;
  note: string;
  isDriveDay: boolean;
  isHighIntensity: boolean;
  isReturnDay: boolean;
};

type DayRecord = {
  day: number;
  travelogue: string;
  roadCondition: string;
  supplies: string;
  photoNotes: string;
  trackNotes: string;
  actualRoute: string;
  actualDistance: string;
  actualDuration: string;
  updatedAt?: string;
};

type DayPhoto = {
  id: string;
  day: number;
  fileName: string;
  folder: string;
  title: string;
  location: string;
  takenAt: string;
  note: string;
  isFavorite: boolean;
  updatedAt?: string;
};

type GpxTrackPoint = {
  lng: number;
  lat: number;
  ele?: number;
  time?: string;
};

type GpxTrack = {
  id: string;
  day: number;
  name: string;
  fileName: string;
  pointCount: number;
  originalPointCount: number;
  distanceKm: number;
  startTime?: string;
  endTime?: string;
  importedAt: string;
  points: GpxTrackPoint[];
};

type DayExpense = {
  day: number;
  fuel: string;
  toll: string;
  parking: string;
  lodging: string;
  food: string;
  ticket: string;
  other: string;
  note: string;
  updatedAt?: string;
};

type BaiduPoiResult = {
  title: string;
  address: string;
  province: string;
  city: string;
  lng: number;
  lat: number;
  uid?: string;
};

declare global {
  interface Window {
    BMap?: any;
    BMAP_STATUS_SUCCESS?: number;
  }
}

const DEFAULT_PLACE_COORDS: Record<string, PlaceCoord> = {
  西安: {
    name: "西安",
    lng: 108.9398,
    lat: 34.3416,
    anchorType: "市政府",
    address: "西安市",
    note: "默认锚点，可在前端覆盖。",
  },
  兰州: {
    name: "兰州",
    lng: 103.8343,
    lat: 36.0611,
    anchorType: "市政府",
    address: "兰州市",
    note: "默认锚点，可在前端覆盖。",
  },
  康定: {
    name: "康定",
    lng: 101.9638,
    lat: 30.0507,
    anchorType: "市政府",
    address: "康定市",
    note: "默认锚点，可在前端覆盖。",
  },
  泸定: {
    name: "泸定",
    lng: 102.2348,
    lat: 29.9141,
    anchorType: "县政府",
    address: "泸定县",
    note: "默认锚点，可在前端覆盖。",
  },
  雅安: {
    name: "雅安",
    lng: 103.0133,
    lat: 29.9805,
    anchorType: "市政府",
    address: "雅安市",
    note: "默认锚点，可在前端覆盖。",
  },
  成都: {
    name: "成都",
    lng: 104.0668,
    lat: 30.5728,
    anchorType: "市政府",
    address: "成都市",
    note: "如果后续有还车门店，建议新增“成都还车点”。",
  },
};

function makeEmptyDayRecord(dayNo: number): DayRecord {
  return {
    day: dayNo,
    travelogue: "",
    roadCondition: "",
    supplies: "",
    photoNotes: "",
    trackNotes: "",
    actualRoute: "",
    actualDistance: "",
    actualDuration: "",
  };
}

function makeEmptyDayPhoto(dayNo: number): DayPhoto {
  return {
    id: `photo-${dayNo}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
    day: dayNo,
    fileName: "",
    folder: "",
    title: "",
    location: "",
    takenAt: "",
    note: "",
    isFavorite: false,
  };
}

function makeEmptyDayExpense(dayNo: number): DayExpense {
  return {
    day: dayNo,
    fuel: "",
    toll: "",
    parking: "",
    lodging: "",
    food: "",
    ticket: "",
    other: "",
    note: "",
  };
}

function makeTrackId(dayNo: number) {
  return `gpx-${dayNo}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function hasRecordContent(record: DayRecord) {
  return Boolean(
    record.travelogue.trim() ||
      record.roadCondition.trim() ||
      record.supplies.trim() ||
      record.photoNotes.trim() ||
      record.trackNotes.trim() ||
      record.actualRoute.trim() ||
      record.actualDistance.trim() ||
      record.actualDuration.trim()
  );
}

function hasPhotoContent(photo: DayPhoto) {
  return Boolean(
    photo.fileName.trim() ||
      photo.folder.trim() ||
      photo.title.trim() ||
      photo.location.trim() ||
      photo.takenAt.trim() ||
      photo.note.trim()
  );
}

function hasExpenseContent(expense: DayExpense) {
  return Boolean(
    expense.fuel.trim() ||
      expense.toll.trim() ||
      expense.parking.trim() ||
      expense.lodging.trim() ||
      expense.food.trim() ||
      expense.ticket.trim() ||
      expense.other.trim() ||
      expense.note.trim()
  );
}

function parseMoney(text: string) {
  const value = Number(String(text).replace(/[^\d.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function getExpenseTotal(expense: DayExpense) {
  return (
    parseMoney(expense.fuel) +
    parseMoney(expense.toll) +
    parseMoney(expense.parking) +
    parseMoney(expense.lodging) +
    parseMoney(expense.food) +
    parseMoney(expense.ticket) +
    parseMoney(expense.other)
  );
}

function toEditForm(day: EditableRouteDay): EditForm {
  return {
    title: day.title,
    start: day.start,
    end: day.end,
    overnight: day.overnight,
    roadsText: day.roads.join("，"),
    waypointsText: (day.waypoints ?? []).join("，"),
    nature: day.nature,
    highlightsText: day.highlights.join("，"),
    note: day.note ?? "",
    isDriveDay: day.isDriveDay,
    isHighIntensity: Boolean(day.isHighIntensity),
    isReturnDay: Boolean(day.isReturnDay),
  };
}

function splitTextToArray(text: string) {
  return text
    .split(/[,，、/；;\n\r]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function readLocalStorageJson(key: string) {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;

    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getObjectCount(value: unknown) {
  if (!isPlainRecord(value)) return 0;
  return Object.keys(value).length;
}

function getRouteCacheCountFromStorage() {
  return getObjectCount(readLocalStorageJson(BAIDU_ROUTE_CACHE_KEY));
}

function normalizeModuleOrder(value: unknown): ModuleKey[] {
  if (!Array.isArray(value)) return DEFAULT_MODULE_ORDER;

  const valid = value.filter((item): item is ModuleKey => {
    return DEFAULT_MODULE_ORDER.includes(item as ModuleKey);
  });

  const missing = DEFAULT_MODULE_ORDER.filter((item) => !valid.includes(item));

  return [...valid, ...missing];
}

function reorderModuleOrder(
  current: ModuleKey[],
  dragged: ModuleKey,
  target: ModuleKey
) {
  if (dragged === target) return current;

  const withoutDragged = current.filter((item) => item !== dragged);
  const targetIndex = withoutDragged.indexOf(target);

  if (targetIndex < 0) return current;

  const next = [...withoutDragged];
  next.splice(targetIndex, 0, dragged);

  return normalizeModuleOrder(next);
}

function normalizeImportedDays(value: unknown): EditableRouteDay[] | null {
  if (!Array.isArray(value)) return null;

  const normalized = value
    .map((item) => {
      if (!item || typeof item !== "object") return null;

      const day = item as Partial<EditableRouteDay>;

      if (typeof day.day !== "number") return null;
      if (typeof day.title !== "string") return null;
      if (typeof day.start !== "string") return null;
      if (typeof day.end !== "string") return null;

      return {
        ...day,
        roads: Array.isArray(day.roads) ? day.roads : [],
        highlights: Array.isArray(day.highlights) ? day.highlights : [],
        waypoints: Array.isArray(day.waypoints) ? day.waypoints : [],
        overnight: typeof day.overnight === "string" ? day.overnight : "",
        nature: typeof day.nature === "string" ? day.nature : "",
        note: typeof day.note === "string" ? day.note : undefined,
        isDriveDay: Boolean(day.isDriveDay),
        isHighIntensity: Boolean(day.isHighIntensity),
        isReturnDay: Boolean(day.isReturnDay),
      } as EditableRouteDay;
    })
    .filter(Boolean) as EditableRouteDay[];

  if (normalized.length === 0) return null;

  return normalized.sort((a, b) => a.day - b.day);
}

function normalizeImportedPlaceCoords(value: unknown): Record<string, PlaceCoord> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const result: Record<string, PlaceCoord> = {};

  for (const [key, raw] of Object.entries(value)) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;

    const item = raw as Partial<PlaceCoord>;
    const name =
      typeof item.name === "string" && item.name.trim() ? item.name.trim() : key;

    const lng = Number(item.lng);
    const lat = Number(item.lat);

    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;

    result[name] = {
      name,
      lng,
      lat,
      anchorType: typeof item.anchorType === "string" ? item.anchorType : "",
      address: typeof item.address === "string" ? item.address : "",
      note: typeof item.note === "string" ? item.note : "",
    };
  }

  return Object.keys(result).length > 0 ? result : null;
}

function normalizeImportedRouteCache(value: unknown): Record<string, unknown> | null {
  if (!isPlainRecord(value)) return null;

  const result: Record<string, unknown> = {};

  for (const [key, raw] of Object.entries(value)) {
    if (!key.trim()) continue;
    if (!isPlainRecord(raw)) continue;

    result[key] = raw;
  }

  return result;
}

function normalizeOneDayRecord(raw: unknown, fallbackDay?: number): DayRecord | null {
  if (!isPlainRecord(raw)) return null;

  const day = Number(raw.day ?? fallbackDay);

  if (!Number.isFinite(day) || day <= 0) return null;

  return {
    day,
    travelogue: typeof raw.travelogue === "string" ? raw.travelogue : "",
    roadCondition: typeof raw.roadCondition === "string" ? raw.roadCondition : "",
    supplies: typeof raw.supplies === "string" ? raw.supplies : "",
    photoNotes: typeof raw.photoNotes === "string" ? raw.photoNotes : "",
    trackNotes: typeof raw.trackNotes === "string" ? raw.trackNotes : "",
    actualRoute: typeof raw.actualRoute === "string" ? raw.actualRoute : "",
    actualDistance: typeof raw.actualDistance === "string" ? raw.actualDistance : "",
    actualDuration: typeof raw.actualDuration === "string" ? raw.actualDuration : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

function normalizeImportedDayRecords(value: unknown): Record<string, DayRecord> | null {
  const result: Record<string, DayRecord> = {};

  if (Array.isArray(value)) {
    for (const raw of value) {
      const record = normalizeOneDayRecord(raw);
      if (!record) continue;

      result[String(record.day)] = record;
    }
  } else if (isPlainRecord(value)) {
    for (const [key, raw] of Object.entries(value)) {
      const record = normalizeOneDayRecord(raw, Number(key));
      if (!record) continue;

      result[String(record.day)] = record;
    }
  } else {
    return null;
  }

  return Object.keys(result).length > 0 ? result : {};
}

function normalizeOneDayPhoto(raw: unknown, fallbackDay?: number): DayPhoto | null {
  if (!isPlainRecord(raw)) return null;

  const day = Number(raw.day ?? fallbackDay);

  if (!Number.isFinite(day) || day <= 0) return null;

  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `photo-${day}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    day,
    fileName: typeof raw.fileName === "string" ? raw.fileName : "",
    folder: typeof raw.folder === "string" ? raw.folder : "",
    title: typeof raw.title === "string" ? raw.title : "",
    location: typeof raw.location === "string" ? raw.location : "",
    takenAt: typeof raw.takenAt === "string" ? raw.takenAt : "",
    note: typeof raw.note === "string" ? raw.note : "",
    isFavorite: Boolean(raw.isFavorite),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

function normalizeImportedDayPhotos(value: unknown): Record<string, DayPhoto[]> | null {
  const result: Record<string, DayPhoto[]> = {};

  if (Array.isArray(value)) {
    for (const raw of value) {
      const photo = normalizeOneDayPhoto(raw);
      if (!photo) continue;

      const key = String(photo.day);
      result[key] = [...(result[key] ?? []), photo];
    }
  } else if (isPlainRecord(value)) {
    for (const [key, raw] of Object.entries(value)) {
      if (!Array.isArray(raw)) continue;

      const dayPhotos = raw
        .map((item) => normalizeOneDayPhoto(item, Number(key)))
        .filter(Boolean) as DayPhoto[];

      if (dayPhotos.length > 0) {
        result[String(Number(key))] = dayPhotos;
      }
    }
  } else {
    return null;
  }

  return Object.keys(result).length > 0 ? result : {};
}

function normalizeOneGpxTrack(raw: unknown, fallbackDay?: number): GpxTrack | null {
  if (!isPlainRecord(raw)) return null;

  const day = Number(raw.day ?? fallbackDay);
  if (!Number.isFinite(day) || day <= 0) return null;

  const rawPoints = Array.isArray(raw.points) ? raw.points : [];
  const points: GpxTrackPoint[] = rawPoints
    .map((item) => {
      if (!isPlainRecord(item)) return null;

      const lng = Number(item.lng);
      const lat = Number(item.lat);

      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
      if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;

      const ele = Number(item.ele);

      return {
        lng,
        lat,
        ele: Number.isFinite(ele) ? ele : undefined,
        time: typeof item.time === "string" ? item.time : undefined,
      };
    })
    .filter(Boolean) as GpxTrackPoint[];

  if (points.length === 0) return null;

  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : makeTrackId(day);

  return {
    id,
    day,
    name: typeof raw.name === "string" ? raw.name : "",
    fileName: typeof raw.fileName === "string" ? raw.fileName : "",
    pointCount: Number(raw.pointCount) || points.length,
    originalPointCount: Number(raw.originalPointCount) || Number(raw.pointCount) || points.length,
    distanceKm: Number(raw.distanceKm) || 0,
    startTime: typeof raw.startTime === "string" ? raw.startTime : undefined,
    endTime: typeof raw.endTime === "string" ? raw.endTime : undefined,
    importedAt: typeof raw.importedAt === "string" ? raw.importedAt : new Date().toISOString(),
    points,
  };
}

function normalizeImportedGpxTracks(value: unknown): Record<string, GpxTrack[]> | null {
  const result: Record<string, GpxTrack[]> = {};

  if (Array.isArray(value)) {
    for (const raw of value) {
      const track = normalizeOneGpxTrack(raw);
      if (!track) continue;

      const key = String(track.day);
      result[key] = [...(result[key] ?? []), track];
    }
  } else if (isPlainRecord(value)) {
    for (const [key, raw] of Object.entries(value)) {
      if (!Array.isArray(raw)) continue;

      const tracks = raw
        .map((item) => normalizeOneGpxTrack(item, Number(key)))
        .filter(Boolean) as GpxTrack[];

      if (tracks.length > 0) {
        result[String(Number(key))] = tracks;
      }
    }
  } else {
    return null;
  }

  return Object.keys(result).length > 0 ? result : {};
}

function normalizeOneDayExpense(raw: unknown, fallbackDay?: number): DayExpense | null {
  if (!isPlainRecord(raw)) return null;

  const day = Number(raw.day ?? fallbackDay);
  if (!Number.isFinite(day) || day <= 0) return null;

  return {
    day,
    fuel: typeof raw.fuel === "string" ? raw.fuel : "",
    toll: typeof raw.toll === "string" ? raw.toll : "",
    parking: typeof raw.parking === "string" ? raw.parking : "",
    lodging: typeof raw.lodging === "string" ? raw.lodging : "",
    food: typeof raw.food === "string" ? raw.food : "",
    ticket: typeof raw.ticket === "string" ? raw.ticket : "",
    other: typeof raw.other === "string" ? raw.other : "",
    note: typeof raw.note === "string" ? raw.note : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

function normalizeImportedDayExpenses(value: unknown): Record<string, DayExpense> | null {
  const result: Record<string, DayExpense> = {};

  if (Array.isArray(value)) {
    for (const raw of value) {
      const expense = normalizeOneDayExpense(raw);
      if (!expense) continue;

      result[String(expense.day)] = expense;
    }
  } else if (isPlainRecord(value)) {
    for (const [key, raw] of Object.entries(value)) {
      const expense = normalizeOneDayExpense(raw, Number(key));
      if (!expense) continue;

      result[String(expense.day)] = expense;
    }
  } else {
    return null;
  }

  return Object.keys(result).length > 0 ? result : {};
}

function getRoutePoints(day: EditableRouteDay) {
  return [day.start, ...(day.waypoints ?? []), day.end]
    .map((item) => item.trim())
    .filter(Boolean);
}

function getUniqueRoutePoints(day: EditableRouteDay) {
  return getRoutePoints(day).filter(
    (item, index, array) => array.indexOf(item) === index
  );
}

function areRoutePointsEqual(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  return a.every((item, index) => item === b[index]);
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function getDistanceKmBetweenPoints(a: GpxTrackPoint, b: GpxTrackPoint) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);

  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function calculateTrackDistanceKm(points: GpxTrackPoint[]) {
  if (points.length < 2) return 0;

  let total = 0;

  for (let i = 1; i < points.length; i += 1) {
    total += getDistanceKmBetweenPoints(points[i - 1], points[i]);
  }

  return total;
}

function thinTrackPoints(points: GpxTrackPoint[], maxPoints = 3000) {
  if (points.length <= maxPoints) return points;

  const step = Math.ceil(points.length / maxPoints);
  const thinned = points.filter((_, index) => index % step === 0);

  const lastPoint = points[points.length - 1];
  const hasLastPoint = thinned[thinned.length - 1] === lastPoint;

  return hasLastPoint ? thinned : [...thinned, lastPoint];
}

function getGpxNameFromDocument(doc: Document, fallback: string) {
  const nameNode =
    doc.querySelector("metadata > name") ||
    doc.querySelector("trk > name") ||
    doc.querySelector("rte > name") ||
    doc.querySelector("name");

  const name = nameNode?.textContent?.trim();

  return name || fallback.replace(/\.gpx$/i, "");
}

async function parseGpxFile(file: File, dayNo: number): Promise<GpxTrack> {
  const text = await file.text();
  const doc = new DOMParser().parseFromString(text, "application/xml");

  const parserError = doc.querySelector("parsererror");
  if (parserError) {
    throw new Error("GPX 文件解析失败：XML 格式不正确。");
  }

  const nodes = Array.from(doc.querySelectorAll("trkpt, rtept, wpt"));

  const rawPoints: GpxTrackPoint[] = nodes
    .map((node) => {
      const lat = Number(node.getAttribute("lat"));
      const lng = Number(node.getAttribute("lon"));

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const eleText = node.querySelector("ele")?.textContent ?? "";
      const ele = Number(eleText);
      const time = node.querySelector("time")?.textContent?.trim();

      return {
        lat,
        lng,
        ele: Number.isFinite(ele) ? ele : undefined,
        time: time || undefined,
      };
    })
    .filter(Boolean) as GpxTrackPoint[];

  if (rawPoints.length < 2) {
    throw new Error("GPX 文件里没有足够的轨迹点。至少需要 2 个点。");
  }

  const distanceKm = calculateTrackDistanceKm(rawPoints);
  const points = thinTrackPoints(rawPoints, 3000);

  const times = rawPoints
    .map((point) => point.time)
    .filter(Boolean) as string[];

  return {
    id: makeTrackId(dayNo),
    day: dayNo,
    name: getGpxNameFromDocument(doc, file.name),
    fileName: file.name,
    pointCount: points.length,
    originalPointCount: rawPoints.length,
    distanceKm,
    startTime: times[0],
    endTime: times[times.length - 1],
    importedAt: new Date().toISOString(),
    points,
  };
}

function getBaiduStatusText(status: unknown) {
  if (status === (window.BMAP_STATUS_SUCCESS ?? 0)) return "成功";
  if (status === 1) return "城市列表";
  if (status === 2) return "位置结果未知";
  if (status === 3) return "导航结果未知";
  if (status === 4) return "AK 或权限问题";
  if (status === 5) return "非法请求";
  if (status === 6) return "没有权限";
  if (status === 7) return "服务不可用";
  if (status === 8) return "超时";
  return `未知状态 ${String(status)}`;
}

function inferSearchCityForPoint(pointName: string, routePoints: string[]) {
  const name = pointName;
  const routeText = routePoints.join(" ");

  if (/成都/.test(name)) return "成都市";
  if (/康定|新都桥|塔公|墨石|红海子|折多山|雅拉/.test(name)) return "康定市";
  if (/泸定/.test(name)) return "泸定县";
  if (/雅安/.test(name)) return "雅安市";
  if (/理塘|兔儿山|海子山/.test(name)) return "理塘县";
  if (/稻城|亚丁|香格里拉镇/.test(name)) return "稻城县";
  if (/巴塘/.test(name)) return "巴塘县";
  if (/芒康/.test(name)) return "芒康县";

  if (/拉萨|羊湖|羊卓雍措|布达拉|大昭寺|八廓/.test(name)) return "拉萨市";
  if (/日喀则|江孜|卡若拉/.test(name)) return "日喀则市";
  if (/定日|珠峰/.test(name)) return "定日县";
  if (/萨嘎/.test(name)) return "萨嘎县";
  if (/仲巴/.test(name)) return "仲巴县";
  if (/札达|古格/.test(name)) return "札达县";
  if (/塔尔钦|冈仁波齐|玛旁雍措|拉昂措/.test(name)) return "普兰县";
  if (/狮泉河|阿里/.test(name)) return "噶尔县";
  if (/嘉黎/.test(name)) return "嘉黎县";
  if (/边坝|三色湖|尼屋/.test(name)) return "边坝县";
  if (/萨普|羊秀/.test(name)) return "比如县";
  if (/洛隆/.test(name)) return "洛隆县";
  if (/八宿|然乌/.test(name)) return "八宿县";

  if (/喀什|白沙湖|喀拉库勒|慕士塔格/.test(name)) return "喀什市";
  if (/塔县|塔什库尔干|盘龙|班迪尔/.test(name)) return "塔什库尔干塔吉克自治县";
  if (/莎车|塔莎/.test(name)) return "莎车县";
  if (/叶城|库地|麻扎/.test(name)) return "叶城县";
  if (/三十里营房|大红柳滩|康西瓦/.test(name)) return "皮山县";
  if (/阿克苏/.test(name)) return "阿克苏市";
  if (/库车/.test(name)) return "库车市";
  if (/库尔勒/.test(name)) return "库尔勒市";
  if (/吐鲁番/.test(name)) return "吐鲁番市";
  if (/哈密|星星峡/.test(name)) return "哈密市";

  if (/兰州/.test(name)) return "兰州市";
  if (/瓜州/.test(name)) return "瓜州县";
  if (/西安/.test(name)) return "西安市";

  if (/成都|康定|雅安|泸定|新都桥|理塘|稻城|亚丁/.test(routeText)) {
    return "康定市";
  }

  if (/拉萨|日喀则|萨嘎|定日|塔尔钦|札达|狮泉河|嘉黎|边坝/.test(routeText)) {
    return "拉萨市";
  }

  if (/喀什|塔县|叶城|阿克苏|吐鲁番|哈密/.test(routeText)) {
    return "喀什市";
  }

  return "全国";
}

function waitForBaiduLocalSearch(timeoutMs = 10000) {
  return new Promise<any>((resolve, reject) => {
    const startedAt = Date.now();

    const check = () => {
      if (
        window.BMap &&
        typeof window.BMap.LocalSearch === "function" &&
        typeof window.BMap.Point === "function"
      ) {
        resolve(window.BMap);
        return;
      }

      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error("百度搜索服务还没准备好。请等地图加载完成后再点搜索。"));
        return;
      }

      window.setTimeout(check, 100);
    };

    check();
  });
}

async function searchBaiduPoi(keyword: string, city: string): Promise<BaiduPoiResult[]> {
  const cleanKeyword = keyword.trim();
  const cleanCity = city.trim() || "全国";

  if (!cleanKeyword) {
    throw new Error("请先输入要搜索的点位名称。");
  }

  const BMap = await waitForBaiduLocalSearch();

  return new Promise((resolve, reject) => {
    let finished = false;

    const timer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      reject(new Error("百度点位搜索超时，请稍后重试。"));
    }, 12000);

    const localSearch = new BMap.LocalSearch(cleanCity, {
      onSearchComplete: (results: any) => {
        if (finished) return;

        finished = true;
        window.clearTimeout(timer);

        const status =
          typeof localSearch.getStatus === "function"
            ? localSearch.getStatus()
            : undefined;

        if (status !== (window.BMAP_STATUS_SUCCESS ?? 0)) {
          reject(
            new Error(
              `百度搜索失败：${getBaiduStatusText(status)}。可以换个搜索范围，例如“康定市”“成都市”“拉萨市”。`
            )
          );
          return;
        }

        const count =
          typeof results?.getCurrentNumPois === "function"
            ? Number(results.getCurrentNumPois())
            : 0;

        const items: BaiduPoiResult[] = [];

        for (let i = 0; i < count; i += 1) {
          const poi = results.getPoi(i);
          const point = poi?.point;

          if (!point) continue;

          const lng = Number(point.lng);
          const lat = Number(point.lat);

          if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;

          items.push({
            title: String(poi.title || cleanKeyword),
            address: String(poi.address || ""),
            province: String(poi.province || ""),
            city: String(poi.city || cleanCity),
            lng,
            lat,
            uid: poi.uid ? String(poi.uid) : undefined,
          });
        }

        resolve(items);
      },
    });

    localSearch.search(cleanKeyword);
  });
}

function getDayCompletion({
  day,
  record,
  photos,
  tracks,
  expense,
  placeCoords,
}: {
  day: EditableRouteDay;
  record: DayRecord;
  photos: DayPhoto[];
  tracks: GpxTrack[];
  expense: DayExpense;
  placeCoords: Record<string, PlaceCoord>;
}) {
  const routeFilled =
    !day.title.includes("新增路线") &&
    !day.start.includes("待填写") &&
    !day.end.includes("待填写") &&
    !day.overnight.includes("待填写") &&
    day.roads.length > 0 &&
    !day.roads.join("").includes("待填写");

  const mapPlanned = Boolean(day.distanceText || !day.isDriveDay);
  const hasRecord = hasRecordContent(record);
  const hasPhotos = photos.some(hasPhotoContent);
  const hasTracks = tracks.length > 0 || !day.isDriveDay;
  const hasExpense = hasExpenseContent(expense);

  const routePoints = getUniqueRoutePoints(day);
  const pointsReady =
    routePoints.length === 0 ||
    routePoints.every((point) => Boolean(placeCoords[point]));

  const items = [
    { label: "路线", done: routeFilled },
    { label: "地图", done: mapPlanned },
    { label: "记录", done: hasRecord },
    { label: "照片", done: hasPhotos },
    { label: "轨迹", done: hasTracks },
    { label: "点位", done: pointsReady },
    { label: "费用", done: hasExpense },
  ];

  const done = items.filter((item) => item.done).length;

  return {
    done,
    total: items.length,
    items,
  };
}

function getDayRisks(day: EditableRouteDay) {
  const risks: string[] = [];

  if (day.title.includes("新增路线") || day.end.includes("待填写")) {
    risks.push("路线还没完善");
  }

  if (day.overnight.includes("待填写")) {
    risks.push("住宿未填写");
  }

  if (day.isHighIntensity) {
    risks.push("强度日");
  }

  if (day.isDriveDay && day.start.trim() === day.end.trim()) {
    risks.push("自驾日但起终点相同，建议确认");
  }

  if (!day.isDriveDay && day.start.trim() !== day.end.trim() && !day.isReturnDay) {
    risks.push("非自驾日但起终点不同，建议确认");
  }

  if ((day.durationSeconds ?? 0) >= 9 * 60 * 60) {
    risks.push("百度规划驾驶时间超过 9 小时");
  }

  const highAltitudeText = `${day.title} ${day.start} ${day.end} ${day.overnight} ${(
    day.waypoints ?? []
  ).join(" ")}`;

  if (
    /塔县|三十里营房|大红柳滩|狮泉河|阿里|札达|塔尔钦|冈仁波齐|玛旁雍措|萨嘎|定日|珠峰|拉萨|嘉黎|边坝|萨普|洛隆|八宿|芒康|理塘|稻城|亚丁/.test(
      highAltitudeText
    )
  ) {
    risks.push("高海拔区域");
  }

  return risks;
}

function downloadJson(filename: string, data: unknown) {
  const content = JSON.stringify(data, null, 2);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

export default function Home() {
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [days, setDays] = useState<EditableRouteDay[]>(
    routeDays as EditableRouteDay[]
  );

  const [placeCoords, setPlaceCoords] =
    useState<Record<string, PlaceCoord>>(DEFAULT_PLACE_COORDS);

  const [dayRecords, setDayRecords] = useState<Record<string, DayRecord>>({});
  const [dayPhotos, setDayPhotos] = useState<Record<string, DayPhoto[]>>({});
  const [gpxTracks, setGpxTracks] = useState<Record<string, GpxTrack[]>>({});
  const [dayExpenses, setDayExpenses] = useState<Record<string, DayExpense>>({});
  const [moduleOrder, setModuleOrder] =
    useState<ModuleKey[]>(DEFAULT_MODULE_ORDER);
  const [draggingModule, setDraggingModule] = useState<ModuleKey | null>(null);

  const [routeCacheCount, setRouteCacheCount] = useState(0);
  const [isViewMode, setIsViewMode] = useState(false);

  const [selectedDayNo, setSelectedDayNo] = useState(1);
  const [isEditing, setIsEditing] = useState(false);

  const [editForm, setEditForm] = useState<EditForm>(() =>
    toEditForm(routeDays[0] as EditableRouteDay)
  );

  const [poiKeyword, setPoiKeyword] = useState("");
  const [poiSearchCity, setPoiSearchCity] = useState("");
  const [poiSaveName, setPoiSaveName] = useState("");
  const [poiResults, setPoiResults] = useState<BaiduPoiResult[]>([]);
  const [poiSearchMessage, setPoiSearchMessage] = useState("");
  const [isPoiSearching, setIsPoiSearching] = useState(false);

  useEffect(() => {
    const savedMode = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    setIsViewMode(savedMode === "view");

    const savedModuleOrder = readLocalStorageJson(MODULE_ORDER_STORAGE_KEY);
    const normalizedModuleOrder = normalizeModuleOrder(savedModuleOrder);
    setModuleOrder(normalizedModuleOrder);

    const saved = window.localStorage.getItem(STORAGE_KEY);

    if (saved) {
      try {
        const parsedDays = JSON.parse(saved);
        const normalizedDays = normalizeImportedDays(parsedDays);

        if (normalizedDays) {
          setDays(normalizedDays);
          setEditForm(toEditForm(normalizedDays[0]));
        }
      } catch {
        console.warn("本地路线数据读取失败，已使用默认路线。");
      }
    }

    const savedPlaces = window.localStorage.getItem(PLACE_STORAGE_KEY);

    if (savedPlaces) {
      try {
        const parsedPlaces = JSON.parse(savedPlaces);
        const normalizedPlaces = normalizeImportedPlaceCoords(parsedPlaces);

        if (normalizedPlaces) {
          setPlaceCoords({
            ...DEFAULT_PLACE_COORDS,
            ...normalizedPlaces,
          });
        }
      } catch {
        console.warn("本地点位库读取失败，已使用默认点位。");
      }
    }

    const savedRecords = window.localStorage.getItem(DAY_RECORDS_STORAGE_KEY);

    if (savedRecords) {
      try {
        const parsedRecords = JSON.parse(savedRecords);
        const normalizedRecords = normalizeImportedDayRecords(parsedRecords);

        if (normalizedRecords) {
          setDayRecords(normalizedRecords);
        }
      } catch {
        console.warn("本地实际记录读取失败，已使用空记录。");
      }
    }

    const savedPhotos = window.localStorage.getItem(DAY_PHOTOS_STORAGE_KEY);

    if (savedPhotos) {
      try {
        const parsedPhotos = JSON.parse(savedPhotos);
        const normalizedPhotos = normalizeImportedDayPhotos(parsedPhotos);

        if (normalizedPhotos) {
          setDayPhotos(normalizedPhotos);
        }
      } catch {
        console.warn("本地照片记录读取失败，已使用空照片记录。");
      }
    }

    const savedTracks = window.localStorage.getItem(GPX_TRACKS_STORAGE_KEY);

    if (savedTracks) {
      try {
        const parsedTracks = JSON.parse(savedTracks);
        const normalizedTracks = normalizeImportedGpxTracks(parsedTracks);

        if (normalizedTracks) {
          setGpxTracks(normalizedTracks);
        }
      } catch {
        console.warn("本地 GPX 轨迹读取失败，已使用空轨迹。");
      }
    }

    const savedExpenses = window.localStorage.getItem(DAY_EXPENSES_STORAGE_KEY);

    if (savedExpenses) {
      try {
        const parsedExpenses = JSON.parse(savedExpenses);
        const normalizedExpenses = normalizeImportedDayExpenses(parsedExpenses);

        if (normalizedExpenses) {
          setDayExpenses(normalizedExpenses);
        }
      } catch {
        console.warn("本地费用记录读取失败，已使用空费用记录。");
      }
    }

    setRouteCacheCount(getRouteCacheCountFromStorage());

    async function loadBundledShareData() {
      const alreadyLoaded = window.localStorage.getItem(BUNDLED_SHARE_LOADED_KEY);
      const hasUserRouteData = window.localStorage.getItem(STORAGE_KEY);

      if (alreadyLoaded || hasUserRouteData) {
        return;
      }

      try {
        const response = await fetch("/share-data.json", {
          cache: "no-store",
        });

        if (!response.ok) {
          return;
        }

        const parsed = await response.json();

        const importedDays = normalizeImportedDays(
          Array.isArray(parsed) ? parsed : parsed?.routeDays
        );

        const importedPlaceCoords = normalizeImportedPlaceCoords(
          parsed?.placeCoords
        );

        const importedDayRecords = normalizeImportedDayRecords(
          parsed?.dayRecords
        );

        const importedDayPhotos = normalizeImportedDayPhotos(
          parsed?.dayPhotos
        );

        const importedGpxTracks = normalizeImportedGpxTracks(parsed?.gpxTracks);

        const importedDayExpenses = normalizeImportedDayExpenses(
          parsed?.dayExpenses
        );

        const importedModuleOrder = normalizeModuleOrder(parsed?.moduleOrder);

        if (importedDays) {
          setDays(importedDays);
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(importedDays));
          setSelectedDayNo(importedDays[0]?.day ?? 1);
          setEditForm(toEditForm(importedDays[0]));
        }

        if (importedPlaceCoords) {
          const nextPlaceCoords = {
            ...DEFAULT_PLACE_COORDS,
            ...importedPlaceCoords,
          };

          setPlaceCoords(nextPlaceCoords);
          window.localStorage.setItem(
            PLACE_STORAGE_KEY,
            JSON.stringify(nextPlaceCoords)
          );
        }

        if (importedDayRecords !== null) {
          setDayRecords(importedDayRecords);
          window.localStorage.setItem(
            DAY_RECORDS_STORAGE_KEY,
            JSON.stringify(importedDayRecords)
          );
        }

        if (importedDayPhotos !== null) {
          setDayPhotos(importedDayPhotos);
          window.localStorage.setItem(
            DAY_PHOTOS_STORAGE_KEY,
            JSON.stringify(importedDayPhotos)
          );
        }

        if (importedGpxTracks !== null) {
          setGpxTracks(importedGpxTracks);
          window.localStorage.setItem(
            GPX_TRACKS_STORAGE_KEY,
            JSON.stringify(importedGpxTracks)
          );
        }

        if (importedDayExpenses !== null) {
          setDayExpenses(importedDayExpenses);
          window.localStorage.setItem(
            DAY_EXPENSES_STORAGE_KEY,
            JSON.stringify(importedDayExpenses)
          );
        }

        if (Array.isArray(parsed?.moduleOrder)) {
          setModuleOrder(importedModuleOrder);
          window.localStorage.setItem(
            MODULE_ORDER_STORAGE_KEY,
            JSON.stringify(importedModuleOrder)
          );
        }

        window.localStorage.setItem(BUNDLED_SHARE_LOADED_KEY, "yes");
        window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, "view");
        setIsViewMode(true);
        setIsEditing(false);
      } catch {
        console.warn("内置分享数据读取失败，继续使用默认路线。");
      }
    }

    loadBundledShareData();
  }, []);

  const selectedDay =
    days.find((day) => day.day === selectedDayNo) ?? days[0];

  const selectedRecord =
    dayRecords[String(selectedDay.day)] ?? makeEmptyDayRecord(selectedDay.day);

  const selectedPhotos = dayPhotos[String(selectedDay.day)] ?? [];
  const selectedTracks = gpxTracks[String(selectedDay.day)] ?? [];
  const selectedExpense =
    dayExpenses[String(selectedDay.day)] ?? makeEmptyDayExpense(selectedDay.day);

  const selectedRoutePoints = useMemo(() => {
    return getUniqueRoutePoints(selectedDay);
  }, [selectedDay]);

  const suggestedSearchCity = useMemo(() => {
    return inferSearchCityForPoint(selectedRoutePoints[0] ?? "", selectedRoutePoints);
  }, [selectedRoutePoints]);

  const selectedCompletion = getDayCompletion({
    day: selectedDay,
    record: selectedRecord,
    photos: selectedPhotos,
    tracks: selectedTracks,
    expense: selectedExpense,
    placeCoords,
  });

  const selectedRisks = getDayRisks(selectedDay);

  useEffect(() => {
    if (!selectedDay || isEditing) return;
    setEditForm(toEditForm(selectedDay));
  }, [selectedDayNo, selectedDay, isEditing]);

  function saveDays(nextDays: EditableRouteDay[]) {
    setDays(nextDays);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDays));
  }

  function savePlaceCoords(nextCoords: Record<string, PlaceCoord>) {
    setPlaceCoords(nextCoords);
    window.localStorage.setItem(PLACE_STORAGE_KEY, JSON.stringify(nextCoords));
  }

  function saveModuleOrder(nextOrder: ModuleKey[]) {
    const normalized = normalizeModuleOrder(nextOrder);
    setModuleOrder(normalized);
    window.localStorage.setItem(MODULE_ORDER_STORAGE_KEY, JSON.stringify(normalized));
  }

  function resetModuleOrder() {
    saveModuleOrder(DEFAULT_MODULE_ORDER);
  }

  function handleModuleDragStart(
    event: DragEvent<HTMLElement>,
    moduleKey: ModuleKey
  ) {
    if (isViewMode) return;

    setDraggingModule(moduleKey);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", moduleKey);
  }

  function handleModuleDragOver(event: DragEvent<HTMLElement>) {
    if (isViewMode) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function handleModuleDrop(
    event: DragEvent<HTMLElement>,
    targetModule: ModuleKey
  ) {
    if (isViewMode) return;

    event.preventDefault();

    const dragged =
      draggingModule ||
      (event.dataTransfer.getData("text/plain") as ModuleKey | "");

    if (!dragged || !DEFAULT_MODULE_ORDER.includes(dragged)) {
      setDraggingModule(null);
      return;
    }

    const nextOrder = reorderModuleOrder(moduleOrder, dragged, targetModule);
    saveModuleOrder(nextOrder);
    setDraggingModule(null);
  }

  function handleModuleDragEnd() {
    setDraggingModule(null);
  }

  function saveDayRecord(record: DayRecord) {
    const nextRecord: DayRecord = {
      ...record,
      updatedAt: new Date().toISOString(),
    };

    const nextRecords = {
      ...dayRecords,
      [String(record.day)]: nextRecord,
    };

    setDayRecords(nextRecords);
    window.localStorage.setItem(DAY_RECORDS_STORAGE_KEY, JSON.stringify(nextRecords));
  }

  function saveDayPhotosForDay(dayNo: number, photos: DayPhoto[]) {
    const cleanedPhotos = photos
      .map((photo) => ({
        ...photo,
        day: dayNo,
        fileName: photo.fileName.trim(),
        folder: photo.folder.trim(),
        title: photo.title.trim(),
        location: photo.location.trim(),
        takenAt: photo.takenAt.trim(),
        note: photo.note.trim(),
        updatedAt: new Date().toISOString(),
      }))
      .filter(hasPhotoContent);

    const nextPhotos = {
      ...dayPhotos,
    };

    if (cleanedPhotos.length > 0) {
      nextPhotos[String(dayNo)] = cleanedPhotos;
    } else {
      delete nextPhotos[String(dayNo)];
    }

    setDayPhotos(nextPhotos);
    window.localStorage.setItem(DAY_PHOTOS_STORAGE_KEY, JSON.stringify(nextPhotos));
  }

  function saveGpxTrackForDay(dayNo: number, track: GpxTrack) {
    const nextTracks = {
      ...gpxTracks,
      [String(dayNo)]: [...(gpxTracks[String(dayNo)] ?? []), track],
    };

    setGpxTracks(nextTracks);
    window.localStorage.setItem(GPX_TRACKS_STORAGE_KEY, JSON.stringify(nextTracks));
  }

  function deleteGpxTrack(dayNo: number, trackId: string) {
    const ok = window.confirm("确定删除这条 GPX 轨迹吗？不会删除你电脑里的原始 GPX 文件。");
    if (!ok) return;

    const nextDayTracks = (gpxTracks[String(dayNo)] ?? []).filter(
      (track) => track.id !== trackId
    );

    const nextTracks = {
      ...gpxTracks,
    };

    if (nextDayTracks.length > 0) {
      nextTracks[String(dayNo)] = nextDayTracks;
    } else {
      delete nextTracks[String(dayNo)];
    }

    setGpxTracks(nextTracks);
    window.localStorage.setItem(GPX_TRACKS_STORAGE_KEY, JSON.stringify(nextTracks));
  }

  function saveDayExpense(expense: DayExpense) {
    const nextExpense: DayExpense = {
      ...expense,
      updatedAt: new Date().toISOString(),
    };

    const nextExpenses = {
      ...dayExpenses,
    };

    if (hasExpenseContent(nextExpense)) {
      nextExpenses[String(expense.day)] = nextExpense;
    } else {
      delete nextExpenses[String(expense.day)];
    }

    setDayExpenses(nextExpenses);
    window.localStorage.setItem(DAY_EXPENSES_STORAGE_KEY, JSON.stringify(nextExpenses));
  }

  function saveAllDayRecords(nextRecords: Record<string, DayRecord>) {
    setDayRecords(nextRecords);
    window.localStorage.setItem(DAY_RECORDS_STORAGE_KEY, JSON.stringify(nextRecords));
  }

  function saveAllDayPhotos(nextPhotos: Record<string, DayPhoto[]>) {
    setDayPhotos(nextPhotos);
    window.localStorage.setItem(DAY_PHOTOS_STORAGE_KEY, JSON.stringify(nextPhotos));
  }

  function saveAllGpxTracks(nextTracks: Record<string, GpxTrack[]>) {
    setGpxTracks(nextTracks);
    window.localStorage.setItem(GPX_TRACKS_STORAGE_KEY, JSON.stringify(nextTracks));
  }

  function saveAllDayExpenses(nextExpenses: Record<string, DayExpense>) {
    setDayExpenses(nextExpenses);
    window.localStorage.setItem(DAY_EXPENSES_STORAGE_KEY, JSON.stringify(nextExpenses));
  }

  function shiftRecordsForInsert(insertAfterDayNo: number) {
    const nextRecords: Record<string, DayRecord> = {};

    for (const [key, record] of Object.entries(dayRecords)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;

      const newDayNo = oldDayNo > insertAfterDayNo ? oldDayNo + 1 : oldDayNo;

      nextRecords[String(newDayNo)] = {
        ...record,
        day: newDayNo,
      };
    }

    saveAllDayRecords(nextRecords);
  }

  function shiftPhotosForInsert(insertAfterDayNo: number) {
    const nextPhotos: Record<string, DayPhoto[]> = {};

    for (const [key, photos] of Object.entries(dayPhotos)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;

      const newDayNo = oldDayNo > insertAfterDayNo ? oldDayNo + 1 : oldDayNo;

      nextPhotos[String(newDayNo)] = photos.map((photo) => ({
        ...photo,
        day: newDayNo,
      }));
    }

    saveAllDayPhotos(nextPhotos);
  }

  function shiftTracksForInsert(insertAfterDayNo: number) {
    const nextTracks: Record<string, GpxTrack[]> = {};

    for (const [key, tracks] of Object.entries(gpxTracks)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;

      const newDayNo = oldDayNo > insertAfterDayNo ? oldDayNo + 1 : oldDayNo;

      nextTracks[String(newDayNo)] = tracks.map((track) => ({
        ...track,
        day: newDayNo,
      }));
    }

    saveAllGpxTracks(nextTracks);
  }

  function shiftExpensesForInsert(insertAfterDayNo: number) {
    const nextExpenses: Record<string, DayExpense> = {};

    for (const [key, expense] of Object.entries(dayExpenses)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;

      const newDayNo = oldDayNo > insertAfterDayNo ? oldDayNo + 1 : oldDayNo;

      nextExpenses[String(newDayNo)] = {
        ...expense,
        day: newDayNo,
      };
    }

    saveAllDayExpenses(nextExpenses);
  }

  function shiftRecordsForDelete(deleteDayNo: number) {
    const nextRecords: Record<string, DayRecord> = {};

    for (const [key, record] of Object.entries(dayRecords)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;
      if (oldDayNo === deleteDayNo) continue;

      const newDayNo = oldDayNo > deleteDayNo ? oldDayNo - 1 : oldDayNo;

      nextRecords[String(newDayNo)] = {
        ...record,
        day: newDayNo,
      };
    }

    saveAllDayRecords(nextRecords);
  }

  function shiftPhotosForDelete(deleteDayNo: number) {
    const nextPhotos: Record<string, DayPhoto[]> = {};

    for (const [key, photos] of Object.entries(dayPhotos)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;
      if (oldDayNo === deleteDayNo) continue;

      const newDayNo = oldDayNo > deleteDayNo ? oldDayNo - 1 : oldDayNo;

      nextPhotos[String(newDayNo)] = photos.map((photo) => ({
        ...photo,
        day: newDayNo,
      }));
    }

    saveAllDayPhotos(nextPhotos);
  }

  function shiftTracksForDelete(deleteDayNo: number) {
    const nextTracks: Record<string, GpxTrack[]> = {};

    for (const [key, tracks] of Object.entries(gpxTracks)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;
      if (oldDayNo === deleteDayNo) continue;

      const newDayNo = oldDayNo > deleteDayNo ? oldDayNo - 1 : oldDayNo;

      nextTracks[String(newDayNo)] = tracks.map((track) => ({
        ...track,
        day: newDayNo,
      }));
    }

    saveAllGpxTracks(nextTracks);
  }

  function shiftExpensesForDelete(deleteDayNo: number) {
    const nextExpenses: Record<string, DayExpense> = {};

    for (const [key, expense] of Object.entries(dayExpenses)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;
      if (oldDayNo === deleteDayNo) continue;

      const newDayNo = oldDayNo > deleteDayNo ? oldDayNo - 1 : oldDayNo;

      nextExpenses[String(newDayNo)] = {
        ...expense,
        day: newDayNo,
      };
    }

    saveAllDayExpenses(nextExpenses);
  }

  function addDayAfterCurrent() {
    if (isViewMode) return;

    const insertAfterDayNo = selectedDay.day;
    const newDayNo = insertAfterDayNo + 1;

    const newDay: EditableRouteDay = {
      day: newDayNo,
      title: "新增路线",
      start: selectedDay.end || selectedDay.start || "待填写",
      end: "待填写",
      overnight: "待填写",
      roads: ["待填写"],
      nature: "待编辑",
      highlights: [],
      waypoints: [],
      note: "新增日期，请点击“编辑当前天”完善路线。",
      isDriveDay: true,
      isHighIntensity: false,
      isReturnDay: false,
    };

    const nextDays = days
      .flatMap((day) => {
        if (day.day === insertAfterDayNo) {
          return [day, newDay];
        }

        if (day.day > insertAfterDayNo) {
          return [
            {
              ...day,
              day: day.day + 1,
            },
          ];
        }

        return [day];
      })
      .sort((a, b) => a.day - b.day);

    saveDays(nextDays);
    shiftRecordsForInsert(insertAfterDayNo);
    shiftPhotosForInsert(insertAfterDayNo);
    shiftTracksForInsert(insertAfterDayNo);
    shiftExpensesForInsert(insertAfterDayNo);

    setSelectedDayNo(newDayNo);
    setIsEditing(true);
    setEditForm(toEditForm(newDay));

    window.alert(`已在 D${insertAfterDayNo} 后新增 D${newDayNo}。后续天数和相关记录已自动顺延。`);
  }

  function deleteCurrentDay() {
    if (isViewMode) return;

    if (days.length <= 1) {
      window.alert("至少要保留一天，不能继续删除。");
      return;
    }

    const deleteDayNo = selectedDay.day;

    const ok = window.confirm(
      `确定删除 D${deleteDayNo} 吗？\n\n这会删除当天路线，并同步删除当天的实际记录、照片索引、GPX 轨迹和费用记录。\n\nD${deleteDayNo + 1} 之后的天数会自动往前移动。\n\n建议删除前先导出完整备份。`
    );

    if (!ok) return;

    const nextDays = days
      .filter((day) => day.day !== deleteDayNo)
      .map((day) => {
        if (day.day > deleteDayNo) {
          return {
            ...day,
            day: day.day - 1,
          };
        }

        return day;
      })
      .sort((a, b) => a.day - b.day);

    saveDays(nextDays);
    shiftRecordsForDelete(deleteDayNo);
    shiftPhotosForDelete(deleteDayNo);
    shiftTracksForDelete(deleteDayNo);
    shiftExpensesForDelete(deleteDayNo);

    const nextSelectedDayNo = Math.min(deleteDayNo, nextDays.length);
    const nextSelectedDay = nextDays.find((day) => day.day === nextSelectedDayNo) ?? nextDays[0];

    setSelectedDayNo(nextSelectedDayNo);
    setIsEditing(false);
    setEditForm(toEditForm(nextSelectedDay));

    window.alert(`已删除 D${deleteDayNo}，后续天数和相关记录已自动前移。`);
  }

  function handleSavePlaceCoord(coord: PlaceCoord) {
    const nextCoords = {
      ...placeCoords,
      [coord.name]: coord,
    };

    savePlaceCoords(nextCoords);
  }

  function handleDeletePlaceCoord(name: string) {
    const ok = window.confirm(
      `确定删除点位“${name}”吗？删除后地图会退回内置点或百度解析。`
    );
    if (!ok) return;

    const nextCoords = { ...placeCoords };
    delete nextCoords[name];

    savePlaceCoords(nextCoords);
  }

  async function handleSearchPoi(keyword: string, saveName?: string, city?: string) {
    const cleanKeyword = keyword.trim();
    const cleanSaveName = (saveName || keyword).trim();
    const cleanCity =
      (city || poiSearchCity || inferSearchCityForPoint(cleanKeyword, selectedRoutePoints)).trim();

    if (!cleanKeyword) {
      window.alert("请先输入要搜索的点位名称。");
      return;
    }

    try {
      setIsPoiSearching(true);
      setPoiKeyword(cleanKeyword);
      setPoiSaveName(cleanSaveName);
      setPoiSearchCity(cleanCity);
      setPoiResults([]);
      setPoiSearchMessage(`正在百度搜索：${cleanKeyword}｜范围：${cleanCity}`);

      const results = await searchBaiduPoi(cleanKeyword, cleanCity);

      setPoiResults(results);

      if (results.length === 0) {
        setPoiSearchMessage(
          `没有搜到“${cleanKeyword}”。可以换搜索范围，例如“康定市”“四川省”“全国”。`
        );
        return;
      }

      setPoiSearchMessage(
        `找到 ${results.length} 个候选结果。请选择最准确的一个保存到点位库。`
      );
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      setPoiSearchMessage(text);
      setPoiResults([]);
    } finally {
      setIsPoiSearching(false);
    }
  }

  function savePoiResultToLibrary(result: BaiduPoiResult, mode: "saveName" | "resultName") {
    const name =
      mode === "saveName"
        ? (poiSaveName.trim() || result.title.trim())
        : result.title.trim();

    if (!name) {
      window.alert("保存名称不能为空。");
      return;
    }

    handleSavePlaceCoord({
      name,
      lng: result.lng,
      lat: result.lat,
      anchorType: "百度搜索",
      address: [result.province, result.city, result.address]
        .filter(Boolean)
        .join(" "),
      note: `由百度搜索结果“${result.title}”保存。`,
    });

    setPoiSearchMessage(`已保存点位：${name}。地图会优先使用这个坐标。`);
  }

  function handleSelectDay(dayNo: number) {
    setSelectedDayNo(dayNo);
    setIsEditing(false);
    setPoiResults([]);
    setPoiSearchMessage("");
    setRouteCacheCount(getRouteCacheCountFromStorage());
  }

  function scrollToSection(sectionId: string) {
    const element = document.getElementById(sectionId);

    if (!element) return;

    element.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function toggleViewMode() {
    const next = !isViewMode;
    setIsViewMode(next);
    setIsEditing(false);
    setDraggingModule(null);
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next ? "view" : "edit");
  }

  function handleEditCurrentDay() {
    if (isViewMode) return;
    setEditForm(toEditForm(selectedDay));
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setEditForm(toEditForm(selectedDay));
    setIsEditing(false);
  }

  function handleSaveEdit() {
    const oldRoutePoints = getUniqueRoutePoints(selectedDay);
    const nextWaypoints = splitTextToArray(editForm.waypointsText);

    const draftDay: EditableRouteDay = {
      ...selectedDay,
      title: editForm.title.trim() || `${editForm.start} → ${editForm.end}`,
      start: editForm.start.trim(),
      end: editForm.end.trim(),
      overnight: editForm.overnight.trim(),
      roads: splitTextToArray(editForm.roadsText),
      waypoints: nextWaypoints,
      nature: editForm.nature.trim(),
      highlights: splitTextToArray(editForm.highlightsText),
      note: editForm.note.trim() || undefined,
      isDriveDay: editForm.isDriveDay,
      isHighIntensity: editForm.isHighIntensity,
      isReturnDay: editForm.isReturnDay,
    };

    const nextRoutePoints = getUniqueRoutePoints(draftDay);
    const routeChanged =
      !areRoutePointsEqual(oldRoutePoints, nextRoutePoints) ||
      selectedDay.isDriveDay !== draftDay.isDriveDay;

    const nextDay: EditableRouteDay = routeChanged
      ? {
          ...draftDay,
          distanceText: undefined,
          durationText: undefined,
          distanceMeters: undefined,
          durationSeconds: undefined,
        }
      : draftDay;

    const nextDays = days.map((day) =>
      day.day === selectedDay.day ? nextDay : day
    );

    saveDays(nextDays);
    setIsEditing(false);
  }

  function handleRouteCalculated(info: {
    distanceText: string;
    durationText: string;
    distanceMeters?: number;
    durationSeconds?: number;
  }) {
    setRouteCacheCount(getRouteCacheCountFromStorage());

    const current = days.find((day) => day.day === selectedDay.day);

    if (!current) return;

    const hasNoChange =
      current.distanceText === info.distanceText &&
      current.durationText === info.durationText &&
      current.distanceMeters === info.distanceMeters &&
      current.durationSeconds === info.durationSeconds;

    if (hasNoChange) return;

    const nextDays = days.map((day) => {
      if (day.day !== selectedDay.day) return day;

      return {
        ...day,
        distanceText: info.distanceText,
        durationText: info.durationText,
        distanceMeters: info.distanceMeters,
        durationSeconds: info.durationSeconds,
      };
    });

    saveDays(nextDays);
  }

  function resetToDefaultRoute() {
    const ok = window.confirm(
      "确定恢复默认路线吗？这会覆盖你在网页里保存的路线修改，但不会删除点位库、路线缓存、实际记录、照片记录、GPX 轨迹、费用记录和模块顺序。"
    );
    if (!ok) return;

    window.localStorage.removeItem(STORAGE_KEY);
    setDays(routeDays as EditableRouteDay[]);
    setSelectedDayNo(1);
    setIsEditing(false);
    setEditForm(toEditForm(routeDays[0] as EditableRouteDay));
  }

  function resetPlaceCoords() {
    const ok = window.confirm(
      "确定恢复默认点位库吗？这会覆盖你保存过的点位坐标。"
    );
    if (!ok) return;

    savePlaceCoords(DEFAULT_PLACE_COORDS);
  }

  function resetRouteCache() {
    const ok = window.confirm(
      "确定清除全部百度路线缓存吗？清除后已规划路线图会消失，需要手动重新规划。路线文字、点位库、实际记录、照片记录、GPX 轨迹和费用记录不会删除。"
    );
    if (!ok) return;

    window.localStorage.removeItem(BAIDU_ROUTE_CACHE_KEY);
    window.localStorage.removeItem(LEGACY_ROUTE_CACHE_KEY);
    setRouteCacheCount(0);

    window.alert("全部路线缓存已清除。");
  }

  function resetAllDayRecords() {
    const ok = window.confirm(
      "确定清空全部每日实际记录吗？这会删除游记、路况、补给和轨迹备注。照片索引、GPX 轨迹和费用记录不会删除。建议先导出完整备份。"
    );
    if (!ok) return;

    window.localStorage.removeItem(DAY_RECORDS_STORAGE_KEY);
    setDayRecords({});
  }

  function resetAllDayPhotos() {
    const ok = window.confirm(
      "确定清空全部照片索引吗？这只会删除网页里的照片记录，不会删除你电脑里的真实照片文件。建议先导出完整备份。"
    );
    if (!ok) return;

    window.localStorage.removeItem(DAY_PHOTOS_STORAGE_KEY);
    setDayPhotos({});
  }

  function resetAllGpxTracks() {
    const ok = window.confirm(
      "确定清空全部 GPX 轨迹吗？这只会删除网页里的轨迹数据，不会删除你电脑里的原始 GPX 文件。建议先导出完整备份。"
    );
    if (!ok) return;

    window.localStorage.removeItem(GPX_TRACKS_STORAGE_KEY);
    setGpxTracks({});
  }

  function resetAllDayExpenses() {
    const ok = window.confirm(
      "确定清空全部费用记录吗？这会删除油费、过路费、住宿费、餐饮费等费用数据。建议先导出完整备份。"
    );
    if (!ok) return;

    window.localStorage.removeItem(DAY_EXPENSES_STORAGE_KEY);
    setDayExpenses({});
  }

  function exportRouteJson() {
    const routeCache = readLocalStorageJson(BAIDU_ROUTE_CACHE_KEY) ?? {};
    const legacyRouteCache = readLocalStorageJson(LEGACY_ROUTE_CACHE_KEY);

    const backup: Record<string, unknown> = {
      version: 11,
      backupType: "west-road-trip-full-backup",
      exportedAt: new Date().toISOString(),
      localStorageKeys: {
        routeDays: STORAGE_KEY,
        placeCoords: PLACE_STORAGE_KEY,
        dayRecords: DAY_RECORDS_STORAGE_KEY,
        dayPhotos: DAY_PHOTOS_STORAGE_KEY,
        gpxTracks: GPX_TRACKS_STORAGE_KEY,
        dayExpenses: DAY_EXPENSES_STORAGE_KEY,
        moduleOrder: MODULE_ORDER_STORAGE_KEY,
        baiduRouteCache: BAIDU_ROUTE_CACHE_KEY,
      },
      routeDays: days,
      placeCoords,
      dayRecords,
      dayPhotos,
      gpxTracks,
      dayExpenses,
      moduleOrder,
      baiduRouteCache: routeCache,
    };

    if (legacyRouteCache) {
      backup.legacyBaiduRouteCacheV1 = legacyRouteCache;
    }

    downloadJson("west-road-trip-full-backup.json", backup);
  }

  function exportShareJson() {
    const shareDays = days.map((day) => ({
      day: day.day,
      title: day.title,
      start: day.start,
      end: day.end,
      overnight: "",
      roads: day.roads,
      nature: day.nature,
      highlights: day.highlights,
      waypoints: day.waypoints ?? [],
      note: "",
      isDriveDay: day.isDriveDay,
      isReturnDay: day.isReturnDay,
      isHighIntensity: day.isHighIntensity,
      distanceText: day.distanceText,
      durationText: day.durationText,
    }));

    const shareRecords = Object.fromEntries(
      Object.entries(dayRecords).map(([key, record]) => [
        key,
        {
          day: record.day,
          travelogue: record.travelogue,
          roadCondition: record.roadCondition,
          actualRoute: record.actualRoute,
          actualDistance: record.actualDistance,
          actualDuration: record.actualDuration,
          updatedAt: record.updatedAt,
          supplies: "",
          photoNotes: "",
          trackNotes: "",
        },
      ])
    );

    const sharePhotos = Object.fromEntries(
      Object.entries(dayPhotos).map(([key, photos]) => [
        key,
        photos.map((photo) => ({
          id: photo.id,
          day: photo.day,
          fileName: "",
          folder: "",
          title: photo.title,
          location: photo.location,
          takenAt: photo.takenAt,
          note: photo.note,
          isFavorite: photo.isFavorite,
          updatedAt: photo.updatedAt,
        })),
      ])
    );

    const shareTracks = Object.fromEntries(
      Object.entries(gpxTracks).map(([key, tracks]) => [
        key,
        tracks.map((track) => ({
          id: track.id,
          day: track.day,
          name: track.name,
          fileName: "",
          pointCount: track.pointCount,
          originalPointCount: track.originalPointCount,
          distanceKm: track.distanceKm,
          startTime: track.startTime,
          endTime: track.endTime,
          importedAt: track.importedAt,
          points: [],
        })),
      ])
    );

    const shareBackup = {
      version: 11,
      backupType: "west-road-trip-share-backup",
      exportedAt: new Date().toISOString(),
      privacyNote:
        "分享版备份已隐藏住宿字段、照片文件名/文件夹、GPX 坐标点、补给备注、照片总备注、轨迹备注和费用明细。",
      routeDays: shareDays,
      placeCoords,
      dayRecords: shareRecords,
      dayPhotos: sharePhotos,
      gpxTracks: shareTracks,
      moduleOrder,
    };

    downloadJson("west-road-trip-share-backup.json", shareBackup);
  }

  function openImportFilePicker() {
    importInputRef.current?.click();
  }

  async function importRouteJson(file: File | undefined) {
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      const importedDays = normalizeImportedDays(
        Array.isArray(parsed) ? parsed : parsed?.routeDays
      );

      const importedPlaceCoords = normalizeImportedPlaceCoords(parsed?.placeCoords);
      const importedDayRecords = normalizeImportedDayRecords(parsed?.dayRecords);
      const importedDayPhotos = normalizeImportedDayPhotos(parsed?.dayPhotos);
      const importedGpxTracks = normalizeImportedGpxTracks(parsed?.gpxTracks);
      const importedDayExpenses = normalizeImportedDayExpenses(parsed?.dayExpenses);
      const importedModuleOrder = normalizeModuleOrder(parsed?.moduleOrder);

      const hasRouteCacheField =
        isPlainRecord(parsed) &&
        ("baiduRouteCache" in parsed ||
          "routeCache" in parsed ||
          "routeCacheV2" in parsed);

      const importedRouteCache = hasRouteCacheField
        ? normalizeImportedRouteCache(
            parsed.baiduRouteCache ?? parsed.routeCache ?? parsed.routeCacheV2
          )
        : null;

      if (
        !importedDays &&
        !importedPlaceCoords &&
        importedDayRecords === null &&
        importedDayPhotos === null &&
        importedGpxTracks === null &&
        importedDayExpenses === null &&
        !hasRouteCacheField &&
        !Array.isArray(parsed?.moduleOrder)
      ) {
        window.alert("导入失败：这个 JSON 看起来不是有效的路线备份。");
        return;
      }

      if (hasRouteCacheField && !importedRouteCache) {
        const continueImport = window.confirm(
          "这个 JSON 里包含路线缓存字段，但缓存格式不可识别。是否继续导入其中有效的数据？"
        );

        if (!continueImport) return;
      }

      const ok = window.confirm(
        "确定导入并覆盖当前网页里的路线、点位库、每日记录、照片索引、GPX 轨迹、费用记录、模块顺序和路线缓存吗？建议导入前先导出一份当前备份。"
      );

      if (!ok) return;

      if (importedDays) {
        saveDays(importedDays);
        setSelectedDayNo(importedDays[0]?.day ?? 1);
        setIsEditing(false);
        setEditForm(toEditForm(importedDays[0]));
      }

      if (importedPlaceCoords) {
        savePlaceCoords({
          ...DEFAULT_PLACE_COORDS,
          ...importedPlaceCoords,
        });
      }

      if (importedDayRecords !== null) {
        setDayRecords(importedDayRecords);
        window.localStorage.setItem(
          DAY_RECORDS_STORAGE_KEY,
          JSON.stringify(importedDayRecords)
        );
      }

      if (importedDayPhotos !== null) {
        setDayPhotos(importedDayPhotos);
        window.localStorage.setItem(
          DAY_PHOTOS_STORAGE_KEY,
          JSON.stringify(importedDayPhotos)
        );
      }

      if (importedGpxTracks !== null) {
        setGpxTracks(importedGpxTracks);
        window.localStorage.setItem(
          GPX_TRACKS_STORAGE_KEY,
          JSON.stringify(importedGpxTracks)
        );
      }

      if (importedDayExpenses !== null) {
        setDayExpenses(importedDayExpenses);
        window.localStorage.setItem(
          DAY_EXPENSES_STORAGE_KEY,
          JSON.stringify(importedDayExpenses)
        );
      }

      if (Array.isArray(parsed?.moduleOrder)) {
        saveModuleOrder(importedModuleOrder);
      }

      if (importedRouteCache) {
        window.localStorage.setItem(
          BAIDU_ROUTE_CACHE_KEY,
          JSON.stringify(importedRouteCache)
        );
        setRouteCacheCount(Object.keys(importedRouteCache).length);
      } else {
        setRouteCacheCount(getRouteCacheCountFromStorage());
      }

      window.alert("备份导入成功。");
    } catch {
      window.alert("导入失败：JSON 文件无法读取或格式不正确。");
    } finally {
      if (importInputRef.current) {
        importInputRef.current.value = "";
      }
    }
  }

  const highIntensityDays = days.filter((day) => day.isHighIntensity);

  const totalDistanceKm = Math.round(
    days.reduce((sum, day) => sum + (day.distanceMeters ?? 0), 0) / 1000
  );

  const totalDurationHours = Math.round(
    days.reduce((sum, day) => sum + (day.durationSeconds ?? 0), 0) / 3600
  );

  const recordedDaysCount = Object.values(dayRecords).filter(hasRecordContent).length;

  const photoCount = Object.values(dayPhotos)
    .flat()
    .filter(hasPhotoContent).length;

  const trackCount = Object.values(gpxTracks).flat().length;

  const expenseDaysCount = Object.values(dayExpenses).filter(hasExpenseContent).length;

  const totalExpense = Object.values(dayExpenses).reduce(
    (sum, expense) => sum + getExpenseTotal(expense),
    0
  );

  function renderModule(moduleKey: ModuleKey) {
    if (moduleKey === "actual-record") {
      return (
        <ModuleShell
          key={moduleKey}
          moduleKey={moduleKey}
          moduleOrder={moduleOrder}
          isViewMode={isViewMode}
          draggingModule={draggingModule}
          onDragStart={handleModuleDragStart}
          onDragOver={handleModuleDragOver}
          onDrop={handleModuleDrop}
          onDragEnd={handleModuleDragEnd}
        >
          <DayRecordPanel
            day={selectedDay.day}
            record={selectedRecord}
            onSave={saveDayRecord}
            readOnly={isViewMode}
          />
        </ModuleShell>
      );
    }

    if (moduleKey === "expense") {
      return (
        <ModuleShell
          key={moduleKey}
          moduleKey={moduleKey}
          moduleOrder={moduleOrder}
          isViewMode={isViewMode}
          draggingModule={draggingModule}
          onDragStart={handleModuleDragStart}
          onDragOver={handleModuleDragOver}
          onDrop={handleModuleDrop}
          onDragEnd={handleModuleDragEnd}
        >
          <ExpensePanel
            day={selectedDay.day}
            expense={selectedExpense}
            onSave={saveDayExpense}
            readOnly={isViewMode}
          />
        </ModuleShell>
      );
    }

    if (moduleKey === "photo") {
      return (
        <ModuleShell
          key={moduleKey}
          moduleKey={moduleKey}
          moduleOrder={moduleOrder}
          isViewMode={isViewMode}
          draggingModule={draggingModule}
          onDragStart={handleModuleDragStart}
          onDragOver={handleModuleDragOver}
          onDrop={handleModuleDrop}
          onDragEnd={handleModuleDragEnd}
        >
          <PhotoManagerPanel
            day={selectedDay.day}
            photos={selectedPhotos}
            onSave={saveDayPhotosForDay}
            readOnly={isViewMode}
          />
        </ModuleShell>
      );
    }

    if (moduleKey === "gpx") {
      return (
        <ModuleShell
          key={moduleKey}
          moduleKey={moduleKey}
          moduleOrder={moduleOrder}
          isViewMode={isViewMode}
          draggingModule={draggingModule}
          onDragStart={handleModuleDragStart}
          onDragOver={handleModuleDragOver}
          onDrop={handleModuleDrop}
          onDragEnd={handleModuleDragEnd}
        >
          <GpxTrackPanel
            day={selectedDay.day}
            tracks={selectedTracks}
            onImportTrack={saveGpxTrackForDay}
            onDeleteTrack={deleteGpxTrack}
            readOnly={isViewMode}
          />
        </ModuleShell>
      );
    }

    if (moduleKey === "place") {
      return (
        <ModuleShell
          key={moduleKey}
          moduleKey={moduleKey}
          moduleOrder={moduleOrder}
          isViewMode={isViewMode}
          draggingModule={draggingModule}
          onDragStart={handleModuleDragStart}
          onDragOver={handleModuleDragOver}
          onDrop={handleModuleDrop}
          onDragEnd={handleModuleDragEnd}
          actions={
            !isViewMode ? (
              <button
                onClick={resetPlaceCoords}
                className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
              >
                恢复默认点位库
              </button>
            ) : null
          }
        >
          {!isViewMode && (
            <PoiSearchPanel
              keyword={poiKeyword}
              setKeyword={setPoiKeyword}
              searchCity={poiSearchCity}
              setSearchCity={setPoiSearchCity}
              saveName={poiSaveName}
              setSaveName={setPoiSaveName}
              suggestedSearchCity={suggestedSearchCity}
              results={poiResults}
              message={poiSearchMessage}
              isSearching={isPoiSearching}
              onSearch={() =>
                handleSearchPoi(
                  poiKeyword,
                  poiSaveName || poiKeyword,
                  poiSearchCity || suggestedSearchCity
                )
              }
              onSaveResult={savePoiResultToLibrary}
            />
          )}

          {isViewMode && (
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-600">
              查看模式下隐藏百度点位搜索和点位编辑按钮。
            </div>
          )}

          <div className="mt-5">
            <PlaceCoordManager
              points={selectedRoutePoints}
              placeCoords={placeCoords}
              routePoints={selectedRoutePoints}
              onSave={handleSavePlaceCoord}
              onDelete={handleDeletePlaceCoord}
              onSearchPoint={(pointName) =>
                handleSearchPoi(
                  pointName,
                  pointName,
                  inferSearchCityForPoint(pointName, selectedRoutePoints)
                )
              }
              readOnly={isViewMode}
            />
          </div>
        </ModuleShell>
      );
    }

    return (
      <ModuleShell
        key={moduleKey}
        moduleKey={moduleKey}
        moduleOrder={moduleOrder}
        isViewMode={isViewMode}
        draggingModule={draggingModule}
        onDragStart={handleModuleDragStart}
        onDragOver={handleModuleDragOver}
        onDrop={handleModuleDrop}
        onDragEnd={handleModuleDragEnd}
      >
        <BaiduMap
          start={selectedDay.start}
          end={selectedDay.end}
          waypoints={selectedDay.waypoints}
          isDriveDay={selectedDay.isDriveDay}
          placeCoords={placeCoords}
          actualTracks={selectedTracks}
          readOnly={isViewMode}
          route={{
            day: selectedDay.day,
            title: selectedDay.title,
            start: selectedDay.start,
            end: selectedDay.end,
            waypoints: selectedDay.waypoints,
            isDriveDay: selectedDay.isDriveDay,
          }}
          onRouteCalculated={handleRouteCalculated}
        />
      </ModuleShell>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <section className="mx-auto max-w-7xl px-6 py-8">
        <header className="mb-6 rounded-3xl bg-white p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 text-sm font-semibold text-orange-600">
                私人自驾路书
              </p>
              <h1 className="text-4xl font-bold tracking-tight">西部大环线</h1>
              <p className="mt-4 max-w-4xl text-lg leading-8 text-slate-600">
                西安取车 → 新疆 → 新藏线 G219 → 阿里 → 拉萨 → 萨普神山 →
                藏东小路 → 川西 → 稻城亚丁 → 成都还车 → 成都住一晚 →
                第二天早班机飞杭州。
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={toggleViewMode}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  isViewMode
                    ? "bg-slate-900 text-white hover:bg-slate-800"
                    : "bg-orange-600 text-white hover:bg-orange-700"
                }`}
              >
                {isViewMode ? "当前：查看模式" : "当前：编辑模式"}
              </button>

              <button
                onClick={exportShareJson}
                className="rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                导出分享版
              </button>

              {!isViewMode && (
                <>
                  <button
                    onClick={exportRouteJson}
                    className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
                  >
                    导出完整备份
                  </button>

                  <button
                    onClick={openImportFilePicker}
                    className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
                  >
                    导入备份
                  </button>

                  <button
                    onClick={resetRouteCache}
                    className="rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    清除全部路线缓存
                  </button>

                  <button
                    onClick={resetAllDayRecords}
                    className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    清空实际记录
                  </button>

                  <button
                    onClick={resetAllDayPhotos}
                    className="rounded-full border border-purple-200 bg-purple-50 px-4 py-2 text-sm font-semibold text-purple-700 hover:bg-purple-100"
                  >
                    清空照片索引
                  </button>

                  <button
                    onClick={resetAllGpxTracks}
                    className="rounded-full border border-cyan-200 bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-700 hover:bg-cyan-100"
                  >
                    清空 GPX 轨迹
                  </button>

                  <button
                    onClick={resetAllDayExpenses}
                    className="rounded-full border border-lime-200 bg-lime-50 px-4 py-2 text-sm font-semibold text-lime-700 hover:bg-lime-100"
                  >
                    清空费用记录
                  </button>

                  <button
                    onClick={resetToDefaultRoute}
                    className="rounded-full border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                  >
                    恢复默认路线
                  </button>
                </>
              )}

              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => importRouteJson(event.target.files?.[0])}
              />
            </div>
          </div>
        </header>

        <section className="mb-6 grid gap-4 md:grid-cols-4 lg:grid-cols-8">
          <StatCard title="总天数" value={`${days.length} 天`} />
          <StatCard title="强度日" value={`${highIntensityDays.length} 天`} />
          <StatCard title="点位库" value={`${Object.keys(placeCoords).length} 个`} />
          <StatCard title="路线缓存" value={`${routeCacheCount} 条`} />
          <StatCard title="实际记录" value={`${recordedDaysCount} 天`} />
          <StatCard title="照片索引" value={`${photoCount} 张`} />
          <StatCard title="GPX 轨迹" value={`${trackCount} 条`} />
          <StatCard
            title="费用记录"
            value={
              totalExpense > 0
                ? `¥${totalExpense.toFixed(0)}`
                : `${expenseDaysCount} 天`
            }
          />
        </section>

        <section className="mb-6 grid gap-4 md:grid-cols-2">
          <StatCard
            title="已缓存规划里程"
            value={totalDistanceKm > 0 ? `${totalDistanceKm} 公里` : "待规划"}
          />
          <StatCard
            title="已缓存驾驶时长"
            value={totalDurationHours > 0 ? `约 ${totalDurationHours} 小时` : "待规划"}
          />
        </section>

        <RouteOverview
          days={days}
          dayRecords={dayRecords}
          dayPhotos={dayPhotos}
          gpxTracks={gpxTracks}
          dayExpenses={dayExpenses}
          placeCoords={placeCoords}
          onSelectDay={handleSelectDay}
          onJumpToDetail={() => scrollToSection("route-detail-section")}
        />

        <section className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <aside className="self-start rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-6 lg:max-h-[calc(100vh-48px)] lg:overflow-y-auto">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">每日目录</h2>
                <p className="mt-1 text-sm text-slate-500">
                  共 {days.length} 天
                </p>
              </div>
            </div>

            {!isViewMode && (
              <div className="mb-4 rounded-2xl border border-orange-100 bg-orange-50 p-3">
                <p className="mb-3 text-sm font-semibold text-orange-700">
                  日期管理
                </p>

                <div className="grid gap-2">
                  <button
                    onClick={addDayAfterCurrent}
                    className="rounded-full bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
                  >
                    在当前天后新增一天
                  </button>

                  <button
                    onClick={deleteCurrentDay}
                    className="rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                  >
                    删除当前天
                  </button>
                </div>

                <p className="mt-3 text-xs leading-5 text-slate-500">
                  新增或删除后，后续天数、实际记录、照片索引、GPX 轨迹和费用记录会自动顺延或前移。
                </p>
              </div>
            )}

            {isViewMode && (
              <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                当前是查看模式。编辑、新增、删除、导入、清空和模块拖拽按钮已隐藏。
              </div>
            )}

            <div className="space-y-2">
              {days.map((day) => {
                const isSelected = day.day === selectedDayNo;
                const record =
                  dayRecords[String(day.day)] ?? makeEmptyDayRecord(day.day);
                const photos = dayPhotos[String(day.day)] ?? [];
                const tracks = gpxTracks[String(day.day)] ?? [];
                const expense =
                  dayExpenses[String(day.day)] ?? makeEmptyDayExpense(day.day);

                const completion = getDayCompletion({
                  day,
                  record,
                  photos,
                  tracks,
                  expense,
                  placeCoords,
                });

                const hasRecord = hasRecordContent(record);
                const hasPhotos = photos.some(hasPhotoContent);
                const hasTracks = tracks.length > 0;
                const hasExpense = hasExpenseContent(expense);

                return (
                  <button
                    key={day.day}
                    onClick={() => handleSelectDay(day.day)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      isSelected
                        ? "border-orange-500 bg-orange-50"
                        : "border-slate-200 bg-white hover:border-orange-300 hover:bg-orange-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold">D{day.day}</span>

                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                        {completion.done}/{completion.total}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-slate-600">{day.title}</p>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {hasRecord && (
                        <span className="rounded-full bg-purple-100 px-2 py-1 text-xs font-semibold text-purple-700">
                          已记录
                        </span>
                      )}

                      {hasPhotos && (
                        <span className="rounded-full bg-pink-100 px-2 py-1 text-xs font-semibold text-pink-700">
                          有照片
                        </span>
                      )}

                      {hasTracks && (
                        <span className="rounded-full bg-cyan-100 px-2 py-1 text-xs font-semibold text-cyan-700">
                          有轨迹
                        </span>
                      )}

                      {hasExpense && (
                        <span className="rounded-full bg-lime-100 px-2 py-1 text-xs font-semibold text-lime-700">
                          有费用
                        </span>
                      )}

                      {day.distanceText && (
                        <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                          已规划
                        </span>
                      )}

                      {day.isHighIntensity && (
                        <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700">
                          强度
                        </span>
                      )}

                      {day.isReturnDay && (
                        <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700">
                          返程
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="space-y-6">
            <article
              id="route-detail-section"
              className="scroll-mt-6 rounded-3xl bg-white p-6 shadow-sm"
            >
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-orange-600">
                    D{selectedDay.day}
                  </p>
                  <h2 className="text-3xl font-bold">{selectedDay.title}</h2>
                  <p className="mt-2 text-sm text-slate-500">
                    路线、点位库、每日实际记录、照片索引、GPX 轨迹、费用记录、模块顺序和路线缓存都保存在你的浏览器本地。
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!isEditing && !isViewMode && (
                    <button
                      onClick={handleEditCurrentDay}
                      className="rounded-full bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
                    >
                      编辑当前天
                    </button>
                  )}

                  {selectedDay.isHighIntensity && (
                    <span className="rounded-full bg-red-100 px-3 py-2 text-sm font-semibold text-red-700">
                      强度日
                    </span>
                  )}

                  {selectedDay.isReturnDay && (
                    <span className="rounded-full bg-blue-100 px-3 py-2 text-sm font-semibold text-blue-700">
                      非自驾返程
                    </span>
                  )}
                </div>
              </div>

              <QuickJumpNav onJump={scrollToSection} moduleOrder={moduleOrder} />

              <CompletionPanel completion={selectedCompletion} risks={selectedRisks} />

              {!isViewMode && (
                <ModuleOrderPanel
                  moduleOrder={moduleOrder}
                  onReset={resetModuleOrder}
                />
              )}

              {isEditing ? (
                <EditPanel
                  form={editForm}
                  setForm={setEditForm}
                  onSave={handleSaveEdit}
                  onCancel={handleCancelEdit}
                />
              ) : (
                <>
                  <div className="grid gap-3 md:grid-cols-3">
                    <InfoBox label="起点" value={selectedDay.start} />
                    <InfoBox label="终点" value={selectedDay.end} />
                    <InfoBox label="住宿" value={selectedDay.overnight || "无"} />
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <InfoBox label="道路" value={selectedDay.roads.join(" / ")} />
                    <InfoBox label="性质" value={selectedDay.nature} />
                  </div>

                  <div className="mt-4">
                    <InfoBox
                      label="地图路线"
                      value={[
                        selectedDay.start,
                        ...(selectedDay.waypoints ?? []),
                        selectedDay.end,
                      ].join(" → ")}
                    />
                  </div>

                  {selectedDay.distanceText || selectedDay.durationText ? (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <InfoBox
                        label="百度规划里程"
                        value={selectedDay.distanceText ?? "待规划"}
                      />
                      <InfoBox
                        label="百度规划耗时"
                        value={selectedDay.durationText ?? "待规划"}
                      />
                    </div>
                  ) : null}

                  {selectedDay.highlights.length > 0 && (
                    <div className="mt-5">
                      <p className="mb-2 text-sm font-semibold text-slate-500">
                        重点景点 / 景观点
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {selectedDay.highlights.map((item) => (
                          <span
                            key={item}
                            className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedDay.note && (
                    <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                      {selectedDay.note}
                    </div>
                  )}
                </>
              )}
            </article>

            {moduleOrder.map((moduleKey) => renderModule(moduleKey))}
          </section>
        </section>
      </section>
    </main>
  );
}

function QuickJumpNav({
  onJump,
  moduleOrder,
}: {
  onJump: (sectionId: string) => void;
  moduleOrder: ModuleKey[];
}) {
  const items = [
    { label: "路线详情", id: "route-detail-section" },
    ...moduleOrder.map((moduleKey) => ({
      label: MODULE_META[moduleKey].label,
      id: MODULE_META[moduleKey].sectionId,
    })),
  ];

  return (
    <div className="mb-5 rounded-3xl border border-slate-200 bg-slate-50 p-3">
      <p className="mb-2 text-sm font-semibold text-slate-500">
        当前天快捷跳转
      </p>

      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onJump(item.id)}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ModuleOrderPanel({
  moduleOrder,
  onReset,
}: {
  moduleOrder: ModuleKey[];
  onReset: () => void;
}) {
  return (
    <div className="mb-5 rounded-3xl border border-indigo-100 bg-indigo-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-indigo-700">模块顺序</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            在下面各模块标题右侧按住“拖拽调整位置”，拖到其它模块上松开即可换位置。
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            当前顺序：{moduleOrder.map((key) => MODULE_META[key].label).join(" → ")}
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="rounded-full border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
        >
          恢复默认顺序
        </button>
      </div>
    </div>
  );
}

function ModuleShell({
  moduleKey,
  moduleOrder,
  isViewMode,
  draggingModule,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  actions,
  children,
}: {
  moduleKey: ModuleKey;
  moduleOrder: ModuleKey[];
  isViewMode: boolean;
  draggingModule: ModuleKey | null;
  onDragStart: (event: DragEvent<HTMLElement>, moduleKey: ModuleKey) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>, targetModule: ModuleKey) => void;
  onDragEnd: () => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const meta = MODULE_META[moduleKey];
  const index = moduleOrder.indexOf(moduleKey);
  const isDragging = draggingModule === moduleKey;

  return (
    <section
      id={meta.sectionId}
      draggable={!isViewMode}
      onDragStart={(event) => onDragStart(event, moduleKey)}
      onDragOver={onDragOver}
      onDrop={(event) => onDrop(event, moduleKey)}
      onDragEnd={onDragEnd}
      className={`scroll-mt-6 rounded-3xl bg-white p-6 shadow-sm transition ${
        isDragging
          ? "scale-[0.99] border-2 border-dashed border-indigo-300 opacity-70"
          : "border border-transparent"
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-orange-600">{meta.title}</p>
          <h3 className="text-2xl font-bold">{meta.subtitle}</h3>
          {!isViewMode && (
            <p className="mt-1 text-sm text-slate-500">
              模块 {index + 1}/{moduleOrder.length}。可拖拽调整顺序。
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actions}

          {!isViewMode && (
            <div
              className="cursor-grab rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 active:cursor-grabbing"
              title="按住这里拖拽模块"
            >
              拖拽调整位置
            </div>
          )}
        </div>
      </div>

      {children}
    </section>
  );
}

function RouteOverview({
  days,
  dayRecords,
  dayPhotos,
  gpxTracks,
  dayExpenses,
  placeCoords,
  onSelectDay,
  onJumpToDetail,
}: {
  days: EditableRouteDay[];
  dayRecords: Record<string, DayRecord>;
  dayPhotos: Record<string, DayPhoto[]>;
  gpxTracks: Record<string, GpxTrack[]>;
  dayExpenses: Record<string, DayExpense>;
  placeCoords: Record<string, PlaceCoord>;
  onSelectDay: (dayNo: number) => void;
  onJumpToDetail: () => void;
}) {
  return (
    <section className="mb-6 rounded-3xl bg-white p-6 shadow-sm">
      <div className="mb-4">
        <p className="text-sm font-semibold text-orange-600">全程总览</p>
        <h2 className="text-2xl font-bold">每日路线一览</h2>
        <p className="mt-1 text-sm text-slate-500">
          适合分享给朋友快速看整体节奏，也方便你检查哪些天还没整理完。
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {days.map((day) => {
          const record = dayRecords[String(day.day)] ?? makeEmptyDayRecord(day.day);
          const photos = dayPhotos[String(day.day)] ?? [];
          const tracks = gpxTracks[String(day.day)] ?? [];
          const expense =
            dayExpenses[String(day.day)] ?? makeEmptyDayExpense(day.day);

          const completion = getDayCompletion({
            day,
            record,
            photos,
            tracks,
            expense,
            placeCoords,
          });

          const risks = getDayRisks(day);

          return (
            <button
              key={day.day}
              type="button"
              onClick={() => {
                onSelectDay(day.day);
                onJumpToDetail();
              }}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left hover:border-orange-300 hover:bg-orange-50"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-bold">D{day.day}</span>
                <span className="rounded-full bg-white px-2 py-1 text-xs font-semibold text-slate-700">
                  {completion.done}/{completion.total}
                </span>
              </div>

              <p className="font-semibold text-slate-900">{day.title}</p>

              <p className="mt-1 text-sm text-slate-500">
                {day.start} → {day.end}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-white px-2 py-1 text-xs font-semibold text-slate-600">
                  {day.nature}
                </span>

                {day.isHighIntensity && (
                  <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700">
                    强度
                  </span>
                )}

                {day.isReturnDay && (
                  <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700">
                    返程
                  </span>
                )}

                {risks.slice(0, 2).map((risk) => (
                  <span
                    key={risk}
                    className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800"
                  >
                    {risk}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function CompletionPanel({
  completion,
  risks,
}: {
  completion: {
    done: number;
    total: number;
    items: { label: string; done: boolean }[];
  };
  risks: string[];
}) {
  return (
    <div className="mb-5 grid gap-4 lg:grid-cols-2">
      <div className="rounded-3xl border border-emerald-100 bg-emerald-50 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-emerald-700">本日完成度</p>
            <p className="text-2xl font-bold">
              {completion.done}/{completion.total}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {completion.items.map((item) => (
            <span
              key={item.label}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${
                item.done
                  ? "bg-white text-emerald-700"
                  : "bg-white text-slate-400"
              }`}
            >
              {item.done ? "✓" : "○"} {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-amber-100 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-amber-800">风险提醒</p>

        {risks.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">当前没有明显提醒项。</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {risks.map((risk) => (
              <span
                key={risk}
                className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-amber-800"
              >
                {risk}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DayRecordPanel({
  day,
  record,
  onSave,
  readOnly,
}: {
  day: number;
  record: DayRecord;
  onSave: (record: DayRecord) => void;
  readOnly: boolean;
}) {
  const [draft, setDraft] = useState<DayRecord>(record);

  useEffect(() => {
    setDraft(record);
  }, [record, day]);

  function update<K extends keyof DayRecord>(key: K, value: DayRecord[K]) {
    setDraft({
      ...draft,
      [key]: value,
    });
  }

  return (
    <div className="rounded-3xl border border-purple-200 bg-purple-50 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-xl font-bold">D{day} 实际记录</h4>
          <p className="mt-1 text-sm text-slate-600">
            先用文字记录。GPX 文件请在“GPX 轨迹 v1”区域导入。
          </p>
          {record.updatedAt && (
            <p className="mt-1 text-xs text-slate-500">
              上次保存：{new Date(record.updatedAt).toLocaleString()}
            </p>
          )}
        </div>

        {!readOnly && (
          <button
            onClick={() => onSave(draft)}
            className="rounded-full bg-purple-600 px-5 py-2 text-sm font-semibold text-white hover:bg-purple-700"
          >
            保存实际记录
          </button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <TextField
          label="实际路线"
          value={draft.actualRoute}
          onChange={(value) => update("actualRoute", value)}
          placeholder="例如：康定 → 泸定 → 雅安 → 成都"
          readOnly={readOnly}
        />
        <TextField
          label="实际里程"
          value={draft.actualDistance}
          onChange={(value) => update("actualDistance", value)}
          placeholder="例如：330 公里"
          readOnly={readOnly}
        />
        <TextField
          label="实际用时"
          value={draft.actualDuration}
          onChange={(value) => update("actualDuration", value)}
          placeholder="例如：6 小时 40 分钟"
          readOnly={readOnly}
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextAreaField
          label="当天游记"
          value={draft.travelogue}
          onChange={(value) => update("travelogue", value)}
          placeholder="今天实际去了哪里、天气如何、感受如何。"
          readOnly={readOnly}
        />
        <TextAreaField
          label="实际路况"
          value={draft.roadCondition}
          onChange={(value) => update("roadCondition", value)}
          placeholder="封路、修路、烂路、限速、堵车、海拔反应等。"
          readOnly={readOnly}
        />
        <TextAreaField
          label="加油 / 补给"
          value={draft.supplies}
          onChange={(value) => update("supplies", value)}
          placeholder="加油站、餐食、超市、住宿、充电、药品等。"
          readOnly={readOnly}
        />
        <TextAreaField
          label="照片总备注"
          value={draft.photoNotes}
          onChange={(value) => update("photoNotes", value)}
          placeholder="这里写当天照片总体说明。具体照片请在照片索引里逐张记录。"
          readOnly={readOnly}
        />
      </div>

      <div className="mt-4">
        <TextAreaField
          label="实际轨迹备注"
          value={draft.trackNotes}
          onChange={(value) => update("trackNotes", value)}
          placeholder="例如：轨迹来自两步路 / 行者 / Garmin / 手机记录。"
          readOnly={readOnly}
        />
      </div>
    </div>
  );
}

function ExpensePanel({
  day,
  expense,
  onSave,
  readOnly,
}: {
  day: number;
  expense: DayExpense;
  onSave: (expense: DayExpense) => void;
  readOnly: boolean;
}) {
  const [draft, setDraft] = useState<DayExpense>(expense);

  useEffect(() => {
    setDraft(expense);
  }, [expense, day]);

  function update<K extends keyof DayExpense>(key: K, value: DayExpense[K]) {
    setDraft({
      ...draft,
      [key]: value,
    });
  }

  const total = getExpenseTotal(draft);

  return (
    <div className="rounded-3xl border border-lime-200 bg-lime-50 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-xl font-bold">D{day} 费用</h4>
          <p className="mt-1 text-sm text-slate-600">
            当前合计：{total > 0 ? `¥${total.toFixed(0)}` : "暂无费用"}
          </p>
          {expense.updatedAt && (
            <p className="mt-1 text-xs text-slate-500">
              上次保存：{new Date(expense.updatedAt).toLocaleString()}
            </p>
          )}
        </div>

        {!readOnly && (
          <button
            onClick={() => onSave(draft)}
            className="rounded-full bg-lime-600 px-5 py-2 text-sm font-semibold text-white hover:bg-lime-700"
          >
            保存费用记录
          </button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <TextField label="油费" value={draft.fuel} onChange={(value) => update("fuel", value)} placeholder="例如：350" readOnly={readOnly} />
        <TextField label="过路费" value={draft.toll} onChange={(value) => update("toll", value)} placeholder="例如：120" readOnly={readOnly} />
        <TextField label="停车费" value={draft.parking} onChange={(value) => update("parking", value)} placeholder="例如：20" readOnly={readOnly} />
        <TextField label="住宿费" value={draft.lodging} onChange={(value) => update("lodging", value)} placeholder="例如：280" readOnly={readOnly} />
        <TextField label="餐饮" value={draft.food} onChange={(value) => update("food", value)} placeholder="例如：180" readOnly={readOnly} />
        <TextField label="门票 / 景交" value={draft.ticket} onChange={(value) => update("ticket", value)} placeholder="例如：266" readOnly={readOnly} />
        <TextField label="其他" value={draft.other} onChange={(value) => update("other", value)} placeholder="例如：药品 / 洗车 / 维修" readOnly={readOnly} />
      </div>

      <div className="mt-4">
        <TextAreaField
          label="费用备注"
          value={draft.note}
          onChange={(value) => update("note", value)}
          placeholder="比如：油价、停车点、住宿性价比、门票组合等。"
          readOnly={readOnly}
        />
      </div>
    </div>
  );
}

function PhotoManagerPanel({
  day,
  photos,
  onSave,
  readOnly,
}: {
  day: number;
  photos: DayPhoto[];
  onSave: (dayNo: number, photos: DayPhoto[]) => void;
  readOnly: boolean;
}) {
  const [draftPhotos, setDraftPhotos] = useState<DayPhoto[]>(
    photos.length > 0 ? photos : [makeEmptyDayPhoto(day)]
  );

  useEffect(() => {
    setDraftPhotos(photos.length > 0 ? photos : [makeEmptyDayPhoto(day)]);
  }, [photos, day]);

  function addPhoto() {
    setDraftPhotos([...draftPhotos, makeEmptyDayPhoto(day)]);
  }

  function updatePhoto<K extends keyof DayPhoto>(
    id: string,
    key: K,
    value: DayPhoto[K]
  ) {
    setDraftPhotos(
      draftPhotos.map((photo) =>
        photo.id === id
          ? {
              ...photo,
              [key]: value,
            }
          : photo
      )
    );
  }

  function deletePhoto(id: string) {
    const ok = window.confirm("确定删除这条照片索引吗？不会删除你电脑里的真实照片文件。");
    if (!ok) return;

    setDraftPhotos(draftPhotos.filter((photo) => photo.id !== id));
  }

  const visiblePhotos = readOnly && photos.length === 0 ? [] : draftPhotos;

  return (
    <div className="rounded-3xl border border-pink-200 bg-pink-50 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-xl font-bold">D{day} 照片索引</h4>
          <p className="mt-1 text-sm text-slate-600">
            建议把照片放在电脑文件夹里，例如：D30_康定到成都，然后在这里记录文件名和说明。
          </p>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={addPhoto}
              className="rounded-full border border-pink-300 bg-white px-5 py-2 text-sm font-semibold text-pink-700 hover:bg-pink-100"
            >
              添加照片
            </button>
            <button
              onClick={() => onSave(day, draftPhotos)}
              className="rounded-full bg-pink-600 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-700"
            >
              保存照片索引
            </button>
          </div>
        )}
      </div>

      {!readOnly && (
        <div className="mb-4 rounded-2xl bg-white p-4 text-sm leading-6 text-slate-600">
          可以直接填写下面的空白照片记录后保存。空白记录不会被保存。
        </div>
      )}

      {readOnly && visiblePhotos.length === 0 && (
        <div className="rounded-2xl bg-white p-4 text-sm leading-6 text-slate-600">
          当前日期还没有照片索引。
        </div>
      )}

      <div className="space-y-4">
        {visiblePhotos.map((photo, index) => (
          <div
            key={photo.id}
            className="rounded-2xl border border-pink-100 bg-white p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold">照片 {index + 1}</p>
                {photo.updatedAt && (
                  <p className="text-xs text-slate-500">
                    上次保存：{new Date(photo.updatedAt).toLocaleString()}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <CheckBox
                  label="精选"
                  checked={photo.isFavorite}
                  onChange={(checked) => updatePhoto(photo.id, "isFavorite", checked)}
                  disabled={readOnly}
                />

                {!readOnly && (
                  <button
                    onClick={() => deletePhoto(photo.id)}
                    className="rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                  >
                    删除
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <TextField
                label="文件名 / 文件路径"
                value={photo.fileName}
                onChange={(value) => updatePhoto(photo.id, "fileName", value)}
                placeholder="例如：IMG_3021.jpg 或 D30_康定到成都/IMG_3021.jpg"
                readOnly={readOnly}
              />
              <TextField
                label="照片文件夹"
                value={photo.folder}
                onChange={(value) => updatePhoto(photo.id, "folder", value)}
                placeholder="例如：D30_康定到成都"
                readOnly={readOnly}
              />
              <TextField
                label="照片标题"
                value={photo.title}
                onChange={(value) => updatePhoto(photo.id, "title", value)}
                placeholder="例如：折多山云海"
                readOnly={readOnly}
              />
              <TextField
                label="拍摄地点"
                value={photo.location}
                onChange={(value) => updatePhoto(photo.id, "location", value)}
                placeholder="例如：红海子 / 泸定桥 / 雅安服务区"
                readOnly={readOnly}
              />
              <TextField
                label="拍摄时间"
                value={photo.takenAt}
                onChange={(value) => updatePhoto(photo.id, "takenAt", value)}
                placeholder="例如：2026-09-30 17:20"
                readOnly={readOnly}
              />
            </div>

            <div className="mt-3">
              <TextAreaField
                label="照片备注"
                value={photo.note}
                onChange={(value) => updatePhoto(photo.id, "note", value)}
                placeholder="这张照片记录了什么？后续游记里可以引用。"
                readOnly={readOnly}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GpxTrackPanel({
  day,
  tracks,
  onImportTrack,
  onDeleteTrack,
  readOnly,
}: {
  day: number;
  tracks: GpxTrack[];
  onImportTrack: (dayNo: number, track: GpxTrack) => void;
  onDeleteTrack: (dayNo: number, trackId: string) => void;
  readOnly: boolean;
}) {
  const gpxInputRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  async function handleImport(file: File | undefined) {
    if (!file) return;

    try {
      setIsImporting(true);
      setMessage(`正在解析 GPX：${file.name}`);

      const track = await parseGpxFile(file, day);
      onImportTrack(day, track);

      setMessage(
        `导入成功：${track.name}｜${track.originalPointCount} 个原始点，保存 ${track.pointCount} 个点｜约 ${track.distanceKm.toFixed(
          1
        )} 公里`
      );
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      setMessage(text);
    } finally {
      setIsImporting(false);
      if (gpxInputRef.current) {
        gpxInputRef.current.value = "";
      }
    }
  }

  return (
    <div className="rounded-3xl border border-cyan-200 bg-cyan-50 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-xl font-bold">D{day} GPX 轨迹</h4>
          <p className="mt-1 text-sm text-slate-600">
            支持导入 .gpx。为避免 localStorage 过大，轨迹会自动压缩到最多约 3000 个点。
          </p>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => gpxInputRef.current?.click()}
              disabled={isImporting}
              className="rounded-full bg-cyan-600 px-5 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isImporting ? "导入中……" : "导入 GPX"}
            </button>

            <input
              ref={gpxInputRef}
              type="file"
              accept=".gpx,application/gpx+xml,application/xml,text/xml"
              className="hidden"
              onChange={(event) => handleImport(event.target.files?.[0])}
            />
          </div>
        )}
      </div>

      {message && (
        <div className="mb-4 rounded-2xl bg-white p-3 text-sm leading-6 text-slate-700">
          {message}
        </div>
      )}

      {tracks.length === 0 ? (
        <div className="rounded-2xl bg-white p-4 text-sm leading-6 text-slate-600">
          当前日期还没有 GPX 轨迹。你可以从两步路、行者、Garmin、手机轨迹 App
          导出 GPX 后导入这里。
        </div>
      ) : (
        <div className="space-y-3">
          {tracks.map((track, index) => (
            <div
              key={track.id}
              className="rounded-2xl border border-cyan-100 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">
                    轨迹 {index + 1}：{track.name || track.fileName || "未命名轨迹"}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    文件：{track.fileName || "未知文件"} ｜ 约{" "}
                    {track.distanceKm.toFixed(1)} 公里 ｜ 保存点数{" "}
                    {track.pointCount} / 原始点数 {track.originalPointCount}
                  </p>
                  {(track.startTime || track.endTime) && (
                    <p className="mt-1 text-xs text-slate-500">
                      时间：{track.startTime || "未知"} → {track.endTime || "未知"}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    导入：{new Date(track.importedAt).toLocaleString()}
                  </p>
                </div>

                {!readOnly && (
                  <button
                    onClick={() => onDeleteTrack(day, track.id)}
                    className="rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                  >
                    删除轨迹
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PoiSearchPanel({
  keyword,
  setKeyword,
  searchCity,
  setSearchCity,
  saveName,
  setSaveName,
  suggestedSearchCity,
  results,
  message,
  isSearching,
  onSearch,
  onSaveResult,
}: {
  keyword: string;
  setKeyword: (value: string) => void;
  searchCity: string;
  setSearchCity: (value: string) => void;
  saveName: string;
  setSaveName: (value: string) => void;
  suggestedSearchCity: string;
  results: BaiduPoiResult[];
  message: string;
  isSearching: boolean;
  onSearch: () => void;
  onSaveResult: (result: BaiduPoiResult, mode: "saveName" | "resultName") => void;
}) {
  return (
    <div className="rounded-3xl border border-orange-200 bg-orange-50 p-5">
      <div className="mb-4">
        <h4 className="text-xl font-bold">百度搜索新点位</h4>
        <p className="mt-1 text-sm text-slate-600">
          先搜索，选对结果后保存到点位库。以后路线里再用这个名字，就不用重复搜索。
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <TextField
          label="搜索关键词"
          value={keyword}
          onChange={(value) => {
            setKeyword(value);
            if (!saveName.trim()) setSaveName(value);
          }}
          placeholder="例如：红海子 / 成都还车点 / 某酒店"
        />

        <TextField
          label="搜索范围"
          value={searchCity}
          onChange={setSearchCity}
          placeholder={`建议：${suggestedSearchCity}`}
        />

        <TextField
          label="保存名称"
          value={saveName}
          onChange={setSaveName}
          placeholder="例如：红海子"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          onClick={onSearch}
          disabled={isSearching}
          className="rounded-full bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSearching ? "搜索中……" : "搜索百度"}
        </button>

        <span className="text-sm text-slate-600">
          搜索范围留空时使用建议范围。搜不到就试试“全国”或更具体城市。
        </span>
      </div>

      {message && (
        <div className="mt-3 rounded-2xl bg-white p-3 text-sm leading-6 text-slate-700">
          {message}
        </div>
      )}

      {results.length > 0 && (
        <div className="mt-4 space-y-3">
          {results.map((item, index) => (
            <div
              key={`${item.uid ?? item.title}-${index}`}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">
                    {index + 1}. {item.title}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {[item.province, item.city, item.address]
                      .filter(Boolean)
                      .join(" ")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    lng {item.lng.toFixed(6)} / lat {item.lat.toFixed(6)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onSaveResult(item, "saveName")}
                    className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    保存为上方名称
                  </button>
                  <button
                    onClick={() => onSaveResult(item, "resultName")}
                    className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
                  >
                    用结果名保存
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PlaceCoordManager({
  points,
  placeCoords,
  routePoints,
  onSave,
  onDelete,
  onSearchPoint,
  readOnly,
}: {
  points: string[];
  placeCoords: Record<string, PlaceCoord>;
  routePoints: string[];
  onSave: (coord: PlaceCoord) => void;
  onDelete: (name: string) => void;
  onSearchPoint: (name: string) => void;
  readOnly: boolean;
}) {
  if (points.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 p-4 text-sm text-slate-500">
        当前日期没有路线点。
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {points.map((pointName) => (
        <PlaceCoordEditor
          key={pointName}
          pointName={pointName}
          coord={placeCoords[pointName]}
          suggestedCity={inferSearchCityForPoint(pointName, routePoints)}
          onSave={onSave}
          onDelete={onDelete}
          onSearchPoint={onSearchPoint}
          readOnly={readOnly}
        />
      ))}
    </div>
  );
}

function PlaceCoordEditor({
  pointName,
  coord,
  suggestedCity,
  onSave,
  onDelete,
  onSearchPoint,
  readOnly,
}: {
  pointName: string;
  coord?: PlaceCoord;
  suggestedCity: string;
  onSave: (coord: PlaceCoord) => void;
  onDelete: (name: string) => void;
  onSearchPoint: (name: string) => void;
  readOnly: boolean;
}) {
  const [lngText, setLngText] = useState(coord ? String(coord.lng) : "");
  const [latText, setLatText] = useState(coord ? String(coord.lat) : "");
  const [anchorType, setAnchorType] = useState(coord?.anchorType ?? "");
  const [address, setAddress] = useState(coord?.address ?? "");
  const [note, setNote] = useState(coord?.note ?? "");

  useEffect(() => {
    setLngText(coord ? String(coord.lng) : "");
    setLatText(coord ? String(coord.lat) : "");
    setAnchorType(coord?.anchorType ?? "");
    setAddress(coord?.address ?? "");
    setNote(coord?.note ?? "");
  }, [coord, pointName]);

  function save() {
    const lng = Number(lngText);
    const lat = Number(latText);

    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      window.alert("经度和纬度必须是数字。");
      return;
    }

    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      window.alert("经纬度范围不正确。经度应在 -180 到 180，纬度应在 -90 到 90。");
      return;
    }

    onSave({
      name: pointName,
      lng,
      lat,
      anchorType: anchorType.trim(),
      address: address.trim(),
      note: note.trim(),
    });
  }

  const hasCoord = Boolean(coord);

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold">{pointName}</p>
          <p className="text-sm text-slate-500">
            {hasCoord
              ? "已保存到前端点位库"
              : `未保存坐标。建议搜索范围：${suggestedCity}`}
          </p>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onSearchPoint(pointName)}
              className="rounded-full border border-orange-200 bg-white px-4 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50"
            >
              搜索百度
            </button>

            <button
              onClick={save}
              className="rounded-full bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
            >
              保存点位
            </button>

            {hasCoord && (
              <button
                onClick={() => onDelete(pointName)}
                className="rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                删除
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <TextField
          label="经度 lng"
          value={lngText}
          onChange={setLngText}
          placeholder="例如：104.0668"
          readOnly={readOnly}
        />
        <TextField
          label="纬度 lat"
          value={latText}
          onChange={setLatText}
          placeholder="例如：30.5728"
          readOnly={readOnly}
        />
        <TextField
          label="锚点类型"
          value={anchorType}
          onChange={setAnchorType}
          placeholder="市政府 / 县政府 / 还车点 / 酒店 / 观景台 / 百度搜索"
          readOnly={readOnly}
        />
        <TextField
          label="地址 / 搜索名"
          value={address}
          onChange={setAddress}
          placeholder="例如：成都市人民政府"
          readOnly={readOnly}
        />
      </div>

      <div className="mt-3">
        <TextField
          label="备注"
          value={note}
          onChange={setNote}
          placeholder="例如：由百度搜索保存；后续可人工校准"
          readOnly={readOnly}
        />
      </div>
    </div>
  );
}

function EditPanel({
  form,
  setForm,
  onSave,
  onCancel,
}: {
  form: EditForm;
  setForm: (form: EditForm) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  function update<K extends keyof EditForm>(key: K, value: EditForm[K]) {
    setForm({
      ...form,
      [key]: value,
    });
  }

  const routePreview = [
    form.start.trim() || "起点",
    ...splitTextToArray(form.waypointsText),
    form.end.trim() || "终点",
  ].join(" → ");

  return (
    <div className="rounded-3xl border border-orange-200 bg-orange-50 p-5">
      <h3 className="mb-4 text-xl font-bold">编辑当前天</h3>

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="标题"
          value={form.title}
          onChange={(value) => update("title", value)}
        />
        <TextField
          label="性质"
          value={form.nature}
          onChange={(value) => update("nature", value)}
        />
        <TextField
          label="起点"
          value={form.start}
          onChange={(value) => update("start", value)}
        />
        <TextField
          label="终点"
          value={form.end}
          onChange={(value) => update("end", value)}
        />
        <TextField
          label="住宿"
          value={form.overnight}
          onChange={(value) => update("overnight", value)}
        />
        <TextField
          label="道路，用逗号或换行分隔"
          value={form.roadsText}
          onChange={(value) => update("roadsText", value)}
        />
      </div>

      <div className="mt-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-600">
            途经点，用逗号、顿号或换行分隔
          </span>
          <textarea
            value={form.waypointsText}
            onChange={(event) => update("waypointsText", event.target.value)}
            placeholder="例如：泸定，雅安"
            className="h-24 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-orange-500"
          />
        </label>

        <div className="mt-2 rounded-2xl bg-white p-3 text-sm leading-6 text-slate-700">
          <span className="font-semibold text-slate-500">地图路线预览：</span>
          {routePreview}
        </div>
      </div>

      <div className="mt-4">
        <TextField
          label="重点景点 / 景观点，用逗号或换行分隔"
          value={form.highlightsText}
          onChange={(value) => update("highlightsText", value)}
        />
      </div>

      <div className="mt-4">
        <label className="mb-1 block text-sm font-semibold text-slate-600">
          备注 / 备选方案
        </label>
        <textarea
          value={form.note}
          onChange={(event) => update("note", event.target.value)}
          className="h-28 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-orange-500"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <CheckBox
          label="这是自驾日"
          checked={form.isDriveDay}
          onChange={(checked) => update("isDriveDay", checked)}
        />
        <CheckBox
          label="这是强度日"
          checked={form.isHighIntensity}
          onChange={(checked) => update("isHighIntensity", checked)}
        />
        <CheckBox
          label="这是返程日"
          checked={form.isReturnDay}
          onChange={(checked) => update("isReturnDay", checked)}
        />
      </div>

      <div className="mt-5 flex gap-3">
        <button
          onClick={onSave}
          className="rounded-full bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700"
        >
          保存修改
        </button>
        <button
          onClick={onCancel}
          className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          取消
        </button>
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-600">
        {label}
      </span>
      <input
        value={value}
        placeholder={placeholder}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-orange-500 ${
          readOnly ? "cursor-default bg-slate-50 text-slate-600" : ""
        }`}
      />
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-600">
        {label}
      </span>
      <textarea
        value={value}
        placeholder={placeholder}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
        className={`h-32 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-purple-500 ${
          readOnly ? "cursor-default bg-slate-50 text-slate-600" : ""
        }`}
      />
    </label>
  );
}

function CheckBox({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <p className="mt-1 font-medium">{value || "无"}</p>
    </div>
  );
}
