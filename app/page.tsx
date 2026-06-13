"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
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
const TRIP_SETTINGS_STORAGE_KEY = "west-road-trip-settings-v1";
const DAY_PLANS_STORAGE_KEY = "west-road-trip-day-plans-v1";
const LAST_EXPLICIT_SAVE_KEY = "west-road-trip-last-explicit-save-v1";

type CoverTheme = "auto" | "mountain" | "beach" | "desert" | "forest" | "city";
type AccentColor = "sunset" | "ocean" | "forest" | "violet" | "rose";
type CoverFocus = "left" | "center" | "right";
type RiskLevel = "high" | "medium" | "info";
type UiIconName =
  | "edit"
  | "eye"
  | "save"
  | "more"
  | "settings"
  | "download"
  | "upload"
  | "print"
  | "refresh"
  | "trash"
  | "close";

const COVER_THEME_OPTIONS: { value: CoverTheme; label: string; hint: string }[] = [
  { value: "auto", label: "自动匹配", hint: "根据标题、标签和路线地名自动选择" },
  { value: "mountain", label: "雪山草原", hint: "川西、高原、山地公路" },
  { value: "beach", label: "海岛沙滩", hint: "三亚、海南、海岸度假" },
  { value: "desert", label: "沙漠公路", hint: "新疆、戈壁、荒漠公路" },
  { value: "forest", label: "森林湖泊", hint: "湖区、森林、峡谷与露营" },
  { value: "city", label: "城市夜景", hint: "城市周末、夜景与街区旅行" },
];

const ACCENT_COLORS: {
  value: AccentColor;
  label: string;
  hex: string;
  dark: string;
  soft: string;
  rgb: string;
}[] = [
  {
    value: "sunset",
    label: "日落橙",
    hex: "#ea580c",
    dark: "#9a3412",
    soft: "#fff7ed",
    rgb: "234, 88, 12",
  },
  {
    value: "ocean",
    label: "海洋蓝",
    hex: "#2563eb",
    dark: "#1e40af",
    soft: "#eff6ff",
    rgb: "37, 99, 235",
  },
  {
    value: "forest",
    label: "森林绿",
    hex: "#15803d",
    dark: "#166534",
    soft: "#f0fdf4",
    rgb: "21, 128, 61",
  },
  {
    value: "violet",
    label: "暮色紫",
    hex: "#7c3aed",
    dark: "#5b21b6",
    soft: "#f5f3ff",
    rgb: "124, 58, 237",
  },
  {
    value: "rose",
    label: "珊瑚红",
    hex: "#e11d48",
    dark: "#9f1239",
    soft: "#fff1f2",
    rgb: "225, 29, 72",
  },
];

const DEFAULT_DEPARTURE_CHECKLIST = [
  "证件、驾照和必要通行材料",
  "车辆、保险、救援与租车资料",
  "药品、常用急救用品和防晒",
  "充电器、移动电源和摄影设备",
  "下载离线地图与重要订单",
  "衣物、雨具、保暖和备用鞋",
  "现金、银行卡、ETC 或加油卡",
  "把行程与紧急联系人告知家人",
];

const DEFAULT_CHECKOUT_CHECKLIST = [
  "证件、钱包和手机",
  "充电器、移动电源和相机电池",
  "衣物、洗漱用品和药品",
  "房卡、押金和发票",
  "检查床头、插座、浴室和衣柜",
  "确认今日导航、天气和路况",
  "检查油量 / 电量、轮胎和随车物品",
  "带好饮用水、零食并清理垃圾",
];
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
  "map",
  "actual-record",
  "photo",
  "expense",
  "gpx",
  "place",
];

const DAY_SECTION_NAV_ITEMS = [
  { id: "route-detail-section", label: "概览" },
  { id: "map-section", label: "地图" },
  { id: "day-plan-section", label: "计划" },
  { id: "actual-record-section", label: "记录" },
  { id: "photo-section", label: "照片" },
  { id: "expense-section", label: "费用" },
] as const;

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
    subtitle: "游记、路况与补给",
  },
  expense: {
    label: "费用",
    sectionId: "expense-section",
    title: "费用记录",
    subtitle: "当天支出与备注",
  },
  photo: {
    label: "照片",
    sectionId: "photo-section",
    title: "照片",
    subtitle: "照片索引与旅途记忆",
  },
  gpx: {
    label: "GPX",
    sectionId: "gpx-section",
    title: "GPX 轨迹",
    subtitle: "实际行驶轨迹",
  },
  place: {
    label: "点位",
    sectionId: "place-section",
    title: "地图高级工具",
    subtitle: "点位搜索与坐标校准",
  },
  map: {
    label: "地图",
    sectionId: "map-section",
    title: "路线地图",
    subtitle: "计划路线与实际轨迹",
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

type TripSettings = {
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
  startDate: string;
  coverTheme: CoverTheme;
  accentColor: AccentColor;
  customCoverDataUrl: string;
  emergencyContact: string;
  vehicleInfo: string;
  tripNotes: string;
  departureChecklist: ChecklistItem[];
};

type ScheduleItem = {
  id: string;
  time: string;
  place: string;
  note: string;
};

type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
};

type DayPlan = {
  day: number;
  departureTime: string;
  arrivalTime: string;
  latestDepartureTime: string;
  summaryTheme: string;
  summaryHighlight: string;
  summaryWarning: string;
  supplyAdvice: string;
  coverImageDataUrl: string;
  coverCaption: string;
  coverFocus: CoverFocus;
  hotelName: string;
  hotelAddress: string;
  hotelPhone: string;
  bookingPlatform: string;
  bookingNumber: string;
  isBooked: boolean;
  schedule: ScheduleItem[];
  checklist: ChecklistItem[];
  checkoutChecklist: ChecklistItem[];
  note: string;
  updatedAt?: string;
};

type RiskNotice = {
  id: string;
  level: RiskLevel;
  title: string;
  reason: string;
};

type DayFilter = "all" | "risk" | "unfinished" | "photos" | "gpx";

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

function makeChecklistItems(texts: string[]) {
  return texts.map((text, index) => ({
    id: `check-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    text,
    done: false,
  }));
}

function makeDefaultTripSettings(): TripSettings {
  return {
    title: "西部大环线",
    subtitle: "跨越山川与城市的长途自驾旅程",
    description: "西安出发，穿越新疆、新藏线、阿里、拉萨、藏东与川西，最终抵达成都。",
    tags: ["自驾", "公路旅行"],
    startDate: "",
    coverTheme: "auto",
    accentColor: "sunset",
    customCoverDataUrl: "",
    emergencyContact: "",
    vehicleInfo: "",
    tripNotes: "",
    departureChecklist: makeChecklistItems(DEFAULT_DEPARTURE_CHECKLIST),
  };
}

function makeEmptyDayPlan(dayNo: number): DayPlan {
  return {
    day: dayNo,
    departureTime: "",
    arrivalTime: "",
    latestDepartureTime: "",
    summaryTheme: "",
    summaryHighlight: "",
    summaryWarning: "",
    supplyAdvice: "",
    coverImageDataUrl: "",
    coverCaption: "",
    coverFocus: "center",
    hotelName: "",
    hotelAddress: "",
    hotelPhone: "",
    bookingPlatform: "",
    bookingNumber: "",
    isBooked: false,
    schedule: [],
    checklist: [],
    checkoutChecklist: makeChecklistItems(DEFAULT_CHECKOUT_CHECKLIST),
    note: "",
  };
}

function makeScheduleItem(place = ""): ScheduleItem {
  return {
    id: `schedule-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    time: "",
    place,
    note: "",
  };
}

function makeChecklistItem(text = ""): ChecklistItem {
  return {
    id: `check-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    text,
    done: false,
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

function normalizeTripSettings(value: unknown): TripSettings | null {
  if (!isPlainRecord(value)) return null;

  const defaults = makeDefaultTripSettings();
  const tags = Array.isArray(value.tags)
    ? value.tags.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean)
    : defaults.tags;
  const coverTheme = COVER_THEME_OPTIONS.some((item) => item.value === value.coverTheme)
    ? (value.coverTheme as CoverTheme)
    : defaults.coverTheme;
  const accentColor = ACCENT_COLORS.some((item) => item.value === value.accentColor)
    ? (value.accentColor as AccentColor)
    : defaults.accentColor;
  const departureChecklist = Array.isArray(value.departureChecklist)
    ? value.departureChecklist.map(normalizeChecklistItem).filter(Boolean) as ChecklistItem[]
    : defaults.departureChecklist;

  return {
    title: typeof value.title === "string" && value.title.trim() ? value.title : defaults.title,
    subtitle: typeof value.subtitle === "string" ? value.subtitle : defaults.subtitle,
    description: typeof value.description === "string" ? value.description : defaults.description,
    tags,
    startDate: typeof value.startDate === "string" ? value.startDate : "",
    coverTheme,
    accentColor,
    customCoverDataUrl: typeof value.customCoverDataUrl === "string" ? value.customCoverDataUrl : "",
    emergencyContact:
      typeof value.emergencyContact === "string" ? value.emergencyContact : "",
    vehicleInfo: typeof value.vehicleInfo === "string" ? value.vehicleInfo : "",
    tripNotes: typeof value.tripNotes === "string" ? value.tripNotes : "",
    departureChecklist,
  };
}

function normalizeScheduleItem(value: unknown): ScheduleItem | null {
  if (!isPlainRecord(value)) return null;

  const place = typeof value.place === "string" ? value.place : "";
  const time = typeof value.time === "string" ? value.time : "";
  const note = typeof value.note === "string" ? value.note : "";

  if (!place.trim() && !time.trim() && !note.trim()) return null;

  return {
    id:
      typeof value.id === "string" && value.id.trim()
        ? value.id
        : makeScheduleItem().id,
    time,
    place,
    note,
  };
}

function normalizeChecklistItem(value: unknown): ChecklistItem | null {
  if (!isPlainRecord(value)) return null;
  const text = typeof value.text === "string" ? value.text : "";
  if (!text.trim()) return null;

  return {
    id:
      typeof value.id === "string" && value.id.trim()
        ? value.id
        : makeChecklistItem().id,
    text,
    done: Boolean(value.done),
  };
}

function normalizeOneDayPlan(raw: unknown, fallbackDay?: number): DayPlan | null {
  if (!isPlainRecord(raw)) return null;

  const day = Number(raw.day ?? fallbackDay);
  if (!Number.isFinite(day) || day <= 0) return null;

  const schedule = Array.isArray(raw.schedule)
    ? raw.schedule.map(normalizeScheduleItem).filter(Boolean) as ScheduleItem[]
    : [];

  const checklist = Array.isArray(raw.checklist)
    ? raw.checklist.map(normalizeChecklistItem).filter(Boolean) as ChecklistItem[]
    : [];
  const checkoutChecklist = Array.isArray(raw.checkoutChecklist)
    ? raw.checkoutChecklist.map(normalizeChecklistItem).filter(Boolean) as ChecklistItem[]
    : makeChecklistItems(DEFAULT_CHECKOUT_CHECKLIST);

  return {
    day,
    departureTime:
      typeof raw.departureTime === "string" ? raw.departureTime : "",
    arrivalTime: typeof raw.arrivalTime === "string" ? raw.arrivalTime : "",
    latestDepartureTime:
      typeof raw.latestDepartureTime === "string" ? raw.latestDepartureTime : "",
    summaryTheme: typeof raw.summaryTheme === "string" ? raw.summaryTheme : "",
    summaryHighlight: typeof raw.summaryHighlight === "string" ? raw.summaryHighlight : "",
    summaryWarning: typeof raw.summaryWarning === "string" ? raw.summaryWarning : "",
    supplyAdvice: typeof raw.supplyAdvice === "string" ? raw.supplyAdvice : "",
    coverImageDataUrl:
      typeof raw.coverImageDataUrl === "string" ? raw.coverImageDataUrl : "",
    coverCaption:
      typeof raw.coverCaption === "string" ? raw.coverCaption : "",
    coverFocus:
      raw.coverFocus === "left" || raw.coverFocus === "right"
        ? raw.coverFocus
        : "center",
    hotelName: typeof raw.hotelName === "string" ? raw.hotelName : "",
    hotelAddress: typeof raw.hotelAddress === "string" ? raw.hotelAddress : "",
    hotelPhone: typeof raw.hotelPhone === "string" ? raw.hotelPhone : "",
    bookingPlatform:
      typeof raw.bookingPlatform === "string" ? raw.bookingPlatform : "",
    bookingNumber:
      typeof raw.bookingNumber === "string" ? raw.bookingNumber : "",
    isBooked: Boolean(raw.isBooked),
    schedule,
    checklist,
    checkoutChecklist,
    note: typeof raw.note === "string" ? raw.note : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

function normalizeImportedDayPlans(value: unknown): Record<string, DayPlan> | null {
  const result: Record<string, DayPlan> = {};

  if (Array.isArray(value)) {
    for (const raw of value) {
      const plan = normalizeOneDayPlan(raw);
      if (!plan) continue;
      result[String(plan.day)] = plan;
    }
  } else if (isPlainRecord(value)) {
    for (const [key, raw] of Object.entries(value)) {
      const plan = normalizeOneDayPlan(raw, Number(key));
      if (!plan) continue;
      result[String(plan.day)] = plan;
    }
  } else {
    return null;
  }

  return result;
}

function getTripDateLabel(startDate: string, dayNo: number) {
  if (!startDate) return "日期未设置";

  const date = new Date(`${startDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "日期未设置";

  date.setDate(date.getDate() + dayNo - 1);
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${weekdays[date.getDay()]}`;
}

function hasDayPlanContent(plan: DayPlan) {
  return Boolean(
    plan.departureTime ||
      plan.arrivalTime ||
      plan.latestDepartureTime ||
      plan.summaryTheme.trim() ||
      plan.summaryHighlight.trim() ||
      plan.summaryWarning.trim() ||
      plan.supplyAdvice.trim() ||
      plan.coverImageDataUrl ||
      plan.coverCaption.trim() ||
      plan.hotelName.trim() ||
      plan.hotelAddress.trim() ||
      plan.hotelPhone.trim() ||
      plan.bookingPlatform.trim() ||
      plan.bookingNumber.trim() ||
      plan.schedule.length ||
      plan.checklist.length ||
      plan.checkoutChecklist.length ||
      plan.note.trim()
  );
}

function getAccentPalette(accentColor: AccentColor) {
  return (
    ACCENT_COLORS.find((item) => item.value === accentColor) ??
    ACCENT_COLORS[0]
  );
}

function getAccentHex(accentColor: AccentColor) {
  return getAccentPalette(accentColor).hex;
}

function formatSavedTime(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function timeToMinutes(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
}

function inferCoverTheme(settings: TripSettings, days: EditableRouteDay[]): Exclude<CoverTheme, "auto"> {
  const text = [
    settings.title,
    settings.subtitle,
    settings.description,
    ...settings.tags,
    ...days.flatMap((day) => [day.title, day.start, day.end, day.overnight, ...(day.waypoints ?? []), ...day.highlights]),
  ].join(" ");

  if (/三亚|海南|海口|亚龙湾|蜈支洲|海岛|沙滩|海滩|海边|海岸|冲浪/.test(text)) return "beach";
  if (/沙漠|戈壁|敦煌|塔克拉玛干|新疆|吐鲁番|哈密|荒漠|胡杨/.test(text)) return "desert";
  if (/上海|北京|广州|深圳|香港|澳门|东京|大阪|首尔|城市|夜景|街区/.test(text)) return "city";
  if (/森林|湖泊|湖区|喀纳斯|九寨沟|大兴安岭|露营|峡谷|雨林/.test(text)) return "forest";
  return "mountain";
}

function getThemeImagePath(theme: Exclude<CoverTheme, "auto">) {
  return `/trip-themes/${theme}.jpg`;
}

function inferRouteRegion(text: string) {
  if (/三亚|海南|海口|陵水|万宁|琼海|文昌/.test(text)) return "海南海岛";
  if (/喀什|塔县|叶城|和田|阿克苏|库车|伊犁|乌鲁木齐|吐鲁番|哈密|新疆/.test(text)) return "新疆";
  if (/拉萨|阿里|日喀则|萨嘎|珠峰|林芝|昌都|那曲|西藏|芒康|八宿/.test(text)) return "西藏高原";
  if (/康定|新都桥|理塘|稻城|亚丁|塔公|成都|雅安|泸定|川西|四川/.test(text)) return "川西与四川";
  if (/兰州|敦煌|瓜州|张掖|甘肃|青海|西宁/.test(text)) return "甘青西北";
  if (/昆明|大理|丽江|香格里拉|云南/.test(text)) return "云南";
  if (/贵阳|黔东南|贵州/.test(text)) return "贵州";
  if (/上海|杭州|苏州|南京|黄山|江浙|华东/.test(text)) return "江南与华东";
  if (/北京|天津|河北|山西|内蒙古/.test(text)) return "华北";
  if (/东京|大阪|京都|北海道|冲绳|日本/.test(text)) return "日本";
  return "沿途旅程";
}

function getAutoRouteLine(days: EditableRouteDay[]) {
  const points = days.flatMap((day, index) => {
    const values = index === 0 ? [day.start, day.end] : [day.end];
    return values.map((item) => item.trim()).filter(Boolean);
  });
  const unique = points.filter((item, index) => index === 0 || item !== points[index - 1]);
  if (unique.length <= 8) return unique;
  const selectedIndexes = [0, 1, Math.round(unique.length * 0.25), Math.round(unique.length * 0.5), Math.round(unique.length * 0.75), unique.length - 2, unique.length - 1];
  return selectedIndexes.map((index) => unique[Math.max(0, Math.min(unique.length - 1, index))]).filter((item, index, array) => array.indexOf(item) === index);
}

function getAutoTripStages(days: EditableRouteDay[]) {
  if (days.length === 0) return [];
  const groups: { region: string; startDay: number; endDay: number; start: string; end: string }[] = [];

  for (const day of days) {
    const text = [day.title, day.start, day.end, day.overnight, ...(day.waypoints ?? [])].join(" ");
    const region = inferRouteRegion(text);
    const last = groups[groups.length - 1];
    if (last && last.region === region) {
      last.endDay = day.day;
      last.end = day.end;
    } else {
      groups.push({ region, startDay: day.day, endDay: day.day, start: day.start, end: day.end });
    }
  }

  if (groups.length === 1 && days.length > 6) {
    const chunkSize = Math.max(3, Math.ceil(days.length / 4));
    return Array.from({ length: Math.ceil(days.length / chunkSize) }, (_, index) => {
      const chunk = days.slice(index * chunkSize, (index + 1) * chunkSize);
      return {
        region: `第 ${index + 1} 阶段`,
        startDay: chunk[0].day,
        endDay: chunk[chunk.length - 1].day,
        start: chunk[0].start,
        end: chunk[chunk.length - 1].end,
      };
    });
  }

  return groups.slice(0, 8);
}

async function compressImageFile(file: File, maxWidth = 1280, maxHeight = 800, quality = 0.78) {
  if (!file.type.startsWith("image/")) throw new Error("请选择图片文件。");
  if (file.size > 15 * 1024 * 1024) throw new Error("图片太大，请选择 15MB 以内的照片。");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("图片读取失败。"));
    reader.readAsDataURL(file);
  });

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("图片解析失败。"));
    element.src = dataUrl;
  });

  const ratio = Math.min(1, maxWidth / image.width, maxHeight / image.height);
  const width = Math.max(1, Math.round(image.width * ratio));
  const height = Math.max(1, Math.round(image.height * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("当前浏览器无法处理图片。");
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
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

function getDayRiskNotices(
  day: EditableRouteDay,
  plan?: DayPlan
): RiskNotice[] {
  const notices: RiskNotice[] = [];
  const durationSeconds = day.durationSeconds ?? 0;
  const durationHours = durationSeconds / 3600;
  const highAltitudeText = `${day.title} ${day.start} ${day.end} ${day.overnight} ${(
    day.waypoints ?? []
  ).join(" ")}`;
  const isHighAltitude =
    /塔县|三十里营房|大红柳滩|狮泉河|阿里|札达|塔尔钦|冈仁波齐|玛旁雍措|萨嘎|定日|珠峰|拉萨|嘉黎|边坝|萨普|洛隆|八宿|芒康|理塘|稻城|亚丁/.test(
      highAltitudeText
    );

  if (day.isDriveDay && day.start.trim() === day.end.trim()) {
    notices.push({
      id: "drive-same-point",
      level: "high",
      title: "起终点需要确认",
      reason: "这一天被标记为自驾日，但起点和终点相同。",
    });
  }

  if (
    !day.isDriveDay &&
    day.start.trim() !== day.end.trim() &&
    !day.isReturnDay
  ) {
    notices.push({
      id: "non-drive-different-points",
      level: "medium",
      title: "交通方式需要确认",
      reason: "这一天不是自驾日，但起点和终点不同，也没有标记为返程。",
    });
  }

  if (isHighAltitude && durationHours >= 7) {
    notices.push({
      id: "altitude-long-drive",
      level: "high",
      title: "高海拔长途驾驶",
      reason: `路线名称匹配到高海拔地区，预计驾驶约 ${durationHours.toFixed(
        1
      )} 小时，建议提前出发并预留补给与休息时间。`,
    });
  } else {
    if (durationHours >= 9) {
      notices.push({
        id: "very-long-drive",
        level: "high",
        title: "预计驾驶超过 9 小时",
        reason: `百度路线规划约 ${durationHours.toFixed(
          1
        )} 小时，建议拆分行程或明显提前出发。`,
      });
    } else if (durationHours >= 7.5) {
      notices.push({
        id: "long-drive",
        level: "medium",
        title: "当天驾驶时间较长",
        reason: `百度路线规划约 ${durationHours.toFixed(
          1
        )} 小时，建议增加休息和补给余量。`,
      });
    }

    if (isHighAltitude) {
      notices.push({
        id: "high-altitude",
        level: "medium",
        title: "可能经过高海拔区域",
        reason: "路线名称匹配到常见高海拔地点；这是关键词判断，请结合真实海拔和身体状况确认。",
      });
    }
  }

  const plannedDeparture = timeToMinutes(plan?.departureTime ?? "");
  const latestDeparture = timeToMinutes(plan?.latestDepartureTime ?? "");
  if (
    plannedDeparture !== null &&
    latestDeparture !== null &&
    plannedDeparture > latestDeparture
  ) {
    notices.push({
      id: "departure-after-latest",
      level: "high",
      title: "计划出发晚于最晚出发时间",
      reason: `推荐出发为 ${plan?.departureTime}，但最晚出发设置为 ${plan?.latestDepartureTime}。`,
    });
  }

  if (day.isHighIntensity) {
    notices.push({
      id: "high-intensity",
      level: "medium",
      title: "已标记为强度日",
      reason: "这是路书编辑者手动设置的强度标记，建议减少额外停留或准备备选方案。",
    });
  }

  if (day.overnight.includes("待填写") && !plan?.hotelName.trim()) {
    notices.push({
      id: "lodging-missing",
      level: "medium",
      title: "住宿尚未确认",
      reason: "路线住宿和详细酒店信息都还没有填写。",
    });
  }

  if (day.title.includes("新增路线") || day.end.includes("待填写")) {
    notices.push({
      id: "route-incomplete",
      level: "info",
      title: "路线还没完善",
      reason: "标题或终点仍包含“新增路线 / 待填写”。",
    });
  }

  if ((plan?.schedule.length ?? 0) >= 6) {
    notices.push({
      id: "many-schedule-items",
      level: "info",
      title: "当天安排较多",
      reason: `时间线里有 ${plan?.schedule.length} 个安排，建议确认是否留有机动时间。`,
    });
  }

  const order: Record<RiskLevel, number> = {
    high: 0,
    medium: 1,
    info: 2,
  };

  return notices.sort((a, b) => order[a.level] - order[b.level]);
}

function getDayRisks(day: EditableRouteDay, plan?: DayPlan) {
  return getDayRiskNotices(day, plan).map((notice) => notice.title);
}



function isMobileScreen() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 768px)").matches;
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

function UiIcon({
  name,
  size = 18,
}: {
  name: UiIconName;
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  if (name === "edit") {
    return (
      <svg {...common}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </svg>
    );
  }

  if (name === "eye") {
    return (
      <svg {...common}>
        <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  }

  if (name === "save") {
    return (
      <svg {...common}>
        <path d="M5 3h12l2 2v16H5Z" />
        <path d="M8 3v6h8V3" />
        <path d="M8 21v-7h8v7" />
      </svg>
    );
  }

  if (name === "more") {
    return (
      <svg {...common}>
        <circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        <circle cx="19" cy="12" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (name === "settings") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1v4H21a1.7 1.7 0 0 0-1.6 1Z" />
      </svg>
    );
  }

  if (name === "download") {
    return (
      <svg {...common}>
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M4 21h16" />
      </svg>
    );
  }

  if (name === "upload") {
    return (
      <svg {...common}>
        <path d="M12 21V9" />
        <path d="m7 14 5-5 5 5" />
        <path d="M4 3h16" />
      </svg>
    );
  }

  if (name === "print") {
    return (
      <svg {...common}>
        <path d="M6 9V3h12v6" />
        <rect x="6" y="14" width="12" height="7" rx="1" />
        <path d="M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
      </svg>
    );
  }

  if (name === "refresh") {
    return (
      <svg {...common}>
        <path d="M20 11a8 8 0 1 0-2.3 5.7" />
        <path d="M20 4v7h-7" />
      </svg>
    );
  }

  if (name === "trash") {
    return (
      <svg {...common}>
        <path d="M4 7h16" />
        <path d="M9 3h6l1 4H8Z" />
        <path d="m7 7 1 14h8l1-14" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export default function Home() {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const saveButtonRef = useRef<HTMLButtonElement | null>(null);
  const saveModalRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const [days, setDays] = useState<EditableRouteDay[]>(
    routeDays as EditableRouteDay[]
  );

  const [placeCoords, setPlaceCoords] =
    useState<Record<string, PlaceCoord>>(DEFAULT_PLACE_COORDS);

  const [dayRecords, setDayRecords] = useState<Record<string, DayRecord>>({});
  const [dayPhotos, setDayPhotos] = useState<Record<string, DayPhoto[]>>({});
  const [gpxTracks, setGpxTracks] = useState<Record<string, GpxTrack[]>>({});
  const [dayExpenses, setDayExpenses] = useState<Record<string, DayExpense>>({});
  const [tripSettings, setTripSettings] = useState<TripSettings>(() =>
    makeDefaultTripSettings()
  );
  const [dayPlans, setDayPlans] = useState<Record<string, DayPlan>>({});
  const [daySearch, setDaySearch] = useState("");
  const [dayFilter, setDayFilter] = useState<DayFilter>("all");
  const [isMorePanelOpen, setIsMorePanelOpen] = useState(false);
  const [isTripEditorOpen, setIsTripEditorOpen] = useState(false);
  const [moduleOrder, setModuleOrder] =
    useState<ModuleKey[]>(DEFAULT_MODULE_ORDER);
  const [draggingModule, setDraggingModule] = useState<ModuleKey | null>(null);

  const [routeCacheCount, setRouteCacheCount] = useState(0);
  const [isViewMode, setIsViewMode] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isDayPickerOpen, setIsDayPickerOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState("route-detail-section");
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState("");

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
    function westRoadTripMobileInputFocusFix(event: globalThis.TouchEvent) {
      const rawTarget = event.target;

      if (!(rawTarget instanceof Element)) {
        return;
      }

      const field = rawTarget.closest("input, textarea");

      if (
        !(
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement
        )
      ) {
        return;
      }

      if (field instanceof HTMLInputElement) {
        const ignoredTypes = ["button", "submit", "reset", "checkbox", "radio", "file"];

        if (ignoredTypes.includes(field.type)) {
          return;
        }
      }

      if (field.readOnly || field.disabled) {
        return;
      }

      field.focus();

      if (field instanceof HTMLInputElement) {
        const length = field.value.length;
        try {
          field.setSelectionRange(length, length);
        } catch {}
      }
    }

    document.addEventListener("touchstart", westRoadTripMobileInputFocusFix, {
      capture: true,
      passive: true,
    });

    return () => {
      document.removeEventListener(
        "touchstart",
        westRoadTripMobileInputFocusFix,
        true
      );
    };
  }, []);


  useEffect(() => {
    if (!isSaveModalOpen) return;

    const scrollY = window.scrollY;
    const previousBodyPosition = document.body.style.position;
    const previousBodyTop = document.body.style.top;
    const previousBodyLeft = document.body.style.left;
    const previousBodyRight = document.body.style.right;
    const previousBodyWidth = document.body.style.width;
    const previousBodyOverflow = document.body.style.overflow;

    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      const firstButton = saveModalRef.current?.querySelector<HTMLButtonElement>(
        '[data-save-modal-autofocus="true"]'
      );
      firstButton?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.position = previousBodyPosition;
      document.body.style.top = previousBodyTop;
      document.body.style.left = previousBodyLeft;
      document.body.style.right = previousBodyRight;
      document.body.style.width = previousBodyWidth;
      document.body.style.overflow = previousBodyOverflow;
      window.scrollTo(0, scrollY);
      saveButtonRef.current?.focus();
    };
  }, [isSaveModalOpen]);

  useEffect(() => {
    if (!isDayPickerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isDayPickerOpen]);

  useEffect(() => {
    if (!isMorePanelOpen) return;

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-more-trigger='true']")) return;
      if (moreMenuRef.current?.contains(target)) return;
      setIsMorePanelOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, {
      passive: true,
    });

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [isMorePanelOpen]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const forcedMode = urlParams.get("mode");
    const savedMode = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);

    if (forcedMode === "view") {
      setIsViewMode(true);
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, "view");
    } else if (forcedMode === "edit") {
      setIsViewMode(false);
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, "edit");
    } else if (savedMode === "view") {
      setIsViewMode(true);
    } else {
      setIsViewMode(false);
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, "edit");
    }

    const savedModuleOrder = readLocalStorageJson(MODULE_ORDER_STORAGE_KEY);
    const normalizedModuleOrder = normalizeModuleOrder(savedModuleOrder);
    setModuleOrder(normalizedModuleOrder);

    const savedAt = window.localStorage.getItem(LAST_EXPLICIT_SAVE_KEY);
    if (savedAt) {
      setLastSavedAt(savedAt);
    }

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

    const savedTripSettings = readLocalStorageJson(TRIP_SETTINGS_STORAGE_KEY);
    const normalizedTripSettings = normalizeTripSettings(savedTripSettings);
    if (normalizedTripSettings) {
      setTripSettings(normalizedTripSettings);
    }

    const savedDayPlans = readLocalStorageJson(DAY_PLANS_STORAGE_KEY);
    const normalizedDayPlans = normalizeImportedDayPlans(savedDayPlans);
    if (normalizedDayPlans) {
      setDayPlans(normalizedDayPlans);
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

        const importedTripSettings = normalizeTripSettings(parsed?.tripSettings);
        const importedDayPlans = normalizeImportedDayPlans(parsed?.dayPlans);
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

        if (importedTripSettings) {
          setTripSettings(importedTripSettings);
          window.localStorage.setItem(
            TRIP_SETTINGS_STORAGE_KEY,
            JSON.stringify(importedTripSettings)
          );
        }

        if (importedDayPlans !== null) {
          setDayPlans(importedDayPlans);
          window.localStorage.setItem(
            DAY_PLANS_STORAGE_KEY,
            JSON.stringify(importedDayPlans)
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
        if (isMobileScreen()) {
          window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, "edit");
          setIsViewMode(false);
        } else {
          window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, "view");
          setIsViewMode(true);
          setIsEditing(false);
        }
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
  const selectedPlan =
    dayPlans[String(selectedDay.day)] ?? makeEmptyDayPlan(selectedDay.day);
  const selectedDateLabel = getTripDateLabel(
    tripSettings.startDate,
    selectedDay.day
  );
  const selectedDayIndex = days.findIndex((day) => day.day === selectedDay.day);
  const previousDayNo =
    selectedDayIndex > 0 ? days[selectedDayIndex - 1]?.day : undefined;
  const nextDayNo =
    selectedDayIndex >= 0 && selectedDayIndex < days.length - 1
      ? days[selectedDayIndex + 1]?.day
      : undefined;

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

  const selectedRiskNotices = getDayRiskNotices(selectedDay, selectedPlan);
  const primaryRiskNotice = selectedRiskNotices[0];

  useEffect(() => {
    if (!selectedDay || isEditing) return;
    setEditForm(toEditForm(selectedDay));
  }, [selectedDayNo, selectedDay, isEditing]);

  useEffect(() => {
    const selectedButton = document.getElementById(
      `day-nav-item-${selectedDayNo}`
    );
    selectedButton?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [selectedDayNo]);

  useEffect(() => {
    let frame = 0;

    function updateActiveSection() {
      frame = 0;
      const threshold = window.innerWidth < 1024 ? 112 : 132;
      let currentId = "route-detail-section";

      for (const item of DAY_SECTION_NAV_ITEMS) {
        const element = document.getElementById(item.id);
        if (!element) continue;

        if (element.getBoundingClientRect().top <= threshold) {
          currentId = item.id;
        }
      }

      setActiveSectionId((current) =>
        current === currentId ? current : currentId
      );
    }

    function handleScroll() {
      if (frame) return;
      frame = window.requestAnimationFrame(updateActiveSection);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    const timer = window.setTimeout(updateActiveSection, 0);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.clearTimeout(timer);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [selectedDayNo, moduleOrder, isViewMode]);

  function markDirty() {
    setIsDirty(true);
  }

  function saveDays(nextDays: EditableRouteDay[]) {
    markDirty();
    setDays(nextDays);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDays));
  }

  function savePlaceCoords(nextCoords: Record<string, PlaceCoord>) {
    markDirty();
    setPlaceCoords(nextCoords);
    window.localStorage.setItem(PLACE_STORAGE_KEY, JSON.stringify(nextCoords));
  }

  function saveModuleOrder(nextOrder: ModuleKey[]) {
    markDirty();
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
    markDirty();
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
    markDirty();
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
    markDirty();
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

    markDirty();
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
    markDirty();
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

  function saveTripSettings(nextSettings: TripSettings) {
    markDirty();
    setTripSettings(nextSettings);
    window.localStorage.setItem(
      TRIP_SETTINGS_STORAGE_KEY,
      JSON.stringify(nextSettings)
    );
  }

  function saveDayPlan(plan: DayPlan) {
    markDirty();
    const nextPlan: DayPlan = {
      ...plan,
      day: plan.day,
      updatedAt: new Date().toISOString(),
    };

    const nextPlans = { ...dayPlans };
    if (hasDayPlanContent(nextPlan)) {
      nextPlans[String(plan.day)] = nextPlan;
    } else {
      delete nextPlans[String(plan.day)];
    }

    setDayPlans(nextPlans);
    window.localStorage.setItem(DAY_PLANS_STORAGE_KEY, JSON.stringify(nextPlans));
  }

  function saveAllDayPlans(nextPlans: Record<string, DayPlan>) {
    markDirty();
    setDayPlans(nextPlans);
    window.localStorage.setItem(DAY_PLANS_STORAGE_KEY, JSON.stringify(nextPlans));
  }

  function saveAllDayRecords(nextRecords: Record<string, DayRecord>) {
    markDirty();
    setDayRecords(nextRecords);
    window.localStorage.setItem(DAY_RECORDS_STORAGE_KEY, JSON.stringify(nextRecords));
  }

  function saveAllDayPhotos(nextPhotos: Record<string, DayPhoto[]>) {
    markDirty();
    setDayPhotos(nextPhotos);
    window.localStorage.setItem(DAY_PHOTOS_STORAGE_KEY, JSON.stringify(nextPhotos));
  }

  function saveAllGpxTracks(nextTracks: Record<string, GpxTrack[]>) {
    markDirty();
    setGpxTracks(nextTracks);
    window.localStorage.setItem(GPX_TRACKS_STORAGE_KEY, JSON.stringify(nextTracks));
  }

  function saveAllDayExpenses(nextExpenses: Record<string, DayExpense>) {
    markDirty();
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

  function shiftPlansForInsert(insertAfterDayNo: number) {
    const nextPlans: Record<string, DayPlan> = {};

    for (const [key, plan] of Object.entries(dayPlans)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;
      const newDayNo = oldDayNo > insertAfterDayNo ? oldDayNo + 1 : oldDayNo;
      nextPlans[String(newDayNo)] = { ...plan, day: newDayNo };
    }

    saveAllDayPlans(nextPlans);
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

  function shiftPlansForDelete(deleteDayNo: number) {
    const nextPlans: Record<string, DayPlan> = {};

    for (const [key, plan] of Object.entries(dayPlans)) {
      const oldDayNo = Number(key);
      if (!Number.isFinite(oldDayNo)) continue;
      if (oldDayNo === deleteDayNo) continue;
      const newDayNo = oldDayNo > deleteDayNo ? oldDayNo - 1 : oldDayNo;
      nextPlans[String(newDayNo)] = { ...plan, day: newDayNo };
    }

    saveAllDayPlans(nextPlans);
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
    shiftPlansForInsert(insertAfterDayNo);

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
    shiftPlansForDelete(deleteDayNo);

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

  function handleSelectDay(
    dayNo: number,
    targetSectionId = "route-detail-section"
  ) {
    setSelectedDayNo(dayNo);
    setIsEditing(false);
    setPoiResults([]);
    setPoiSearchMessage("");
    setRouteCacheCount(getRouteCacheCountFromStorage());
    setIsDayPickerOpen(false);
    setActiveSectionId(targetSectionId);

    window.setTimeout(() => {
      scrollToSection(targetSectionId);
    }, 0);
  }

  function handleAdjacentDay(dayNo: number | undefined) {
    if (!dayNo) return;
    handleSelectDay(dayNo, activeSectionId);
  }

  function handleSectionJump(sectionId: string) {
    setActiveSectionId(sectionId);
    scrollToSection(sectionId);
  }

  function scrollToSection(sectionId: string) {
    const element = document.getElementById(sectionId);

    if (!element) return;

    element.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function openSaveModal() {
    if (isViewMode) return;
    setIsSaveModalOpen(true);
  }

  function closeSaveModal() {
    setIsSaveModalOpen(false);
  }

  function handleSaveModalKeyDown(
    event: ReactKeyboardEvent<HTMLDivElement>
  ) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeSaveModal();
      return;
    }

    if (event.key !== "Tab") return;

    const modal = saveModalRef.current;
    if (!modal) return;

    const focusableElements = Array.from(
      modal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => element.getAttribute("aria-hidden") !== "true");

    if (focusableElements.length === 0) {
      event.preventDefault();
      return;
    }

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    const activeElement = document.activeElement;

    if (event.shiftKey && activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  }

  function toggleViewMode() {
    closeSaveModal();
    setIsDayPickerOpen(false);
    setIsMorePanelOpen(false);
    setIsTripEditorOpen(false);

    setIsViewMode((current) => {
      const next = !current;
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next ? "view" : "edit");
      return next;
    });

    setIsEditing(false);
    setDraggingModule(null);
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

    markDirty();

    window.localStorage.removeItem(DAY_RECORDS_STORAGE_KEY);
    setDayRecords({});
  }

  function resetAllDayPhotos() {
    const ok = window.confirm(
      "确定清空全部照片索引吗？这只会删除网页里的照片记录，不会删除你电脑里的真实照片文件。建议先导出完整备份。"
    );
    if (!ok) return;

    markDirty();

    window.localStorage.removeItem(DAY_PHOTOS_STORAGE_KEY);
    setDayPhotos({});
  }

  function resetAllGpxTracks() {
    const ok = window.confirm(
      "确定清空全部 GPX 轨迹吗？这只会删除网页里的轨迹数据，不会删除你电脑里的原始 GPX 文件。建议先导出完整备份。"
    );
    if (!ok) return;

    markDirty();

    window.localStorage.removeItem(GPX_TRACKS_STORAGE_KEY);
    setGpxTracks({});
  }

  function resetAllDayExpenses() {
    const ok = window.confirm(
      "确定清空全部费用记录吗？这会删除油费、过路费、住宿费、餐饮费等费用数据。建议先导出完整备份。"
    );
    if (!ok) return;

    markDirty();

    window.localStorage.removeItem(DAY_EXPENSES_STORAGE_KEY);
    setDayExpenses({});
  }


  function handleSaveAllToLocal() {
    setIsSaving(true);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(days));
      window.localStorage.setItem(PLACE_STORAGE_KEY, JSON.stringify(placeCoords));
      window.localStorage.setItem(DAY_RECORDS_STORAGE_KEY, JSON.stringify(dayRecords));
      window.localStorage.setItem(DAY_PHOTOS_STORAGE_KEY, JSON.stringify(dayPhotos));
      window.localStorage.setItem(GPX_TRACKS_STORAGE_KEY, JSON.stringify(gpxTracks));
      window.localStorage.setItem(DAY_EXPENSES_STORAGE_KEY, JSON.stringify(dayExpenses));
      window.localStorage.setItem(TRIP_SETTINGS_STORAGE_KEY, JSON.stringify(tripSettings));
      window.localStorage.setItem(DAY_PLANS_STORAGE_KEY, JSON.stringify(dayPlans));
      window.localStorage.setItem(MODULE_ORDER_STORAGE_KEY, JSON.stringify(moduleOrder));
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, isViewMode ? "view" : "edit");

      const savedAt = new Date().toISOString();
      window.localStorage.setItem(LAST_EXPLICIT_SAVE_KEY, savedAt);
      setLastSavedAt(savedAt);
      setIsDirty(false);
      closeSaveModal();
    } catch {
      window.alert("保存失败：浏览器本地存储空间可能不足。建议先导出完整备份，并减少大尺寸图片。");
    } finally {
      window.setTimeout(() => setIsSaving(false), 300);
    }
  }

  function handleOnlineSavePending() {
    window.alert(
      "保存到网址功能正在准备中。EdgeOne KV 现在还在审核，审核通过后这里会接入线上草稿/管理员发布功能。"
    );
  }

  function handleRestoreOriginalVersion() {
    const ok = window.confirm(
      "确定恢复原始版本吗？这会清空当前浏览器里的本地修改，重新加载网站发布时的默认路书。"
    );

    if (!ok) return;

    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(PLACE_STORAGE_KEY);
    window.localStorage.removeItem(DAY_RECORDS_STORAGE_KEY);
    window.localStorage.removeItem(DAY_PHOTOS_STORAGE_KEY);
    window.localStorage.removeItem(GPX_TRACKS_STORAGE_KEY);
    window.localStorage.removeItem(DAY_EXPENSES_STORAGE_KEY);
    window.localStorage.removeItem(TRIP_SETTINGS_STORAGE_KEY);
    window.localStorage.removeItem(DAY_PLANS_STORAGE_KEY);
    window.localStorage.removeItem(MODULE_ORDER_STORAGE_KEY);
    window.localStorage.removeItem(BAIDU_ROUTE_CACHE_KEY);
    window.localStorage.removeItem(LEGACY_ROUTE_CACHE_KEY);
    window.localStorage.removeItem(BUNDLED_SHARE_LOADED_KEY);
    window.localStorage.removeItem(LAST_EXPLICIT_SAVE_KEY);

    closeSaveModal();
    window.location.reload();
  }

  function exportRouteJson() {
    const routeCache = readLocalStorageJson(BAIDU_ROUTE_CACHE_KEY) ?? {};
    const legacyRouteCache = readLocalStorageJson(LEGACY_ROUTE_CACHE_KEY);

    const backup: Record<string, unknown> = {
      version: 21,
      backupType: "west-road-trip-full-backup",
      exportedAt: new Date().toISOString(),
      localStorageKeys: {
        routeDays: STORAGE_KEY,
        placeCoords: PLACE_STORAGE_KEY,
        dayRecords: DAY_RECORDS_STORAGE_KEY,
        dayPhotos: DAY_PHOTOS_STORAGE_KEY,
        gpxTracks: GPX_TRACKS_STORAGE_KEY,
        dayExpenses: DAY_EXPENSES_STORAGE_KEY,
        tripSettings: TRIP_SETTINGS_STORAGE_KEY,
        dayPlans: DAY_PLANS_STORAGE_KEY,
        moduleOrder: MODULE_ORDER_STORAGE_KEY,
        baiduRouteCache: BAIDU_ROUTE_CACHE_KEY,
      },
      routeDays: days,
      placeCoords,
      dayRecords,
      dayPhotos,
      gpxTracks,
      dayExpenses,
      tripSettings,
      dayPlans,
      moduleOrder,
      baiduRouteCache: routeCache,
    };

    if (legacyRouteCache) {
      backup.legacyBaiduRouteCacheV1 = legacyRouteCache;
    }

    downloadJson("west-road-trip-full-backup.json", backup);
    closeSaveModal();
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

    const shareDayPlans = Object.fromEntries(
      Object.entries(dayPlans).map(([key, plan]) => [
        key,
        {
          day: plan.day,
          departureTime: plan.departureTime,
          arrivalTime: plan.arrivalTime,
          latestDepartureTime: plan.latestDepartureTime,
          summaryTheme: plan.summaryTheme,
          summaryHighlight: plan.summaryHighlight,
          summaryWarning: plan.summaryWarning,
          supplyAdvice: plan.supplyAdvice,
          coverImageDataUrl: plan.coverImageDataUrl,
          coverCaption: plan.coverCaption,
          coverFocus: plan.coverFocus,
          hotelName: "",
          hotelAddress: "",
          hotelPhone: "",
          bookingPlatform: "",
          bookingNumber: "",
          isBooked: false,
          schedule: plan.schedule,
          checklist: plan.checklist,
          checkoutChecklist: plan.checkoutChecklist,
          note: plan.note,
          updatedAt: plan.updatedAt,
        },
      ])
    );

    const shareBackup = {
      version: 21,
      backupType: "west-road-trip-share-backup",
      exportedAt: new Date().toISOString(),
      privacyNote:
        "分享版备份已隐藏住宿与预订信息、紧急联系人、车辆信息、照片文件名/文件夹、GPX 坐标点、补给备注、照片总备注、轨迹备注和费用明细。",
      routeDays: shareDays,
      placeCoords,
      dayRecords: shareRecords,
      dayPhotos: sharePhotos,
      gpxTracks: shareTracks,
      tripSettings: {
        ...tripSettings,
        emergencyContact: "",
        vehicleInfo: "",
      },
      dayPlans: shareDayPlans,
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
      const importedTripSettings = normalizeTripSettings(parsed?.tripSettings);
      const importedDayPlans = normalizeImportedDayPlans(parsed?.dayPlans);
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
        !importedTripSettings &&
        importedDayPlans === null &&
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

      if (importedTripSettings) {
        saveTripSettings(importedTripSettings);
      }

      if (importedDayPlans !== null) {
        saveAllDayPlans(importedDayPlans);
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

  const activeCoverTheme =
    tripSettings.coverTheme === "auto"
      ? inferCoverTheme(tripSettings, days)
      : tripSettings.coverTheme;
  const heroBackgroundImage =
    tripSettings.customCoverDataUrl || getThemeImagePath(activeCoverTheme);
  const routeLine = useMemo(() => getAutoRouteLine(days), [days]);
  const tripStages = useMemo(() => getAutoTripStages(days), [days]);
  const tripPalette = getAccentPalette(tripSettings.accentColor);
  const tripAccent = tripPalette.hex;
  const saveStatusLabel = isSaving
    ? "保存中…"
    : isDirty
      ? "保存修改"
      : lastSavedAt
        ? `已保存 ${formatSavedTime(lastSavedAt)}`
        : "保存";
  const mobileSaveStatusLabel = isSaving
    ? "保存中…"
    : isDirty
      ? "保存修改"
      : "已保存";
  const pageThemeImage = getThemeImagePath(activeCoverTheme);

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

  const displayModuleOrder = useMemo(
    () => ["map", ...moduleOrder.filter((item) => item !== "map")] as ModuleKey[],
    [moduleOrder]
  );

  const filteredDays = useMemo(() => {
    const cleanSearch = daySearch.trim().toLowerCase();

    return days.filter((day) => {
      const plan = dayPlans[String(day.day)] ?? makeEmptyDayPlan(day.day);
      const photos = dayPhotos[String(day.day)] ?? [];
      const tracks = gpxTracks[String(day.day)] ?? [];
      const record = dayRecords[String(day.day)] ?? makeEmptyDayRecord(day.day);
      const expense = dayExpenses[String(day.day)] ?? makeEmptyDayExpense(day.day);
      const completion = getDayCompletion({
        day,
        record,
        photos,
        tracks,
        expense,
        placeCoords,
      });

      const haystack = [
        day.title,
        day.start,
        day.end,
        day.overnight,
        day.nature,
        ...day.roads,
        ...(day.waypoints ?? []),
        ...day.highlights,
        plan.hotelName,
        plan.hotelAddress,
        plan.note,
        plan.summaryTheme,
        plan.summaryHighlight,
        plan.summaryWarning,
        plan.supplyAdvice,
        ...plan.schedule.flatMap((item) => [item.place, item.note, item.time]),
        getTripDateLabel(tripSettings.startDate, day.day),
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = !cleanSearch || haystack.includes(cleanSearch);
      if (!matchesSearch) return false;

      if (dayFilter === "risk") return getDayRiskNotices(day, plan).length > 0;
      if (dayFilter === "unfinished") return completion.done < completion.total;
      if (dayFilter === "photos") return photos.some(hasPhotoContent) || Boolean(plan.coverImageDataUrl);
      if (dayFilter === "gpx") return tracks.length > 0;
      return true;
    });
  }, [
    daySearch,
    dayFilter,
    days,
    dayPlans,
    dayPhotos,
    gpxTracks,
    dayRecords,
    dayExpenses,
    placeCoords,
    tripSettings.startDate,
  ]);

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
      if (isViewMode) return null;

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
    <main
      className={`trip-page trip-page-${activeCoverTheme} min-h-screen pb-28 text-slate-900 lg:pb-12`}
      style={
        {
          "--trip-accent": tripAccent,
          "--trip-accent-dark": tripPalette.dark,
          "--trip-accent-soft": tripPalette.soft,
          "--trip-accent-rgb": tripPalette.rgb,
          "--trip-page-image": `url("${pageThemeImage}")`,
        } as CSSProperties
      }
    >
      <header className="no-print app-header">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="min-w-0 text-left"
          >
            <p className="truncate text-base font-black tracking-tight sm:text-lg">
              {tripSettings.title || "我的旅行路书"}
            </p>
            <p className="truncate text-xs text-slate-500">
              {days.length} 天 · {tripSettings.startDate ? getTripDateLabel(tripSettings.startDate, 1).replace(/\s周./, "") : "日期待定"}
            </p>
          </button>

          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            {isViewMode ? (
              <button
                type="button"
                onClick={toggleViewMode}
                className="command-primary"
              >
                <UiIcon name="edit" />
                <span>编辑路书</span>
              </button>
            ) : (
              <div className="command-bar">
                <span className="command-mode-indicator">
                  <span className="command-mode-dot" />
                  编辑中
                </span>
                <span className="command-divider" />
                <button
                  type="button"
                  onClick={toggleViewMode}
                  className="command-secondary"
                >
                  <UiIcon name="eye" />
                  <span>预览</span>
                </button>
                <span className="command-divider" />
                <button
                  ref={saveButtonRef}
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={isSaveModalOpen}
                  onClick={openSaveModal}
                  className={`command-save ${isDirty ? "is-dirty" : "is-saved"}`}
                >
                  <UiIcon name="save" />
                  <span>{saveStatusLabel}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              data-more-trigger="true"
              aria-label="更多操作"
              aria-expanded={isMorePanelOpen}
              onClick={() => setIsMorePanelOpen((current) => !current)}
              className="command-icon-button"
            >
              <UiIcon name="more" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:hidden">
            {isViewMode ? (
              <button type="button" onClick={toggleViewMode} className="mobile-edit-button">
                <UiIcon name="edit" size={17} />
                编辑
              </button>
            ) : (
              <span className="mobile-edit-status">
                <span className="command-mode-dot" />
                编辑中
              </span>
            )}

            <button
              type="button"
              data-more-trigger="true"
              aria-label="更多操作"
              aria-expanded={isMorePanelOpen}
              onClick={() => setIsMorePanelOpen((current) => !current)}
              className="command-icon-button"
            >
              <UiIcon name="more" />
            </button>
          </div>
        </div>
      </header>

      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => importRouteJson(event.target.files?.[0])}
      />

      {isMorePanelOpen && (
        <div
          ref={moreMenuRef}
          className="no-print more-menu-popover"
          role="menu"
          aria-label="更多操作"
        >
          <div className="more-menu-heading">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                更多操作
              </p>
              <p className="mt-1 font-black text-slate-900">
                {isViewMode ? "查看与分享" : "路书与数据"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsMorePanelOpen(false)}
              className="more-menu-close"
              aria-label="关闭更多操作"
            >
              <UiIcon name="close" size={17} />
            </button>
          </div>

          {!isViewMode && (
            <div className="more-menu-group">
              <p className="more-menu-label">路书</p>
              <button
                type="button"
                onClick={() => {
                  setIsTripEditorOpen(true);
                  setIsMorePanelOpen(false);
                  window.setTimeout(() => {
                    document
                      .getElementById("trip-identity-editor")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }, 0);
                }}
                className="more-menu-item"
              >
                <span className="more-menu-icon">
                  <UiIcon name="settings" />
                </span>
                <span>
                  <strong>路书设置</strong>
                  <small>标题、日期、封面、主题色与全程资料</small>
                </span>
              </button>
            </div>
          )}

          <div className="more-menu-group">
            <p className="more-menu-label">输出</p>
            <button
              type="button"
              onClick={() => {
                setIsMorePanelOpen(false);
                window.print();
              }}
              className="more-menu-item"
            >
              <span className="more-menu-icon">
                <UiIcon name="print" />
              </span>
              <span>
                <strong>打印 / 另存 PDF</strong>
                <small>生成便于携带的离线路书</small>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsMorePanelOpen(false);
                exportShareJson();
              }}
              className="more-menu-item"
            >
              <span className="more-menu-icon">
                <UiIcon name="download" />
              </span>
              <span>
                <strong>导出分享版</strong>
                <small>隐藏部分私人和技术数据</small>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsMorePanelOpen(false);
                exportRouteJson();
              }}
              className="more-menu-item"
            >
              <span className="more-menu-icon">
                <UiIcon name="download" />
              </span>
              <span>
                <strong>导出完整备份</strong>
                <small>保留全部路书数据和设置</small>
              </span>
            </button>
          </div>

          {!isViewMode && (
            <div className="more-menu-group">
              <p className="more-menu-label">数据工具</p>
              <button
                type="button"
                onClick={() => {
                  setIsMorePanelOpen(false);
                  openImportFilePicker();
                }}
                className="more-menu-item"
              >
                <span className="more-menu-icon">
                  <UiIcon name="upload" />
                </span>
                <span>
                  <strong>导入完整备份</strong>
                  <small>用 JSON 覆盖当前浏览器数据</small>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMorePanelOpen(false);
                  resetRouteCache();
                }}
                className="more-menu-item"
              >
                <span className="more-menu-icon">
                  <UiIcon name="refresh" />
                </span>
                <span>
                  <strong>清除路线缓存</strong>
                  <small>{routeCacheCount} 条百度路线缓存</small>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMorePanelOpen(false);
                  resetModuleOrder();
                }}
                className="more-menu-item"
              >
                <span className="more-menu-icon">
                  <UiIcon name="refresh" />
                </span>
                <span>
                  <strong>恢复模块顺序</strong>
                  <small>恢复地图、记录和费用的默认排列</small>
                </span>
              </button>
            </div>
          )}

          {!isViewMode && (
            <details className="more-menu-danger">
              <summary>
                <UiIcon name="trash" size={17} />
                危险操作
              </summary>
              <div className="mt-2 grid gap-2">
                <button type="button" onClick={resetAllDayRecords} className="danger-tool-button">清空实际记录</button>
                <button type="button" onClick={resetAllDayPhotos} className="danger-tool-button">清空照片索引</button>
                <button type="button" onClick={resetAllGpxTracks} className="danger-tool-button">清空 GPX</button>
                <button type="button" onClick={resetAllDayExpenses} className="danger-tool-button">清空费用</button>
                <button type="button" onClick={resetToDefaultRoute} className="danger-tool-button">恢复默认路线</button>
              </div>
            </details>
          )}

          <p className="more-menu-footnote">
            本地已有 {Object.keys(placeCoords).length} 个点位、{photoCount} 张照片索引、{trackCount} 条 GPX。
          </p>
        </div>
      )}

      {!isViewMode && isSaveModalOpen && (
        <div
          className="save-modal-backdrop no-print"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeSaveModal();
          }}
        >
          <div
            ref={saveModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-modal-title"
            className="save-modal-panel rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={handleSaveModalKeyDown}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="trip-accent-text text-sm font-bold">保存</p>
                <h2 id="save-modal-title" className="text-2xl font-black">请选择保存方式</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">普通修改建议保存到本地；需要更新公开网站时导出 JSON。</p>
              </div>
              <button type="button" data-save-modal-autofocus="true" onClick={closeSaveModal} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">关闭</button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={handleSaveAllToLocal} className="save-choice save-choice-primary text-white">
                <strong>保存到本地</strong><span>仅影响当前浏览器</span>
              </button>
              <button type="button" onClick={exportRouteJson} className="save-choice bg-slate-900 text-white">
                <strong>导出网站更新文件</strong><span>下载完整 JSON</span>
              </button>
              <button type="button" onClick={handleOnlineSavePending} className="save-choice border border-blue-200 bg-blue-50 text-blue-800">
                <strong>保存到网址</strong><span>KV 通过后开放</span>
              </button>
              <button type="button" onClick={handleRestoreOriginalVersion} className="save-choice border border-red-200 bg-red-50 text-red-700">
                <strong>恢复原始版本</strong><span>清除本机修改</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isDayPickerOpen && (
        <div
          className="day-picker-backdrop no-print lg:hidden"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsDayPickerOpen(false);
            }
          }}
        >
          <section
            className="day-picker-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="day-picker-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="day-picker-handle" aria-hidden="true" />
            <div className="day-picker-heading">
              <div>
                <p className="text-xs font-bold text-slate-400">快速跳转</p>
                <h2 id="day-picker-title" className="text-lg font-black">
                  选择行程日期
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsDayPickerOpen(false)}
                className="day-picker-close"
              >
                关闭
              </button>
            </div>

            <input
              type="search"
              value={daySearch}
              onChange={(event) => setDaySearch(event.target.value)}
              placeholder="搜索日期、地点或住宿"
              className="theme-search-input day-picker-search"
            />

            <div className="day-picker-filters">
              {([
                ["all", "全部"],
                ["risk", "风险日"],
                ["unfinished", "待完善"],
                ["photos", "有照片"],
                ["gpx", "有轨迹"],
              ] as [DayFilter, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDayFilter(value)}
                  className={dayFilter === value ? "is-active" : ""}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="day-picker-list">
              {filteredDays.map((day) => (
                <button
                  key={day.day}
                  type="button"
                  onClick={() => handleSelectDay(day.day)}
                  className={day.day === selectedDayNo ? "is-selected" : ""}
                >
                  <span className="day-picker-number">D{day.day}</span>
                  <span className="min-w-0 flex-1 text-left">
                    <strong>
                      {getTripDateLabel(tripSettings.startDate, day.day)}
                    </strong>
                    <small>{day.start} → {day.end}</small>
                  </span>
                </button>
              ))}

              {filteredDays.length === 0 && (
                <p className="day-picker-empty">没有符合条件的行程。</p>
              )}
            </div>
          </section>
        </div>
      )}

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <section
          className={`trip-hero trip-theme-${activeCoverTheme} overflow-hidden rounded-3xl text-white shadow-lg`}
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(7, 15, 27, 0.88) 0%, rgba(7, 15, 27, 0.57) 48%, rgba(7, 15, 27, 0.18) 100%), url("${heroBackgroundImage}")`,
          }}
        >
          <div className="trip-hero-decoration" aria-hidden="true" />
          <div className="relative grid min-h-[390px] gap-8 px-5 py-7 sm:px-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-white/80">旅行路书</p>
                {!isViewMode && (
                  <button type="button" onClick={() => setIsTripEditorOpen(true)} className="rounded-full border border-white/30 bg-black/20 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                    编辑封面
                  </button>
                )}
              </div>
              <h1 className="mt-3 text-3xl font-black tracking-tight drop-shadow sm:text-5xl lg:text-6xl">{tripSettings.title || "我的旅行路书"}</h1>
              {tripSettings.subtitle && <p className="mt-3 text-lg font-bold text-white/90 sm:text-xl">{tripSettings.subtitle}</p>}
              {tripSettings.description && <p className="mt-4 max-w-2xl text-sm leading-7 text-white/80 sm:text-base">{tripSettings.description}</p>}
              {tripSettings.tags.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {tripSettings.tags.map((tag) => <span key={tag} className="rounded-full border border-white/25 bg-black/20 px-3 py-1.5 text-sm font-bold text-white/90 backdrop-blur">{tag}</span>)}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center sm:gap-3">
              <HeroStat label="总天数" value={`${days.length}`} unit="天" />
              <HeroStat label="规划里程" value={totalDistanceKm > 0 ? totalDistanceKm.toLocaleString() : "—"} unit={totalDistanceKm > 0 ? "km" : ""} />
              <HeroStat label="驾驶时长" value={totalDurationHours > 0 ? `${totalDurationHours}` : "—"} unit={totalDurationHours > 0 ? "小时" : ""} />
            </div>
          </div>
        </section>

        {isTripEditorOpen && !isViewMode && (
          <TripIdentityEditor
            settings={tripSettings}
            activeTheme={activeCoverTheme}
            onChange={saveTripSettings}
            onClose={() => setIsTripEditorOpen(false)}
          />
        )}

        <AutoTripOverview routeLine={routeLine} stages={tripStages} onSelectDay={handleSelectDay} />

        <TripPreparationPanel
          settings={tripSettings}
          readOnly={isViewMode}
          onChange={saveTripSettings}
        />

        <section className="no-print mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block flex-1">
              <span className="sr-only">搜索路线</span>
              <input
                type="search"
                value={daySearch}
                onChange={(event) => setDaySearch(event.target.value)}
                placeholder="搜索地点、日期、住宿或景点"
                className="theme-search-input w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-base outline-none focus:bg-white"
              />
            </label>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {([
                ["all", "全部"],
                ["risk", "风险日"],
                ["unfinished", "待完善"],
                ["photos", "有照片"],
                ["gpx", "有轨迹"],
              ] as [DayFilter, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDayFilter(value)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-sm font-bold ${dayFilter === value ? "filter-chip-active" : "bg-slate-100 text-slate-600"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mobile-itinerary-sticky no-print lg:hidden">
          <div className="mobile-day-switcher">
            <button
              type="button"
              onClick={() => handleAdjacentDay(previousDayNo)}
              disabled={!previousDayNo}
              aria-label="上一天"
              className="mobile-day-arrow"
            >
              ‹
            </button>

            <button
              type="button"
              onClick={() => setIsDayPickerOpen(true)}
              className="mobile-day-current"
            >
              <strong>D{selectedDay.day} · {selectedDateLabel}</strong>
              <span>{selectedDay.start} → {selectedDay.end}</span>
            </button>

            <button
              type="button"
              onClick={() => handleAdjacentDay(nextDayNo)}
              disabled={!nextDayNo}
              aria-label="下一天"
              className="mobile-day-arrow"
            >
              ›
            </button>

            <button
              type="button"
              onClick={() => setIsDayPickerOpen(true)}
              className="mobile-all-days"
            >
              全部
            </button>
          </div>

          <nav className="mobile-section-tabs" aria-label="当天模块导航">
            {DAY_SECTION_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSectionJump(item.id)}
                className={activeSectionId === item.id ? "is-active" : ""}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </section>

        <section className="mt-4 grid gap-5 lg:mt-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="desktop-day-sidebar no-print hidden min-w-0 self-start rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:block lg:top-[72px] lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto">
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <div>
                <h2 className="font-black">每日行程</h2>
                <p className="text-xs text-slate-500">显示 {filteredDays.length}/{days.length} 天</p>
              </div>
              {!isViewMode && (
                <div className="flex gap-1">
                  <button type="button" onClick={addDayAfterCurrent} className="mini-action">＋</button>
                  <button type="button" onClick={deleteCurrentDay} className="mini-action text-red-600">－</button>
                </div>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto lg:block lg:space-y-1 lg:overflow-visible">
              {filteredDays.map((day) => {
                const photos = dayPhotos[String(day.day)] ?? [];
                const tracks = gpxTracks[String(day.day)] ?? [];
                const expense = dayExpenses[String(day.day)] ?? makeEmptyDayExpense(day.day);
                const risks = getDayRisks(day, dayPlans[String(day.day)]);
                const isSelected = day.day === selectedDayNo;

                return (
                  <button
                    key={day.day}
                    id={`day-nav-item-${day.day}`}
                    type="button"
                    onClick={() => handleSelectDay(day.day)}
                    className={`min-w-[220px] rounded-xl border px-3 py-3 text-left transition lg:min-w-0 lg:w-full ${isSelected ? "day-card-selected" : "border-transparent hover:bg-slate-50"}`}
                  >
                    <div className="flex items-start gap-3">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-black ${isSelected ? "trip-accent-bg text-white" : "bg-slate-100 text-slate-600"}`}>D{day.day}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{day.start} → {day.end}</span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">{getTripDateLabel(tripSettings.startDate, day.day)}</span>
                        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                          {day.distanceText && <span>{day.distanceText}</span>}
                          {photos.some(hasPhotoContent) && <span>照片 {photos.filter(hasPhotoContent).length}</span>}
                          {tracks.length > 0 && <span>轨迹 {tracks.length}</span>}
                          {hasExpenseContent(expense) && <span>¥{getExpenseTotal(expense).toFixed(0)}</span>}
                          {risks.length > 0 && <span className="font-bold text-amber-700">⚠ {risks[0]}</span>}
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}

              {filteredDays.length === 0 && (
                <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">没有符合条件的行程。</div>
              )}
            </div>
          </aside>

          <section className="min-w-0 space-y-5">
            <nav className="desktop-section-tabs no-print hidden lg:flex" aria-label="当天模块导航">
              {DAY_SECTION_NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionJump(item.id)}
                  className={activeSectionId === item.id ? "is-active" : ""}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <article id="route-detail-section" className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
              <div className="p-5 sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="trip-accent-text text-sm font-bold">D{selectedDay.day} · {selectedDateLabel}</p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{selectedDay.start} → {selectedDay.end}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{selectedDay.title}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!isViewMode && !isEditing && <button type="button" onClick={handleEditCurrentDay} className="primary-action">编辑路线</button>}
                  {selectedDay.isHighIntensity && <span className="status-risk">强度日</span>}
                  {selectedDay.isReturnDay && <span className="status-neutral">非自驾返程</span>}
                </div>
              </div>

              {isEditing ? (
                <div className="mt-6">
                  <EditPanel form={editForm} setForm={setEditForm} onSave={handleSaveEdit} onCancel={handleCancelEdit} />
                </div>
              ) : (
                <>
                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <RouteFact label="预计里程" value={selectedDay.distanceText ?? "待规划"} />
                    <RouteFact label="驾驶时间" value={selectedDay.durationText ?? "待规划"} />
                    <RouteFact label="住宿区域" value={selectedPlan.hotelName || selectedDay.overnight || "待填写"} />
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <DaySummaryItem icon="◎" label="今日主题" value={selectedPlan.summaryTheme || selectedDay.nature || "当日路线"} />
                    <DaySummaryItem icon="◇" label="核心亮点" value={selectedPlan.summaryHighlight || selectedDay.highlights.slice(0, 3).join("、") || "沿途探索"} />
                    <DaySummaryItem
                      icon="!"
                      label={selectedPlan.summaryWarning ? "手动提醒" : "自动检查"}
                      value={
                        selectedPlan.summaryWarning ||
                        primaryRiskNotice?.title ||
                        "未发现明显风险"
                      }
                      tone="warning"
                    />
                    <DaySummaryItem icon="＋" label="补给建议" value={selectedPlan.supplyAdvice || selectedRecord.supplies || "出发前检查油量与饮水"} />
                  </div>

                  <RouteTimeline day={selectedDay} plan={selectedPlan} />

                  {(selectedPlan.summaryWarning || selectedRiskNotices.length > 0) && (
                    <div className="risk-review mt-5">
                      <div className="risk-review-heading">
                        <div>
                          <p className="text-sm font-black text-slate-900">今日提醒与自动检查</p>
                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            手动提醒来自路书编辑者；自动检查只根据当前路线数据和关键词判断，不代表实时路况或天气。
                          </p>
                        </div>
                      </div>

                      {selectedPlan.summaryWarning && (
                        <div className="manual-warning">
                          <span className="risk-source-badge">手动提醒</span>
                          <p>{selectedPlan.summaryWarning}</p>
                        </div>
                      )}

                      {selectedRiskNotices.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {selectedRiskNotices.map((notice) => (
                            <div
                              key={notice.id}
                              className={`risk-notice risk-${notice.level}`}
                            >
                              <span className="risk-level">
                                {notice.level === "high"
                                  ? "高优先级"
                                  : notice.level === "medium"
                                    ? "建议关注"
                                    : "资料完善"}
                              </span>
                              <span className="min-w-0">
                                <strong>{notice.title}</strong>
                                <small>{notice.reason}</small>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {selectedDay.highlights.length > 0 && (
                    <div className="mt-5">
                      <p className="text-sm font-black text-slate-500">沿途重点</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {selectedDay.highlights.map((item) => <span key={item} className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{item}</span>)}
                      </div>
                    </div>
                  )}

                  {selectedDay.note && <p className="theme-note mt-5 rounded-xl p-4 text-sm leading-7">{selectedDay.note}</p>}
                </>
              )}
              </div>
            </article>

            {renderModule("map")}

            <TravelMomentPanel
              day={selectedDay}
              plan={selectedPlan}
              readOnly={isViewMode}
              onChange={saveDayPlan}
            />

            <DayPlanPanel
              day={selectedDay}
              plan={selectedPlan}
              dateLabel={selectedDateLabel}
              readOnly={isViewMode}
              onChange={saveDayPlan}
            />

            {displayModuleOrder.filter((moduleKey) => moduleKey !== "map").map((moduleKey) => renderModule(moduleKey))}
          </section>
        </section>
      </section>

      {!isViewMode && (
        <div className="no-print mobile-command-dock sm:hidden">
          <button type="button" onClick={toggleViewMode} className="mobile-command-secondary">
            <UiIcon name="eye" size={18} />
            <span>预览</span>
          </button>
          <button
            type="button"
            onClick={openSaveModal}
            className={`mobile-command-save ${isDirty ? "is-dirty" : "is-saved"}`}
          >
            <UiIcon name="save" size={18} />
            <span>{mobileSaveStatusLabel}</span>
          </button>
          <button
            type="button"
            data-more-trigger="true"
            aria-label="更多操作"
            aria-expanded={isMorePanelOpen}
            onClick={() => setIsMorePanelOpen((current) => !current)}
            className="mobile-command-more"
          >
            <UiIcon name="more" size={19} />
          </button>
        </div>
      )}
    </main>
  );
}

function TripIdentityEditor({
  settings,
  activeTheme,
  onChange,
  onClose,
}: {
  settings: TripSettings;
  activeTheme: Exclude<CoverTheme, "auto">;
  onChange: (settings: TripSettings) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [tagDraft, setTagDraft] = useState(settings.tags.join("，"));
  const [message, setMessage] = useState("");

  useEffect(() => {
    setDraft(settings);
    setTagDraft(settings.tags.join("，"));
  }, [settings]);

  async function handleCoverFile(file: File | undefined) {
    if (!file) return;
    try {
      setMessage("正在压缩封面……");
      const dataUrl = await compressImageFile(file, 1600, 900, 0.8);
      setDraft((current) => ({ ...current, customCoverDataUrl: dataUrl }));
      setMessage("已载入自定义封面。保存后会保存在当前浏览器和完整备份中。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "封面读取失败。");
    }
  }

  function save() {
    onChange({
      ...draft,
      title: draft.title.trim() || "我的旅行路书",
      subtitle: draft.subtitle.trim(),
      description: draft.description.trim(),
      tags: splitTextToArray(tagDraft).slice(0, 8),
      emergencyContact: draft.emergencyContact.trim(),
      vehicleInfo: draft.vehicleInfo.trim(),
      tripNotes: draft.tripNotes.trim(),
    });
    onClose();
  }

  return (
    <section id="trip-identity-editor" className="no-print scroll-mt-24 mt-5 rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="trip-accent-text text-sm font-bold">路书外观</p>
          <h2 className="text-xl font-black">标题、封面与主题</h2>
          <p className="mt-1 text-sm text-slate-500">自动背景会根据标题、标签和路线地名匹配，也可以手动选择或上传自己的封面。</p>
        </div>
        <button type="button" onClick={onClose} className="secondary-action">关闭</button>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <TextField label="路书标题" value={draft.title} onChange={(title) => setDraft({ ...draft, title })} placeholder="例如：川西雪山自驾 7 天" />
          <TextField label="副标题" value={draft.subtitle} onChange={(subtitle) => setDraft({ ...draft, subtitle })} placeholder="例如：雪山、草原、湖泊与高原公路" />
          <TextAreaField label="路书简介" value={draft.description} onChange={(description) => setDraft({ ...draft, description })} placeholder="用一两句话介绍这趟旅行" />
          <TextField label="标签，用逗号分隔" value={tagDraft} onChange={setTagDraft} placeholder="自驾，亲子，摄影，海岛" />
          <p className="-mt-2 text-xs leading-5 text-slate-500">
            可以使用中文逗号、英文逗号、顿号、分号或回车分隔；保存时才会生成标签。
          </p>
          <label className="field-label">
            出发日期
            <input
              type="date"
              value={draft.startDate}
              onChange={(event) =>
                setDraft({ ...draft, startDate: event.target.value })
              }
              className="field-input"
            />
          </label>
          <TextField
            label="紧急联系人"
            value={draft.emergencyContact}
            onChange={(emergencyContact) =>
              setDraft({ ...draft, emergencyContact })
            }
            placeholder="姓名 / 电话"
          />
          <TextField
            label="车辆 / 保险信息"
            value={draft.vehicleInfo}
            onChange={(vehicleInfo) => setDraft({ ...draft, vehicleInfo })}
            placeholder="车牌、车型、租车公司、保险或救援信息"
          />
          <TextAreaField
            label="全程备注"
            value={draft.tripNotes}
            onChange={(tripNotes) => setDraft({ ...draft, tripNotes })}
            placeholder="证件、边防证、航班、全程提醒……"
          />
        </div>

        <div>
          <p className="text-sm font-bold text-slate-600">场景背景</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {COVER_THEME_OPTIONS.map((option) => {
              const previewTheme = option.value === "auto" ? activeTheme : option.value;
              const selected = draft.coverTheme === option.value;
              return (
                <button key={option.value} type="button" onClick={() => setDraft({ ...draft, coverTheme: option.value })} className={`overflow-hidden rounded-xl border text-left ${selected ? "border-[var(--trip-accent)] ring-2 ring-[color:var(--trip-accent)]/20" : "border-slate-200"}`}>
                  <img src={getThemeImagePath(previewTheme)} alt="" className="h-20 w-full object-cover" />
                  <span className="block px-2 py-2 text-xs font-bold">{option.label}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-sm font-bold text-slate-600">主题色</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ACCENT_COLORS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() =>
                  setDraft({ ...draft, accentColor: item.value })
                }
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-bold"
                style={
                  draft.accentColor === item.value
                    ? {
                        borderColor: item.hex,
                        background: item.soft,
                        color: item.dark,
                        boxShadow: `0 0 0 2px rgba(${item.rgb}, 0.14)`,
                      }
                    : undefined
                }
              >
                <span
                  className="h-4 w-4 rounded-full"
                  style={{ background: item.hex }}
                />
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-bold">自己的封面照片</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">会自动压缩后保存在浏览器里。为了避免备份过大，建议选择横向照片。</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <label className="secondary-action cursor-pointer">选择照片<input type="file" accept="image/*" className="hidden" onChange={(event) => handleCoverFile(event.target.files?.[0])} /></label>
              {draft.customCoverDataUrl && <button type="button" onClick={() => setDraft({ ...draft, customCoverDataUrl: "" })} className="secondary-action text-red-600">移除自定义封面</button>}
            </div>
            {message && <p className="mt-2 text-xs text-slate-600">{message}</p>}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={save} className="primary-action">保存路书外观</button>
        <button type="button" onClick={onClose} className="secondary-action">取消</button>
      </div>
    </section>
  );
}

function AutoTripOverview({
  routeLine,
  stages,
  onSelectDay,
}: {
  routeLine: string[];
  stages: { region: string; startDay: number; endDay: number; start: string; end: string }[];
  onSelectDay: (dayNo: number) => void;
}) {
  return (
    <section className="trip-overview mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="trip-accent-text text-sm font-bold">自动生成</p>
          <h2 className="text-xl font-black">全程路线概览</h2>
          <p className="mt-1 text-sm text-slate-500">从每天的起终点和途经区域自动归纳，无需额外维护。</p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2">
        {routeLine.map((point, index) => (
          <div key={`${point}-${index}`} className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-slate-900 px-3 py-2 text-sm font-bold text-white">{point}</span>
            {index < routeLine.length - 1 && <span className="trip-accent-text font-black">→</span>}
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage) => (
          <button key={`${stage.startDay}-${stage.region}`} type="button" onClick={() => onSelectDay(stage.startDay)} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--trip-accent)] hover:bg-white">
            <p className="text-xs font-bold text-slate-500">D{stage.startDay}{stage.endDay !== stage.startDay ? ` – D${stage.endDay}` : ""}</p>
            <p className="mt-1 font-black">{stage.region}</p>
            <p className="mt-1 truncate text-sm text-slate-600">{stage.start} → {stage.end}</p>
          </button>
        ))}
      </div>
    </section>
  );
}

function TripPreparationPanel({
  settings,
  readOnly,
  onChange,
}: {
  settings: TripSettings;
  readOnly: boolean;
  onChange: (settings: TripSettings) => void;
}) {
  const doneCount = settings.departureChecklist.filter((item) => item.done).length;
  const updateChecklist = (items: ChecklistItem[]) => onChange({ ...settings, departureChecklist: items });

  return (
    <details className="trip-prep mt-5 rounded-2xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="trip-accent-text text-sm font-bold">出发前</p>
          <h2 className="text-xl font-black">全程准备清单</h2>
          <p className="mt-1 text-sm text-slate-500">证件、装备、车辆和离线资料等，只需在出发前集中检查一次。</p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-3 py-2 text-sm font-black">{doneCount}/{settings.departureChecklist.length}</span>
      </summary>
      <div className="border-t border-slate-100 p-5 sm:p-6">
        <div className="grid gap-2 sm:grid-cols-2">
          {settings.departureChecklist.map((item) => (
            <div key={item.id} className="flex items-center gap-2 rounded-xl bg-slate-50 p-3">
              <input type="checkbox" checked={item.done} onChange={(event) => updateChecklist(settings.departureChecklist.map((current) => current.id === item.id ? { ...current, done: event.target.checked } : current))} className="h-5 w-5 shrink-0" />
              {readOnly ? (
                <span className={`text-sm ${item.done ? "text-slate-400 line-through" : ""}`}>{item.text}</span>
              ) : (
                <input value={item.text} onChange={(event) => updateChecklist(settings.departureChecklist.map((current) => current.id === item.id ? { ...current, text: event.target.value } : current))} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
              )}
              {!readOnly && <button type="button" onClick={() => updateChecklist(settings.departureChecklist.filter((current) => current.id !== item.id))} className="mini-action text-red-600">×</button>}
            </div>
          ))}
        </div>
        {!readOnly && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => updateChecklist([...settings.departureChecklist, makeChecklistItem("新准备事项")])} className="secondary-action">＋ 添加事项</button>
            <button type="button" onClick={() => updateChecklist(makeChecklistItems(DEFAULT_DEPARTURE_CHECKLIST))} className="secondary-action">恢复推荐模板</button>
          </div>
        )}
      </div>
    </details>
  );
}

function DaySummaryItem({ icon, label, value, tone = "default" }: { icon: string; label: string; value: string; tone?: "default" | "warning" }) {
  return (
    <div className={`rounded-xl border p-4 ${tone === "warning" ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
      <p className="flex items-center gap-2 text-xs font-bold text-slate-500"><span className="trip-accent-text">{icon}</span>{label}</p>
      <p className="mt-2 text-sm font-bold leading-6 text-slate-800">{value}</p>
    </div>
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
  const [isOpen, setIsOpen] = useState(moduleKey === "map");
  const isDragging = draggingModule === moduleKey;

  return (
    <section
      id={meta.sectionId}
      draggable={!isViewMode && moduleKey !== "map"}
      onDragStart={(event) => onDragStart(event, moduleKey)}
      onDragOver={onDragOver}
      onDrop={(event) => onDrop(event, moduleKey)}
      onDragEnd={onDragEnd}
      className={`scroll-mt-24 overflow-hidden rounded-2xl border bg-white shadow-sm transition ${isDragging ? "border-dashed border-indigo-300 opacity-70" : "border-slate-200"}`}
    >
      <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
        <button type="button" onClick={() => setIsOpen((current) => !current)} className="min-w-0 flex-1 text-left">
          <span className="block text-xs font-bold uppercase tracking-wide text-orange-700">{meta.title}</span>
          <span className="mt-0.5 block truncate text-lg font-black">{meta.subtitle}</span>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {!isViewMode && moduleKey !== "map" && (
            <span className="hidden cursor-grab rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-500 sm:inline">拖动</span>
          )}
          <button type="button" onClick={() => setIsOpen((current) => !current)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-lg font-black text-slate-600" aria-label={isOpen ? "收起" : "展开"}>{isOpen ? "−" : "+"}</button>
        </div>
      </div>

      {isOpen && <div className="border-t border-slate-100 p-4 sm:p-6">{children}</div>}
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
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [draftPhotos, setDraftPhotos] = useState<DayPhoto[]>(
    photos.length > 0 ? photos : [makeEmptyDayPhoto(day)]
  );

  useEffect(() => {
    setDraftPhotos(photos.length > 0 ? photos : [makeEmptyDayPhoto(day)]);
  }, [photos, day]);

  function makePhotoFromFile(file: File): DayPhoto {
    const cleanName = file.name || "未命名照片";
    const title = cleanName.replace(/\.[^.]+$/, "");

    return {
      ...makeEmptyDayPhoto(day),
      fileName: cleanName,
      folder: "",
      title,
      location: "",
      takenAt: file.lastModified
        ? new Date(file.lastModified).toLocaleString()
        : "",
      note: "由手机/电脑选择照片后自动生成的照片索引。真实照片文件不会上传到网页里。",
      isFavorite: false,
    };
  }


  function openPhotoPicker() {
    if (readOnly) return;
    photoInputRef.current?.click();
  }

  function importPhotoFiles(files: FileList | null) {
    if (readOnly || !files || files.length === 0) return;

    const importedPhotos = Array.from(files).map(makePhotoFromFile);

    setDraftPhotos((current) => {
      const hasOnlyEmptyOne =
        current.length === 1 && !hasPhotoContent(current[0]);

      return hasOnlyEmptyOne ? importedPhotos : [...current, ...importedPhotos];
    });

    window.alert(
      `已添加 ${importedPhotos.length} 张照片索引。请补充地点、备注后点击“保存照片索引”。`
    );

    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  }

  function updatePhoto<K extends keyof DayPhoto>(
    id: string,
    key: K,
    value: DayPhoto[K]
  ) {
    setDraftPhotos((current) =>
      current.map((photo) =>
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
    const ok = window.confirm("确定删除这条照片索引吗？不会删除你手机或电脑里的真实照片文件。");
    if (!ok) return;

    setDraftPhotos((current) => {
      const next = current.filter((photo) => photo.id !== id);
      return next.length > 0 ? next : [makeEmptyDayPhoto(day)];
    });
  }

  function savePhotos() {
    onSave(day, draftPhotos);
    window.alert("照片索引已保存。");
  }

  const visiblePhotos = readOnly && photos.length === 0 ? [] : draftPhotos;

  return (
    <div className="rounded-3xl border border-pink-200 bg-pink-50 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-xl font-bold">D{day} 照片索引</h4>
          <p className="mt-1 text-sm text-slate-600">
            从手机/电脑选择照片文件后，会自动生成照片文件名索引。
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            注意：当前版本不会把真实照片上传到网站，只保存文件名、标题、地点和备注。
          </p>
        </div>

        {!readOnly && (
          <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
            <button
              type="button"
              onClick={openPhotoPicker}
              className="min-h-12 rounded-full bg-pink-600 px-5 py-3 text-sm font-semibold text-white shadow active:scale-95"
            >
              选择照片文件
            </button>

            <button
              type="button"
              onClick={savePhotos}
              className="min-h-12 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow active:scale-95"
            >
              保存照片索引
            </button>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(event) => importPhotoFiles(event.target.files)}
            />
          </div>
        )}
      </div>

      {!readOnly && (
        <div className="mb-4 rounded-2xl bg-white p-4 text-sm leading-6 text-slate-600">
          手机端点击“选择照片文件”，系统会弹出相册/文件选择器。选完后记得点击“保存照片索引”。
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
                    type="button"
                    onClick={() => deletePhoto(photo.id)}
                    className="min-h-11 rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 active:scale-95"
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
  const effectiveReadOnly = readOnly && !isMobileScreen();

  function focusInput(input: HTMLInputElement) {
    if (effectiveReadOnly || input.disabled) return;

    input.focus();

    const length = input.value.length;

    try {
      input.setSelectionRange(length, length);
    } catch {}
  }

  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-600">
        {label}
      </span>
      <input
        type="text"
        inputMode="text"
        value={value}
        placeholder={placeholder}
        readOnly={effectiveReadOnly}
        onTouchStart={(event) => {
          focusInput(event.currentTarget);
        }}
        onTouchEnd={(event) => {
          focusInput(event.currentTarget);
        }}
        onClick={(event) => {
          focusInput(event.currentTarget);
        }}
        onFocus={(event) => {
          focusInput(event.currentTarget);
        }}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 ${
          effectiveReadOnly ? "cursor-default bg-slate-50 text-slate-600" : ""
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
  const effectiveReadOnly = readOnly && !isMobileScreen();

  function focusTextArea(textarea: HTMLTextAreaElement) {
    if (effectiveReadOnly || textarea.disabled) return;

    textarea.focus();

    const length = textarea.value.length;

    try {
      textarea.setSelectionRange(length, length);
    } catch {}
  }

  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-600">
        {label}
      </span>
      <textarea
        value={value}
        placeholder={placeholder}
        readOnly={effectiveReadOnly}
        onTouchStart={(event) => {
          focusTextArea(event.currentTarget);
        }}
        onTouchEnd={(event) => {
          focusTextArea(event.currentTarget);
        }}
        onClick={(event) => {
          focusTextArea(event.currentTarget);
        }}
        onFocus={(event) => {
          focusTextArea(event.currentTarget);
        }}
        onChange={(event) => onChange(event.target.value)}
        className={`h-32 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 ${
          effectiveReadOnly ? "cursor-default bg-slate-50 text-slate-600" : ""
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

function HeroStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="min-w-[86px] rounded-2xl bg-white/10 px-3 py-4">
      <p className="text-xs text-slate-300">{label}</p>
      <p className="mt-1 text-xl font-black sm:text-2xl">{value}<span className="ml-1 text-xs font-semibold text-slate-300">{unit}</span></p>
    </div>
  );
}

function RouteFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className="mt-1 font-black text-slate-900">{value}</p>
    </div>
  );
}

function RouteTimeline({ day, plan }: { day: EditableRouteDay; plan: DayPlan }) {
  const routePoints = [day.start, ...(day.waypoints ?? []), day.end].filter(Boolean);
  const customItems = plan.schedule.filter(
    (item) => item.time.trim() || item.place.trim() || item.note.trim()
  );

  const items = customItems.length > 0
    ? customItems
    : routePoints.map((place, index) => ({
        id: `${day.day}-${index}-${place}`,
        time: index === 0 ? plan.departureTime : index === routePoints.length - 1 ? plan.arrivalTime : "",
        place,
        note: "",
      }));

  return (
    <div className="mt-6">
      <p className="text-sm font-black text-slate-500">当日路线</p>
      <div className="mt-3 space-y-0">
        {items.map((item, index) => (
          <div key={item.id} className="relative grid grid-cols-[72px_20px_minmax(0,1fr)] gap-2 pb-4 last:pb-0">
            <span className="pt-0.5 text-sm font-bold text-slate-500">{item.time || "—"}</span>
            <span className="relative flex justify-center">
              <span className="mt-1 h-3 w-3 rounded-full bg-orange-500 ring-4 ring-orange-100" />
              {index < items.length - 1 && <span className="absolute bottom-[-4px] top-4 w-px bg-slate-200" />}
            </span>
            <span className="min-w-0">
              <span className="block font-black">{item.place || "待填写地点"}</span>
              {item.note && <span className="mt-1 block text-sm leading-6 text-slate-500">{item.note}</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TravelMomentPanel({
  day,
  plan,
  readOnly,
  onChange,
}: {
  day: EditableRouteDay;
  plan: DayPlan;
  readOnly: boolean;
  onChange: (plan: DayPlan) => void;
}) {
  const [message, setMessage] = useState("");

  async function handleImage(file: File | undefined) {
    if (!file) return;

    try {
      setMessage("正在压缩照片……");
      const dataUrl = await compressImageFile(file, 1440, 960, 0.76);
      onChange({
        ...plan,
        day: day.day,
        coverImageDataUrl: dataUrl,
      });
      setMessage("旅途瞬间已加入。建议再写一句当时的场景或心情。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "照片读取失败。");
    }
  }

  const objectPosition =
    plan.coverFocus === "left"
      ? "left center"
      : plan.coverFocus === "right"
        ? "right center"
        : "center center";

  if (readOnly && !plan.coverImageDataUrl) {
    return null;
  }

  return (
    <section id="travel-moment-section" className="travel-moment overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
        <div>
          <p className="trip-accent-text text-xs font-bold">旅途瞬间</p>
          <h3 className="mt-0.5 text-xl font-black">用一张照片留住这一天</h3>
        </div>
        {!readOnly && plan.coverImageDataUrl && (
          <button
            type="button"
            onClick={() =>
              onChange({
                ...plan,
                day: day.day,
                coverImageDataUrl: "",
                coverCaption: "",
              })
            }
            className="secondary-action text-red-600"
          >
            移除照片
          </button>
        )}
      </div>

      {plan.coverImageDataUrl ? (
        <figure>
          <img
            src={plan.coverImageDataUrl}
            alt={plan.coverCaption || `${day.start} 到 ${day.end} 的旅途瞬间`}
            className="travel-moment-image"
            style={{ objectPosition }}
          />
          {(plan.coverCaption || !readOnly) && (
            <figcaption className="border-t border-slate-100 bg-white/95 px-4 py-4 sm:px-6">
              {readOnly ? (
                <p className="text-sm leading-7 text-slate-700">
                  {plan.coverCaption}
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
                  <label className="field-label">
                    图片说明
                    <input
                      value={plan.coverCaption}
                      onChange={(event) =>
                        onChange({
                          ...plan,
                          day: day.day,
                          coverCaption: event.target.value,
                        })
                      }
                      placeholder="例如：傍晚抵达塔公时看到的雪山"
                      className="field-input"
                    />
                  </label>
                  <label className="field-label">
                    图片重点
                    <select
                      value={plan.coverFocus}
                      onChange={(event) =>
                        onChange({
                          ...plan,
                          day: day.day,
                          coverFocus: event.target.value as CoverFocus,
                        })
                      }
                      className="field-input"
                    >
                      <option value="left">靠左</option>
                      <option value="center">居中</option>
                      <option value="right">靠右</option>
                    </select>
                  </label>
                </div>
              )}
            </figcaption>
          )}
        </figure>
      ) : (
        <div className="p-4 sm:p-6">
          <div className="travel-moment-empty">
            <div>
              <p className="font-black text-slate-800">这不是每天必须填写的封面</p>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                只有遇到真正值得记住的一刻，再放一张横向照片。它会出现在地图和行程计划之间，作为旅行故事的视觉停顿。
              </p>
            </div>
            <label className="primary-action cursor-pointer">
              选择旅途照片
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => handleImage(event.target.files?.[0])}
              />
            </label>
          </div>
        </div>
      )}

      {!readOnly && plan.coverImageDataUrl && (
        <div className="border-t border-slate-100 px-4 py-3 sm:px-6">
          <label className="secondary-action cursor-pointer">
            更换照片
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => handleImage(event.target.files?.[0])}
            />
          </label>
          {message && <p className="mt-2 text-xs text-slate-500">{message}</p>}
        </div>
      )}

      {!readOnly && !plan.coverImageDataUrl && message && (
        <p className="px-4 pb-4 text-xs text-slate-500 sm:px-6">{message}</p>
      )}
    </section>
  );
}

function DayPlanPanel({
  day,
  plan,
  dateLabel,
  readOnly,
  onChange,
}: {
  day: EditableRouteDay;
  plan: DayPlan;
  dateLabel: string;
  readOnly: boolean;
  onChange: (plan: DayPlan) => void;
}) {
  const update = (patch: Partial<DayPlan>) => onChange({ ...plan, ...patch, day: day.day });

  function updateSchedule(id: string, patch: Partial<ScheduleItem>) {
    update({ schedule: plan.schedule.map((item) => item.id === id ? { ...item, ...patch } : item) });
  }

  function updateChecklist(kind: "checklist" | "checkoutChecklist", id: string, patch: Partial<ChecklistItem>) {
    update({ [kind]: plan[kind].map((item) => item.id === id ? { ...item, ...patch } : item) });
  }

  const hasPublicContent = Boolean(
    plan.departureTime || plan.arrivalTime || plan.latestDepartureTime || plan.hotelName || plan.schedule.length || plan.checklist.length || plan.note || plan.summaryTheme || plan.summaryHighlight || plan.summaryWarning || plan.supplyAdvice
  );

  return (
    <section id="day-plan-section" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-4 sm:p-5">
        <p className="trip-accent-text text-xs font-bold">当天执行计划</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <h3 className="text-xl font-black">节奏、住宿、待办与退房检查</h3>
          <span className="text-xs text-slate-500">{dateLabel}</span>
        </div>
      </div>

      {readOnly ? (
        <div className="p-4 sm:p-6">
          {!hasPublicContent ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">这一天还没有补充执行计划。</p>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <div className="grid grid-cols-3 gap-3">
                  <RouteFact label="推荐出发" value={plan.departureTime || "待定"} />
                  <RouteFact label="最晚出发" value={plan.latestDepartureTime || "待定"} />
                  <RouteFact label="建议抵达" value={plan.arrivalTime || "待定"} />
                </div>
                <div className="mt-3 rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-bold text-slate-500">住宿</p>
                  <p className="mt-1 font-black">{plan.hotelName || day.overnight || "待定"}</p>
                  {plan.isBooked && <p className="mt-1 text-sm font-bold text-emerald-700">已预订</p>}
                </div>
                {plan.note && <p className="mt-3 rounded-xl bg-orange-50 p-4 text-sm leading-6 text-orange-950">{plan.note}</p>}
              </div>
              <div className="space-y-4">
                <ChecklistReadOnly title="当天待办" items={plan.checklist} />
                <ChecklistReadOnly title="退房 / 出发检查" items={plan.checkoutChecklist} />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-7 p-4 sm:p-6">
          <div>
            <p className="mb-3 font-black">今日摘要</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field-label">今日主题<input value={plan.summaryTheme} onChange={(e) => update({ summaryTheme: e.target.value })} placeholder={day.nature || "例如：雪山草原慢游"} className="field-input" /></label>
              <label className="field-label">核心亮点<input value={plan.summaryHighlight} onChange={(e) => update({ summaryHighlight: e.target.value })} placeholder={day.highlights.slice(0, 3).join("、") || "今天最值得期待的内容"} className="field-input" /></label>
              <label className="field-label">手动重点提醒<input value={plan.summaryWarning} onChange={(e) => update({ summaryWarning: e.target.value })} placeholder="天气、海拔、夜路或预约提醒" className="field-input" /></label>
              <label className="field-label">补给建议<input value={plan.supplyAdvice} onChange={(e) => update({ supplyAdvice: e.target.value })} placeholder="加油、充电、饮水和餐食" className="field-input" /></label>
            </div>
          </div>

          <div>
            <p className="mb-3 font-black">推荐节奏</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="field-label">推荐出发<input type="time" value={plan.departureTime} onChange={(e) => update({ departureTime: e.target.value })} className="field-input" /></label>
              <label className="field-label">最晚出发<input type="time" value={plan.latestDepartureTime} onChange={(e) => update({ latestDepartureTime: e.target.value })} className="field-input" /></label>
              <label className="field-label">建议抵达<input type="time" value={plan.arrivalTime} onChange={(e) => update({ arrivalTime: e.target.value })} className="field-input" /></label>
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-black">时间线</p>
              <button type="button" onClick={() => update({ schedule: [...plan.schedule, makeScheduleItem()] })} className="secondary-action">＋ 添加一站</button>
            </div>
            <div className="space-y-3">
              {plan.schedule.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">未添加具体时间点时，会自动使用起点、途经点和终点。</p>}
              {plan.schedule.map((item) => (
                <div key={item.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[110px_1fr_1.4fr_auto]">
                  <input type="time" value={item.time} onChange={(e) => updateSchedule(item.id, { time: e.target.value })} className="field-input" />
                  <input value={item.place} onChange={(e) => updateSchedule(item.id, { place: e.target.value })} placeholder="地点" className="field-input" />
                  <input value={item.note} onChange={(e) => updateSchedule(item.id, { note: e.target.value })} placeholder="停留、吃饭、补给等" className="field-input" />
                  <button type="button" onClick={() => update({ schedule: plan.schedule.filter((current) => current.id !== item.id) })} className="mini-action text-red-600">×</button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-3 font-black">住宿与预订</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field-label">酒店 / 营地<input value={plan.hotelName} onChange={(e) => update({ hotelName: e.target.value })} placeholder={day.overnight || "住宿名称"} className="field-input" /></label>
              <label className="field-label">地址<input value={plan.hotelAddress} onChange={(e) => update({ hotelAddress: e.target.value })} placeholder="详细地址" className="field-input" /></label>
              <label className="field-label">联系电话<input type="tel" value={plan.hotelPhone} onChange={(e) => update({ hotelPhone: e.target.value })} placeholder="酒店电话" className="field-input" /></label>
              <label className="field-label">预订平台<input value={plan.bookingPlatform} onChange={(e) => update({ bookingPlatform: e.target.value })} placeholder="携程 / 飞猪 / 电话等" className="field-input" /></label>
              <label className="field-label">订单号<input value={plan.bookingNumber} onChange={(e) => update({ bookingNumber: e.target.value })} placeholder="仅完整备份保留" className="field-input" /></label>
              <label className="flex items-center gap-3 rounded-xl border border-slate-300 px-3 py-3 text-sm font-bold"><input type="checkbox" checked={plan.isBooked} onChange={(e) => update({ isBooked: e.target.checked })} className="h-5 w-5" />已经预订</label>
            </div>
          </div>

          <EditableChecklist title="当天待办" emptyText="例如：加满油、买氧气、下载离线地图、联系酒店。" items={plan.checklist} onChange={(items) => update({ checklist: items })} />
          <EditableChecklist title="每日退房 / 出发检查" emptyText="检查充电器、证件、房卡、衣柜、车辆和今日导航。" items={plan.checkoutChecklist} onChange={(items) => update({ checkoutChecklist: items })} onRestore={() => update({ checkoutChecklist: makeChecklistItems(DEFAULT_CHECKOUT_CHECKLIST) })} />

          <label className="field-label">当天补充提醒<textarea value={plan.note} onChange={(e) => update({ note: e.target.value })} rows={3} placeholder="天气、加油、预约、证件或备选方案" className="field-input" /></label>
        </div>
      )}
    </section>
  );
}

function ChecklistReadOnly({ title, items }: { title: string; items: ChecklistItem[] }) {
  return (
    <div>
      <p className="text-sm font-black text-slate-500">{title}</p>
      <div className="mt-2 space-y-2">
        {items.length === 0 && <p className="text-sm text-slate-400">暂无内容</p>}
        {items.map((item) => (
          <div key={item.id} className="flex gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span>{item.done ? "✓" : "○"}</span>
            <span className={item.done ? "text-slate-400 line-through" : ""}>{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function EditableChecklist({ title, emptyText, items, onChange, onRestore }: { title: string; emptyText: string; items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void; onRestore?: () => void }) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="font-black">{title}</p>
        <div className="flex gap-2">
          {onRestore && <button type="button" onClick={onRestore} className="secondary-action">恢复模板</button>}
          <button type="button" onClick={() => onChange([...items, makeChecklistItem()])} className="secondary-action">＋ 添加</button>
        </div>
      </div>
      <div className="space-y-2">
        {items.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">{emptyText}</p>}
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2">
            <input type="checkbox" checked={item.done} onChange={(event) => onChange(items.map((current) => current.id === item.id ? { ...current, done: event.target.checked } : current))} className="h-5 w-5 shrink-0" />
            <input value={item.text} onChange={(event) => onChange(items.map((current) => current.id === item.id ? { ...current, text: event.target.value } : current))} placeholder="检查事项" className="min-w-0 flex-1 rounded-lg border-0 px-2 py-2 outline-none" />
            <button type="button" onClick={() => onChange(items.filter((current) => current.id !== item.id))} className="mini-action text-red-600">×</button>
          </div>
        ))}
      </div>
    </div>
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
