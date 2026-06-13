"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type AnyObject = Record<string, unknown>;

export type PlaceCoord = {
  name: string;
  lng: number;
  lat: number;
  anchorType?: string;
  address?: string;
  note?: string;
};

type ActualTrackPoint = {
  lng: number;
  lat: number;
  ele?: number;
  time?: string;
};

type ActualTrack = {
  id?: string;
  day?: number;
  name?: string;
  fileName?: string;
  pointCount?: number;
  originalPointCount?: number;
  distanceKm?: number;
  startTime?: string;
  endTime?: string;
  importedAt?: string;
  points?: ActualTrackPoint[];
};

type BaiduMapProps = {
  start?: string;
  end?: string;
  from?: string;
  to?: string;
  origin?: string;
  destination?: string;
  waypoints?: string | string[];
  day?: AnyObject;
  currentDay?: AnyObject;
  route?: AnyObject | string | string[];
  isDriveDay?: boolean;
  isDrivingDay?: boolean;
  driveDay?: boolean;
  height?: number | string;
  className?: string;
  placeCoords?: Record<string, PlaceCoord>;
  actualTracks?: ActualTrack[];

  /**
   * 查看模式下隐藏地图操作按钮。
   */
  readOnly?: boolean;

  onRouteCalculated?: (info: {
    distanceText: string;
    durationText: string;
    distanceMeters?: number;
    durationSeconds?: number;
  }) => void;
};

declare global {
  interface Window {
    BMap?: any;
    BMAP_STATUS_SUCCESS?: number;
    BMAP_DRIVING_POLICY_DEFAULT?: number;
    __westRoadTripBaiduPromise?: Promise<any>;
    __westRoadTripBaiduCallback?: () => void;
  }
}

const COMPONENT_VERSION =
  "BaiduMap 稳定版 v8：计划路线 + GPX 实际轨迹 + 查看模式安全隐藏按钮";

const SCRIPT_ID = "west-road-trip-baidu-jsapi-v8";
const CALLBACK_NAME = "__westRoadTripBaiduCallback";

export const BAIDU_ROUTE_CACHE_KEY = "west-road-trip-baidu-route-cache-v2";
const ROUTE_CACHE_KEY = BAIDU_ROUTE_CACHE_KEY;

const DEFAULT_CENTER = {
  lng: 104.0668,
  lat: 30.5728,
};

const KNOWN_POINTS: Record<
  string,
  { lng: number; lat: number; searchName: string }
> = {
  西安: { lng: 108.9398, lat: 34.3416, searchName: "西安市" },
  兰州: { lng: 103.8343, lat: 36.0611, searchName: "兰州市" },
  张掖: { lng: 100.4498, lat: 38.9259, searchName: "张掖市" },
  酒泉: { lng: 98.4943, lat: 39.7334, searchName: "酒泉市" },
  嘉峪关: { lng: 98.2901, lat: 39.7731, searchName: "嘉峪关市" },
  敦煌: { lng: 94.6618, lat: 40.1421, searchName: "敦煌市" },

  哈密: { lng: 93.5151, lat: 42.8193, searchName: "哈密市" },
  吐鲁番: { lng: 89.1895, lat: 42.9513, searchName: "吐鲁番市" },
  乌鲁木齐: { lng: 87.6168, lat: 43.8256, searchName: "乌鲁木齐市" },
  库尔勒: { lng: 86.1746, lat: 41.7259, searchName: "库尔勒市" },
  阿克苏: { lng: 80.2651, lat: 41.1707, searchName: "阿克苏市" },
  喀什: { lng: 75.9898, lat: 39.4704, searchName: "喀什市" },
  叶城: { lng: 77.4204, lat: 37.8832, searchName: "叶城县" },
  莎车: { lng: 77.2458, lat: 38.4145, searchName: "莎车县" },
  塔县: {
    lng: 75.2281,
    lat: 37.7754,
    searchName: "塔什库尔干塔吉克自治县",
  },
  塔什库尔干: {
    lng: 75.2281,
    lat: 37.7754,
    searchName: "塔什库尔干塔吉克自治县",
  },

  三十里营房: { lng: 78.805, lat: 35.678, searchName: "三十里营房" },
  康西瓦: { lng: 79.027, lat: 35.265, searchName: "康西瓦" },
  大红柳滩: { lng: 79.603, lat: 35.131, searchName: "大红柳滩" },

  狮泉河: { lng: 80.1055, lat: 32.5031, searchName: "狮泉河镇" },
  阿里: { lng: 80.1055, lat: 32.5031, searchName: "狮泉河镇" },
  札达: { lng: 79.8026, lat: 31.4799, searchName: "札达县" },
  古格王朝: { lng: 79.689, lat: 31.583, searchName: "古格王朝遗址" },
  塔尔钦: { lng: 81.311, lat: 30.961, searchName: "塔尔钦" },
  冈仁波齐: { lng: 81.312, lat: 31.067, searchName: "冈仁波齐" },
  玛旁雍措: { lng: 81.461, lat: 30.671, searchName: "玛旁雍措" },
  拉昂措: { lng: 81.249, lat: 30.688, searchName: "拉昂措" },
  仲巴: { lng: 84.0315, lat: 29.7683, searchName: "仲巴县" },
  萨嘎: { lng: 85.2329, lat: 29.3282, searchName: "萨嘎县" },
  定日: { lng: 87.1238, lat: 28.6587, searchName: "定日县" },
  珠峰: { lng: 86.925, lat: 27.988, searchName: "珠峰大本营" },
  日喀则: { lng: 88.8804, lat: 29.2675, searchName: "日喀则市" },
  羊湖: { lng: 90.683, lat: 28.934, searchName: "羊卓雍措" },
  拉萨: { lng: 91.1322, lat: 29.6604, searchName: "拉萨市" },

  嘉黎: { lng: 93.2325, lat: 30.6407, searchName: "嘉黎县" },
  边坝: { lng: 94.7069, lat: 30.9337, searchName: "边坝县" },
  萨普: { lng: 94.817, lat: 31.444, searchName: "萨普神山" },
  萨普神山: { lng: 94.817, lat: 31.444, searchName: "萨普神山" },
  洛隆: { lng: 95.8235, lat: 30.7419, searchName: "洛隆县" },
  八宿: { lng: 96.9179, lat: 30.0532, searchName: "八宿县" },
  然乌: { lng: 96.754, lat: 29.461, searchName: "然乌镇" },
  波密: { lng: 95.7683, lat: 29.8588, searchName: "波密县" },
  林芝: { lng: 94.3615, lat: 29.6489, searchName: "林芝市" },
  芒康: { lng: 98.5938, lat: 29.6816, searchName: "芒康县" },

  巴塘: { lng: 99.1107, lat: 30.0046, searchName: "巴塘县" },
  理塘: { lng: 100.2698, lat: 29.996, searchName: "理塘县" },
  稻城: { lng: 100.2967, lat: 29.037, searchName: "稻城县" },
  亚丁: { lng: 100.3491, lat: 28.4662, searchName: "稻城亚丁景区" },
  稻城亚丁: { lng: 100.3491, lat: 28.4662, searchName: "稻城亚丁景区" },
  新都桥: { lng: 101.4957, lat: 30.0337, searchName: "新都桥镇" },
  康定: { lng: 101.9638, lat: 30.0507, searchName: "康定市" },
  泸定: { lng: 102.2348, lat: 29.9141, searchName: "泸定县" },
  雅安: { lng: 103.0133, lat: 29.9805, searchName: "雅安市" },
  成都: { lng: 104.0668, lat: 30.5728, searchName: "成都市" },
};

type PlainPoint = {
  lng: number;
  lat: number;
};

type CachedSegment = {
  from: string;
  to: string;
  distanceMeters: number;
  durationSeconds: number;
  paths: PlainPoint[][];
  startPoint: PlainPoint;
  endPoint: PlainPoint;
};

type CachedRoute = {
  version: 2;
  routeName: string;
  points: string[];
  createdAt: string;
  distanceMeters: number;
  durationSeconds: number;
  segments: CachedSegment[];
};

type LiveSegment = {
  from: string;
  to: string;
  distanceMeters: number;
  durationSeconds: number;
  paths: any[][];
  startPoint: any;
  endPoint: any;
};

function sleep(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function isPlainObject(value: unknown): value is AnyObject {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isBMapReady() {
  if (typeof window === "undefined") return false;

  return Boolean(
    window.BMap &&
      typeof window.BMap.Map === "function" &&
      typeof window.BMap.Point === "function" &&
      typeof window.BMap.Marker === "function" &&
      typeof window.BMap.Polyline === "function" &&
      typeof window.BMap.DrivingRoute === "function"
  );
}

function waitForBMapReady(timeoutMs = 15000) {
  return new Promise<any>((resolve, reject) => {
    const startedAt = Date.now();

    const check = () => {
      if (isBMapReady()) {
        resolve(window.BMap);
        return;
      }

      if (Date.now() - startedAt > timeoutMs) {
        reject(
          new Error(
            "百度地图脚本已加载，但 BMap.Map / BMap.DrivingRoute 还没准备好。"
          )
        );
        return;
      }

      window.setTimeout(check, 80);
    };

    check();
  });
}

function loadBaiduMap(ak: string) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("当前不是浏览器环境。"));
  }

  if (!ak) {
    return Promise.reject(
      new Error(
        "没有读取到 NEXT_PUBLIC_BAIDU_MAP_AK，请检查项目根目录 .env.local。"
      )
    );
  }

  if (isBMapReady()) {
    return Promise.resolve(window.BMap);
  }

  if (window.__westRoadTripBaiduPromise) {
    return window.__westRoadTripBaiduPromise;
  }

  window.__westRoadTripBaiduPromise = new Promise((resolve, reject) => {
    const oldScript = document.getElementById(SCRIPT_ID);
    if (oldScript) oldScript.remove();

    const timer = window.setTimeout(() => {
      window.__westRoadTripBaiduPromise = undefined;
      reject(
        new Error(
          "百度地图脚本加载超时。请检查 AK、Edge 跟踪防护、广告拦截插件、网络连接。"
        )
      );
    }, 20000);

    window.__westRoadTripBaiduCallback = () => {
      waitForBMapReady()
        .then((BMap) => {
          window.clearTimeout(timer);
          resolve(BMap);
        })
        .catch((error) => {
          window.clearTimeout(timer);
          window.__westRoadTripBaiduPromise = undefined;
          reject(error);
        });
    };

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://api.map.baidu.com/api?v=2.0&ak=${encodeURIComponent(
      ak
    )}&callback=${CALLBACK_NAME}`;

    script.onerror = () => {
      window.clearTimeout(timer);
      window.__westRoadTripBaiduPromise = undefined;
      reject(
        new Error(
          "百度地图脚本加载失败。常见原因：AK 错误、浏览器拦截、百度地图服务未开启。"
        )
      );
    };

    document.body.appendChild(script);
  });

  return window.__westRoadTripBaiduPromise;
}

function cleanText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

function getField(source: AnyObject, keys: string[]) {
  for (const key of keys) {
    const value = cleanText(source[key]);
    if (value) return value;
  }

  return "";
}

function normalizePlaceName(name: string) {
  return name
    .replace(/^D\d+\s*/i, "")
    .replace(/^第?\d+天\s*/i, "")
    .replace(/[（）()【】\[\]]/g, "")
    .replace(/\s+/g, "")
    .trim();
}

function parseWaypoints(input: unknown) {
  if (Array.isArray(input)) {
    return input
      .map((item) => normalizePlaceName(String(item)))
      .filter(Boolean)
      .slice(0, 10);
  }

  if (typeof input === "string") {
    return input
      .split(/[，,、;；\n\r|]/)
      .map((item) => normalizePlaceName(item))
      .filter(Boolean)
      .slice(0, 10);
  }

  return [];
}

function splitRouteText(text: string) {
  return text
    .replace(/^D\d+\s*/i, "")
    .replace(/^第?\d+天\s*/i, "")
    .replace(/——/g, "→")
    .replace(/—/g, "→")
    .replace(/–/g, "→")
    .replace(/➡️/g, "→")
    .replace(/➡/g, "→")
    .replace(/\s*到\s*/g, "→")
    .replace(/\s*至\s*/g, "→")
    .split("→")
    .map((item) => normalizePlaceName(item))
    .filter(Boolean);
}

function parsePointList(input: unknown) {
  if (Array.isArray(input)) {
    const result = input
      .map((item) => normalizePlaceName(String(item)))
      .filter(Boolean);

    return result.length >= 2 ? result : [];
  }

  if (typeof input === "string") {
    const result = splitRouteText(input);
    return result.length >= 2 ? result : [];
  }

  return [];
}

function getValidPlaceCoord(coord: PlaceCoord | undefined) {
  if (!coord) return null;

  const lng = Number(coord.lng);
  const lat = Number(coord.lat);

  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;

  return {
    ...coord,
    lng,
    lat,
  };
}

function getPlaceCoordInfo(
  placeCoords: Record<string, PlaceCoord> | undefined,
  name: string
) {
  if (!placeCoords) return null;

  const cleanName = normalizePlaceName(name);

  const entries = Object.entries(placeCoords)
    .map(([key, value]) => {
      const valid = getValidPlaceCoord(value);
      if (!valid) return null;

      return {
        key,
        coord: valid,
        keyName: normalizePlaceName(key),
        coordName: normalizePlaceName(valid.name),
      };
    })
    .filter(Boolean) as {
    key: string;
    coord: PlaceCoord;
    keyName: string;
    coordName: string;
  }[];

  const exact = entries.find(
    (item) => cleanName === item.keyName || cleanName === item.coordName
  );

  if (exact) return exact.coord;

  const fuzzy = entries
    .filter((item) => {
      return (
        cleanName.includes(item.keyName) ||
        item.keyName.includes(cleanName) ||
        cleanName.includes(item.coordName) ||
        item.coordName.includes(cleanName)
      );
    })
    .sort((a, b) => {
      const aLength = Math.max(a.keyName.length, a.coordName.length);
      const bLength = Math.max(b.keyName.length, b.coordName.length);
      return bLength - aLength;
    })[0];

  return fuzzy?.coord ?? null;
}

function getKnownPointInfo(name: string) {
  const cleanName = normalizePlaceName(name);

  for (const [key, value] of Object.entries(KNOWN_POINTS)) {
    if (
      cleanName === key ||
      cleanName.includes(key) ||
      key.includes(cleanName)
    ) {
      return value;
    }
  }

  return null;
}

function getStaticPoint(
  BMap: any,
  name: string,
  placeCoords?: Record<string, PlaceCoord>
) {
  const localCoord = getPlaceCoordInfo(placeCoords, name);

  if (localCoord) {
    return new BMap.Point(localCoord.lng, localCoord.lat);
  }

  const knownInfo = getKnownPointInfo(name);

  if (knownInfo) {
    return new BMap.Point(knownInfo.lng, knownInfo.lat);
  }

  return null;
}

function getSearchName(name: string) {
  const info = getKnownPointInfo(name);
  if (info) return info.searchName;
  return normalizePlaceName(name);
}

function inferSearchArea(points: string[]) {
  const text = points.join(" ");

  if (/西安|宝鸡|汉中/.test(text)) return "西安市";
  if (/兰州|张掖|敦煌|酒泉|嘉峪关/.test(text)) return "兰州市";

  if (/成都|康定|泸定|雅安|新都桥|理塘|稻城|亚丁|巴塘/.test(text)) {
    return "成都市";
  }

  if (
    /拉萨|日喀则|定日|珠峰|羊湖|萨嘎|塔尔钦|札达|狮泉河|嘉黎|边坝|萨普|洛隆|八宿|芒康/.test(
      text
    )
  ) {
    return "拉萨市";
  }

  if (/喀什|塔县|塔什库尔干|叶城|莎车|哈密|吐鲁番/.test(text)) {
    return "喀什市";
  }

  return "全国";
}

function getPointSignature(
  name: string,
  placeCoords: Record<string, PlaceCoord> | undefined,
  searchArea: string
) {
  const localCoord = getPlaceCoordInfo(placeCoords, name);

  if (localCoord) {
    return `local:${normalizePlaceName(name)}:${localCoord.lng.toFixed(
      6
    )},${localCoord.lat.toFixed(6)}`;
  }

  const knownInfo = getKnownPointInfo(name);

  if (knownInfo) {
    return `known:${normalizePlaceName(name)}:${knownInfo.lng.toFixed(
      6
    )},${knownInfo.lat.toFixed(6)}`;
  }

  return `baidu:${normalizePlaceName(name)}:${searchArea}`;
}

function formatDistance(meters: number) {
  if (!Number.isFinite(meters) || meters <= 0) return "未知距离";
  return `${(meters / 1000).toFixed(1)} 公里`;
}

function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "未知耗时";

  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours <= 0) return `${minutes} 分钟`;
  if (minutes <= 0) return `${hours} 小时`;
  return `${hours} 小时 ${minutes} 分钟`;
}

function getStatusText(status: unknown) {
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

function pointToPlain(point: any): PlainPoint {
  return {
    lng: Number(point.lng),
    lat: Number(point.lat),
  };
}

function plainToPoint(BMap: any, point: PlainPoint) {
  return new BMap.Point(point.lng, point.lat);
}

function readAllRouteCache(): Record<string, CachedRoute> {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(ROUTE_CACHE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};

    return parsed as Record<string, CachedRoute>;
  } catch {
    return {};
  }
}

function getCachedRoute(routeKey: string) {
  const allCache = readAllRouteCache();
  return allCache[routeKey] || null;
}

function saveCachedRoute(routeKey: string, route: CachedRoute) {
  const allCache = readAllRouteCache();
  allCache[routeKey] = route;
  window.localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify(allCache));
}

function removeCachedRoute(routeKey: string) {
  const allCache = readAllRouteCache();
  delete allCache[routeKey];
  window.localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify(allCache));
}

function geocodePoint(BMap: any, name: string, searchArea: string) {
  return new Promise<any>((resolve, reject) => {
    if (typeof BMap.Geocoder !== "function") {
      reject(new Error(`无法解析 ${name}：BMap.Geocoder 不可用。`));
      return;
    }

    const geocoder = new BMap.Geocoder();
    const searchName = getSearchName(name);

    geocoder.getPoint(
      searchName,
      (point: any) => {
        if (point) {
          resolve(point);
          return;
        }

        reject(new Error(`无法把“${name}”解析成坐标。`));
      },
      searchArea === "全国" ? "" : searchArea
    );
  });
}

async function resolvePoint(
  BMap: any,
  name: string,
  searchArea: string,
  placeCoords?: Record<string, PlaceCoord>
) {
  const staticPoint = getStaticPoint(BMap, name, placeCoords);

  if (staticPoint) {
    return staticPoint;
  }

  return geocodePoint(BMap, name, searchArea);
}

function searchOneSegmentByPoint(
  BMap: any,
  map: any,
  from: string,
  fromPoint: any,
  to: string,
  toPoint: any
): Promise<LiveSegment> {
  return new Promise((resolve, reject) => {
    let finished = false;

    const timer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      reject(new Error(`${from} → ${to} 规划超时`));
    }, 20000);

    const driving = new BMap.DrivingRoute(map, {
      policy: window.BMAP_DRIVING_POLICY_DEFAULT,
      onSearchComplete: (results: any) => {
        if (finished) return;

        finished = true;
        window.clearTimeout(timer);

        const status =
          typeof driving.getStatus === "function"
            ? driving.getStatus()
            : undefined;

        if (status !== (window.BMAP_STATUS_SUCCESS ?? 0)) {
          reject(new Error(`${from} → ${to} 规划失败：${getStatusText(status)}`));
          return;
        }

        const plan = results?.getPlan?.(0);

        if (!plan) {
          reject(new Error(`${from} → ${to} 没有返回路线方案。`));
          return;
        }

        const distanceMeters =
          typeof plan.getDistance === "function"
            ? Number(plan.getDistance(false))
            : 0;

        const durationSeconds =
          typeof plan.getDuration === "function"
            ? Number(plan.getDuration(false))
            : 0;

        const paths: any[][] = [];
        const routeCount =
          typeof plan.getNumRoutes === "function"
            ? Number(plan.getNumRoutes())
            : 0;

        for (let i = 0; i < routeCount; i += 1) {
          const route = plan.getRoute(i);
          const path =
            route && typeof route.getPath === "function"
              ? route.getPath()
              : [];

          if (Array.isArray(path) && path.length > 0) {
            paths.push(path);
          }
        }

        if (paths.length === 0) {
          reject(new Error(`${from} → ${to} 返回了方案，但没有可绘制路线。`));
          return;
        }

        resolve({
          from,
          to,
          distanceMeters: Number.isFinite(distanceMeters) ? distanceMeters : 0,
          durationSeconds: Number.isFinite(durationSeconds)
            ? durationSeconds
            : 0,
          paths,
          startPoint: fromPoint,
          endPoint: toPoint,
        });
      },
    });

    driving.search(fromPoint, toPoint);
  });
}

function liveSegmentsToCachedRoute(
  routeName: string,
  points: string[],
  segments: LiveSegment[]
): CachedRoute {
  const distanceMeters = segments.reduce(
    (sum, item) => sum + item.distanceMeters,
    0
  );

  const durationSeconds = segments.reduce(
    (sum, item) => sum + item.durationSeconds,
    0
  );

  return {
    version: 2,
    routeName,
    points,
    createdAt: new Date().toISOString(),
    distanceMeters,
    durationSeconds,
    segments: segments.map((segment) => ({
      from: segment.from,
      to: segment.to,
      distanceMeters: segment.distanceMeters,
      durationSeconds: segment.durationSeconds,
      startPoint: pointToPlain(segment.startPoint),
      endPoint: pointToPlain(segment.endPoint),
      paths: segment.paths.map((path) => path.map(pointToPlain)),
    })),
  };
}

/**
 * GPX 通常是 WGS84 坐标。
 * 百度地图使用 BD-09 坐标。
 * 这里做 WGS84 → GCJ-02 → BD-09 转换，避免轨迹在国内明显偏移。
 */
const X_PI = (Math.PI * 3000.0) / 180.0;
const EARTH_A = 6378245.0;
const EARTH_EE = 0.00669342162296594323;

function outOfChina(lng: number, lat: number) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(lng: number, lat: number) {
  let ret =
    -100.0 +
    2.0 * lng +
    3.0 * lat +
    0.2 * lat * lat +
    0.1 * lng * lat +
    0.2 * Math.sqrt(Math.abs(lng));

  ret +=
    ((20.0 * Math.sin(6.0 * lng * Math.PI) +
      20.0 * Math.sin(2.0 * lng * Math.PI)) *
      2.0) /
    3.0;

  ret +=
    ((20.0 * Math.sin(lat * Math.PI) +
      40.0 * Math.sin((lat / 3.0) * Math.PI)) *
      2.0) /
    3.0;

  ret +=
    ((160.0 * Math.sin((lat / 12.0) * Math.PI) +
      320 * Math.sin((lat * Math.PI) / 30.0)) *
      2.0) /
    3.0;

  return ret;
}

function transformLng(lng: number, lat: number) {
  let ret =
    300.0 +
    lng +
    2.0 * lat +
    0.1 * lng * lng +
    0.1 * lng * lat +
    0.1 * Math.sqrt(Math.abs(lng));

  ret +=
    ((20.0 * Math.sin(6.0 * lng * Math.PI) +
      20.0 * Math.sin(2.0 * lng * Math.PI)) *
      2.0) /
    3.0;

  ret +=
    ((20.0 * Math.sin(lng * Math.PI) +
      40.0 * Math.sin((lng / 3.0) * Math.PI)) *
      2.0) /
    3.0;

  ret +=
    ((150.0 * Math.sin((lng / 12.0) * Math.PI) +
      300.0 * Math.sin((lng / 30.0) * Math.PI)) *
      2.0) /
    3.0;

  return ret;
}

function wgs84ToGcj02(lng: number, lat: number) {
  if (outOfChina(lng, lat)) {
    return { lng, lat };
  }

  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);

  const radLat = (lat / 180.0) * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - EARTH_EE * magic * magic;

  const sqrtMagic = Math.sqrt(magic);

  dLat =
    (dLat * 180.0) /
    (((EARTH_A * (1 - EARTH_EE)) / (magic * sqrtMagic)) * Math.PI);

  dLng =
    (dLng * 180.0) /
    ((EARTH_A / sqrtMagic) * Math.cos(radLat) * Math.PI);

  return {
    lng: lng + dLng,
    lat: lat + dLat,
  };
}

function gcj02ToBd09(lng: number, lat: number) {
  const z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * X_PI);
  const theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * X_PI);

  return {
    lng: z * Math.cos(theta) + 0.0065,
    lat: z * Math.sin(theta) + 0.006,
  };
}

function wgs84ToBd09(lng: number, lat: number) {
  const gcj = wgs84ToGcj02(lng, lat);
  return gcj02ToBd09(gcj.lng, gcj.lat);
}

function normalizeActualTracks(input: ActualTrack[] | undefined) {
  if (!Array.isArray(input)) return [];

  return input
    .map((track, index) => {
      const rawPoints = Array.isArray(track.points) ? track.points : [];

      const points = rawPoints
        .map((point) => {
          const lng = Number(point.lng);
          const lat = Number(point.lat);

          if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
          if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;

          return {
            lng,
            lat,
            ele: Number.isFinite(Number(point.ele))
              ? Number(point.ele)
              : undefined,
            time: typeof point.time === "string" ? point.time : undefined,
          };
        })
        .filter(Boolean) as ActualTrackPoint[];

      if (points.length < 2) return null;

      return {
        ...track,
        id: track.id || `actual-track-${index}`,
        name: track.name || track.fileName || `实际轨迹 ${index + 1}`,
        points,
        pointCount: Number(track.pointCount) || points.length,
        originalPointCount:
          Number(track.originalPointCount) ||
          Number(track.pointCount) ||
          points.length,
        distanceKm: Number(track.distanceKm) || 0,
      };
    })
    .filter(Boolean) as ActualTrack[];
}

function getActualTracksSignature(tracks: ActualTrack[]) {
  return tracks
    .map((track) => {
      const points = track.points ?? [];
      const first = points[0];
      const last = points[points.length - 1];

      return [
        track.id || track.name || track.fileName || "track",
        points.length,
        first ? `${first.lng.toFixed(5)},${first.lat.toFixed(5)}` : "",
        last ? `${last.lng.toFixed(5)},${last.lat.toFixed(5)}` : "",
      ].join(":");
    })
    .join("|");
}

function drawActualTracks(BMap: any, map: any, actualTracks: ActualTrack[]) {
  const viewportPoints: any[] = [];

  actualTracks.forEach((track, trackIndex) => {
    const rawPoints = track.points ?? [];

    const bmapPath = rawPoints
      .map((point) => {
        const converted = wgs84ToBd09(Number(point.lng), Number(point.lat));
        return new BMap.Point(converted.lng, converted.lat);
      })
      .filter(Boolean);

    if (bmapPath.length < 2) return;

    const polyline = new BMap.Polyline(bmapPath, {
      strokeColor: "#dc2626",
      strokeWeight: 5,
      strokeOpacity: 0.9,
      strokeStyle: "solid",
    });

    map.addOverlay(polyline);
    viewportPoints.push(...bmapPath);

    const firstPoint = bmapPath[0];
    const lastPoint = bmapPath[bmapPath.length - 1];

    if (firstPoint) {
      const startMarker = new BMap.Marker(firstPoint);
      map.addOverlay(startMarker);

      if (typeof BMap.Label === "function" && typeof BMap.Size === "function") {
        const label = new BMap.Label(
          `实际轨迹${actualTracks.length > 1 ? trackIndex + 1 : ""}起点`,
          {
            offset: new BMap.Size(18, -12),
          }
        );

        startMarker.setLabel(label);
      }
    }

    if (lastPoint) {
      const endMarker = new BMap.Marker(lastPoint);
      map.addOverlay(endMarker);

      if (typeof BMap.Label === "function" && typeof BMap.Size === "function") {
        const label = new BMap.Label(
          `实际轨迹${actualTracks.length > 1 ? trackIndex + 1 : ""}终点`,
          {
            offset: new BMap.Size(18, -12),
          }
        );

        endMarker.setLabel(label);
      }
    }
  });

  return viewportPoints;
}

function drawCachedRoute(BMap: any, map: any, route: CachedRoute) {
  const viewportPoints: any[] = [];

  for (const segment of route.segments) {
    for (const path of segment.paths) {
      const bmapPath = path.map((point) => plainToPoint(BMap, point));

      if (bmapPath.length < 2) continue;

      const polyline = new BMap.Polyline(bmapPath, {
        strokeColor: "#2563eb",
        strokeWeight: 6,
        strokeOpacity: 0.88,
      });

      map.addOverlay(polyline);
      viewportPoints.push(...bmapPath);
    }
  }

  route.points.forEach((name, index) => {
    const segmentForPoint =
      index === 0 ? route.segments[0] : route.segments[index - 1];

    const plainPoint =
      index === 0 ? segmentForPoint?.startPoint : segmentForPoint?.endPoint;

    if (!plainPoint) return;

    const point = plainToPoint(BMap, plainPoint);
    const marker = new BMap.Marker(point);
    map.addOverlay(marker);

    if (typeof BMap.Label === "function" && typeof BMap.Size === "function") {
      const label = new BMap.Label(name, {
        offset: new BMap.Size(18, -12),
      });

      marker.setLabel(label);
    }

    viewportPoints.push(point);
  });

  return viewportPoints;
}

function drawKnownMarkersOnly(
  BMap: any,
  map: any,
  points: string[],
  placeCoords?: Record<string, PlaceCoord>
) {
  const viewportPoints: any[] = [];

  points.forEach((name) => {
    const point = getStaticPoint(BMap, name, placeCoords);

    if (!point) return;

    viewportPoints.push(point);

    const marker = new BMap.Marker(point);
    map.addOverlay(marker);

    if (typeof BMap.Label === "function" && typeof BMap.Size === "function") {
      const label = new BMap.Label(name, {
        offset: new BMap.Size(18, -12),
      });

      marker.setLabel(label);
    }
  });

  return viewportPoints;
}

function fitViewport(map: any, points: any[]) {
  if (points.length >= 2 && typeof map.setViewport === "function") {
    map.setViewport(points);
    return;
  }

  if (points.length === 1 && typeof map.centerAndZoom === "function") {
    map.centerAndZoom(points[0], 10);
  }
}

export default function BaiduMap(props: BaiduMapProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const runIdRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("正在加载百度地图……");
  const [error, setError] = useState("");
  const [isPlanning, setIsPlanning] = useState(false);
  const [hasCachedRoute, setHasCachedRoute] = useState(false);

  const readOnly = Boolean(props.readOnly);
  const ak = process.env.NEXT_PUBLIC_BAIDU_MAP_AK?.trim() || "";

  const source = useMemo(() => {
    const result: AnyObject = {};

    if (typeof props.route === "string" || Array.isArray(props.route)) {
      result.route = props.route;
    }

    if (isPlainObject(props.route)) Object.assign(result, props.route);
    if (isPlainObject(props.day)) Object.assign(result, props.day);
    if (isPlainObject(props.currentDay)) Object.assign(result, props.currentDay);

    return result;
  }, [props.route, props.day, props.currentDay]);

  const points = useMemo(() => {
    const start =
      props.start ||
      props.from ||
      props.origin ||
      getField(source, [
        "start",
        "from",
        "origin",
        "startPoint",
        "startPlace",
        "departure",
        "起点",
        "出发地",
      ]);

    const end =
      props.end ||
      props.to ||
      props.destination ||
      getField(source, [
        "end",
        "to",
        "destination",
        "endPoint",
        "endPlace",
        "arrival",
        "终点",
        "目的地",
      ]);

    const waypointsFromProps = parseWaypoints(props.waypoints);

    const waypoints =
      waypointsFromProps.length > 0
        ? waypointsFromProps
        : parseWaypoints(
            source.waypoints ??
              source.wayPoints ??
              source.via ??
              source.vias ??
              source.passPoints ??
              source.passingPoints ??
              source.stops ??
              source["途经点"]
          );

    if (start && end) {
      return [
        normalizePlaceName(start),
        ...waypoints,
        normalizePlaceName(end),
      ].filter(Boolean);
    }

    const routePointCandidates = [
      parsePointList(source.route),
      parsePointList(source.routePoints),
      parsePointList(source.points),
      parsePointList(source["路线点"]),
    ];

    const firstPointList = routePointCandidates.find((item) => item.length >= 2);

    if (firstPointList) {
      return firstPointList;
    }

    const routeText =
      cleanText(source.route) ||
      cleanText(source.routeText) ||
      cleanText(source.routeName) ||
      cleanText(source.title) ||
      cleanText(source.name) ||
      cleanText(source["路线"]) ||
      cleanText(source["标题"]);

    const fromRouteText = routeText ? splitRouteText(routeText) : [];

    if (fromRouteText.length >= 2) {
      return fromRouteText;
    }

    return ["康定", "泸定", "雅安", "成都"];
  }, [
    props.start,
    props.from,
    props.origin,
    props.end,
    props.to,
    props.destination,
    props.waypoints,
    source,
  ]);

  const actualTracks = useMemo(() => {
    return normalizeActualTracks(props.actualTracks);
  }, [props.actualTracks]);

  const actualTracksSignature = useMemo(() => {
    return getActualTracksSignature(actualTracks);
  }, [actualTracks]);

  const actualTrackPointCount = actualTracks.reduce(
    (sum, track) => sum + (track.points?.length ?? 0),
    0
  );

  const actualTrackDistanceKm = actualTracks.reduce(
    (sum, track) => sum + (Number(track.distanceKm) || 0),
    0
  );

  const isDriveDay = useMemo(() => {
    const value =
      props.isDriveDay ??
      props.isDrivingDay ??
      props.driveDay ??
      source.isDriveDay ??
      source.isDrivingDay ??
      source.driveDay ??
      source.driving ??
      source.selfDrive ??
      source["自驾日"];

    return value !== false;
  }, [props.isDriveDay, props.isDrivingDay, props.driveDay, source]);

  const routeName = points.join(" → ");
  const searchArea = inferSearchArea(points);

  const routeKey = useMemo(() => {
    const pointSignature = points
      .map((name) => getPointSignature(name, props.placeCoords, searchArea))
      .join("|");

    return `${routeName}__drive=${String(isDriveDay)}__${pointSignature}`;
  }, [points, props.placeCoords, routeName, isDriveDay, searchArea]);

  const mapHeight =
    typeof props.height === "number"
      ? `${props.height}px`
      : props.height || "490px";

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        setError("");
        setMessage("正在加载百度地图……");

        const BMap = await loadBaiduMap(ak);

        if (cancelled || !mapRef.current) return;

        if (!isBMapReady()) {
          throw new Error("百度地图 API 还没有完整准备好。");
        }

        if (!mapInstanceRef.current) {
          const map = new BMap.Map(mapRef.current);
          const center = new BMap.Point(DEFAULT_CENTER.lng, DEFAULT_CENTER.lat);

          map.centerAndZoom(center, 6);
          map.enableScrollWheelZoom(true);

          if (typeof BMap.NavigationControl === "function") {
            map.addControl(new BMap.NavigationControl());
          }

          if (typeof BMap.ScaleControl === "function") {
            map.addControl(new BMap.ScaleControl());
          }

          mapInstanceRef.current = map;
        }

        setReady(true);
        setMessage("百度地图底图已加载。本版本不会自动请求路线规划。");
      } catch (err) {
        if (cancelled) return;

        const text = err instanceof Error ? err.message : String(err);
        setError(text);
        setMessage("百度地图加载失败。");
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, [ak]);

  useEffect(() => {
    if (!ready || !mapInstanceRef.current || !isBMapReady()) return;

    const BMap = window.BMap;
    const map = mapInstanceRef.current;

    setError("");
    map.clearOverlays();

    const trackInfo =
      actualTracks.length > 0
        ? `｜实际轨迹 ${actualTracks.length} 条，${actualTrackPointCount} 个点${
            actualTrackDistanceKm > 0
              ? `，约 ${actualTrackDistanceKm.toFixed(1)} 公里`
              : ""
          }`
        : "";

    if (!isDriveDay) {
      setHasCachedRoute(false);

      const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);

      if (trackViewportPoints.length > 0) {
        fitViewport(map, trackViewportPoints);
        setMessage(`当前日期不是自驾日，但已显示 GPX 实际轨迹${trackInfo}`);
      } else {
        setMessage("当前日期不是自驾日，地图仅显示底图。");
        map.centerAndZoom(new BMap.Point(DEFAULT_CENTER.lng, DEFAULT_CENTER.lat), 6);
      }

      return;
    }

    const cachedRoute = getCachedRoute(routeKey);

    if (cachedRoute) {
      setHasCachedRoute(true);

      const routeViewportPoints = drawCachedRoute(BMap, map, cachedRoute);
      const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
      fitViewport(map, [...routeViewportPoints, ...trackViewportPoints]);

      const distanceText = formatDistance(cachedRoute.distanceMeters);
      const durationText = formatDuration(cachedRoute.durationSeconds);

      setMessage(
        `已使用本地缓存画出计划路线，没有请求百度：${routeName}｜${distanceText}｜${durationText}${trackInfo}`
      );

      props.onRouteCalculated?.({
        distanceText,
        durationText,
        distanceMeters: cachedRoute.distanceMeters || undefined,
        durationSeconds: cachedRoute.durationSeconds || undefined,
      });

      return;
    }

    setHasCachedRoute(false);

    const markerViewportPoints = drawKnownMarkersOnly(
      BMap,
      map,
      points,
      props.placeCoords
    );

    const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
    fitViewport(map, [...markerViewportPoints, ...trackViewportPoints]);

    setMessage(
      `暂无本地路线缓存。已优先使用前端点位库显示点位；为避免百度并发预警，本页不会自动规划，请手动点击按钮。${trackInfo}`
    );
  }, [
    ready,
    routeKey,
    actualTracksSignature,
    actualTracks.length,
    actualTrackPointCount,
    actualTrackDistanceKm,
    isDriveDay,
    routeName,
    points,
    props.placeCoords,
    props.onRouteCalculated,
  ]);

  async function handlePlanRoute(forceRefresh: boolean) {
    if (readOnly) {
      setMessage("当前是查看模式，地图不会请求百度规划。");
      return;
    }

    if (!ready || !mapInstanceRef.current || !isBMapReady()) return;

    const BMap = window.BMap;
    const map = mapInstanceRef.current;
    const currentRunId = runIdRef.current + 1;
    runIdRef.current = currentRunId;

    try {
      setIsPlanning(true);
      setError("");
      map.clearOverlays();

      if (!isDriveDay) {
        const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
        fitViewport(map, trackViewportPoints);
        setMessage("当前日期不是自驾日，不需要规划路线。");
        return;
      }

      if (points.length < 2) {
        const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
        fitViewport(map, trackViewportPoints);
        setMessage("当前日期缺少起点或终点，暂不规划路线。");
        return;
      }

      if (!forceRefresh) {
        const cachedRoute = getCachedRoute(routeKey);

        if (cachedRoute) {
          const routeViewportPoints = drawCachedRoute(BMap, map, cachedRoute);
          const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
          fitViewport(map, [...routeViewportPoints, ...trackViewportPoints]);

          setHasCachedRoute(true);

          const distanceText = formatDistance(cachedRoute.distanceMeters);
          const durationText = formatDuration(cachedRoute.durationSeconds);

          setMessage(
            `已使用本地缓存画出计划路线，没有请求百度：${routeName}｜${distanceText}｜${durationText}`
          );

          props.onRouteCalculated?.({
            distanceText,
            durationText,
            distanceMeters: cachedRoute.distanceMeters || undefined,
            durationSeconds: cachedRoute.durationSeconds || undefined,
          });

          return;
        }
      }

      setMessage(`准备手动规划：${routeName}`);

      const resolvedPoints: any[] = [];

      for (const name of points) {
        if (runIdRef.current !== currentRunId) return;

        setMessage(
          `正在解析坐标：${name}。优先使用前端点位库，其次内置点，最后才让百度解析。`
        );

        const point = await resolvePoint(
          BMap,
          name,
          searchArea,
          props.placeCoords
        );

        resolvedPoints.push(point);

        await sleep(300);
      }

      const liveSegments: LiveSegment[] = [];

      for (let i = 0; i < points.length - 1; i += 1) {
        if (runIdRef.current !== currentRunId) return;

        const from = points[i];
        const to = points[i + 1];
        const fromPoint = resolvedPoints[i];
        const toPoint = resolvedPoints[i + 1];

        setMessage(
          `正在规划第 ${i + 1}/${points.length - 1} 段：${from} → ${to}。为避免并发，正在逐段请求。`
        );

        const segment = await searchOneSegmentByPoint(
          BMap,
          map,
          from,
          fromPoint,
          to,
          toPoint
        );

        liveSegments.push(segment);

        await sleep(900);
      }

      if (runIdRef.current !== currentRunId) return;

      const cachedRoute = liveSegmentsToCachedRoute(
        routeName,
        points,
        liveSegments
      );

      saveCachedRoute(routeKey, cachedRoute);

      map.clearOverlays();

      const routeViewportPoints = drawCachedRoute(BMap, map, cachedRoute);
      const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
      fitViewport(map, [...routeViewportPoints, ...trackViewportPoints]);

      setHasCachedRoute(true);

      const distanceText = formatDistance(cachedRoute.distanceMeters);
      const durationText = formatDuration(cachedRoute.durationSeconds);

      setMessage(
        `已规划并缓存计划路线：${routeName}｜${distanceText}｜${durationText}`
      );

      props.onRouteCalculated?.({
        distanceText,
        durationText,
        distanceMeters: cachedRoute.distanceMeters || undefined,
        durationSeconds: cachedRoute.durationSeconds || undefined,
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);

      setError(text);
      setMessage("路线规划失败，但百度地图底图正常。");

      const markerViewportPoints = drawKnownMarkersOnly(
        BMap,
        map,
        points,
        props.placeCoords
      );
      const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
      fitViewport(map, [...markerViewportPoints, ...trackViewportPoints]);
    } finally {
      setIsPlanning(false);
    }
  }

  function handleClearCache() {
    if (readOnly) {
      setMessage("当前是查看模式，不能清除路线缓存。");
      return;
    }

    if (!ready || !mapInstanceRef.current || !isBMapReady()) return;

    removeCachedRoute(routeKey);
    setHasCachedRoute(false);

    const BMap = window.BMap;
    const map = mapInstanceRef.current;

    map.clearOverlays();

    const markerViewportPoints = drawKnownMarkersOnly(
      BMap,
      map,
      points,
      props.placeCoords
    );
    const trackViewportPoints = drawActualTracks(BMap, map, actualTracks);
    fitViewport(map, [...markerViewportPoints, ...trackViewportPoints]);

    setError("");
    setMessage("已清除当前路线缓存。再次规划时需要手动请求百度。");
  }

  return (
    <section
      className={props.className}
      style={{
        width: "100%",
        borderRadius: 18,
        overflow: "hidden",
        border: "1px solid rgba(148, 163, 184, 0.35)",
        background: "#ffffff",
      }}
    >
      <div
        style={{
          padding: "12px 14px",
          fontSize: 13,
          lineHeight: 1.7,
          color: error ? "#991b1b" : "#334155",
          background: error ? "#fee2e2" : "#f8fafc",
          borderBottom: "1px solid rgba(148, 163, 184, 0.25)",
        }}
      >
        <div style={{ fontWeight: 900, color: "#ea580c" }}>
          {COMPONENT_VERSION}
        </div>

        <div style={{ fontWeight: 800, color: "#0f172a" }}>{routeName}</div>

        {points.length > 2 ? (
          <div>途经：{points.slice(1, -1).join("，")}</div>
        ) : null}

        <div>
          安全模式：页面加载不自动规划路线；点击按钮才请求百度；成功后优先使用本地缓存。
        </div>

        <div>
          点位规则：优先使用前端点位库，其次使用内置兜底坐标，最后才让百度解析。
        </div>

        <div>
          实际轨迹：
          {actualTracks.length > 0
            ? `${actualTracks.length} 条，${actualTrackPointCount} 个点${
                actualTrackDistanceKm > 0
                  ? `，约 ${actualTrackDistanceKm.toFixed(1)} 公里`
                  : ""
              }`
            : "当前天暂无 GPX 轨迹"}
        </div>

        <div>
          颜色说明：
          <span style={{ fontWeight: 900, color: "#2563eb" }}>
            {" "}
            蓝色是计划路线{" "}
          </span>
          ，
          <span style={{ fontWeight: 900, color: "#dc2626" }}>
            {" "}
            红色是 GPX 实际轨迹{" "}
          </span>
          。
        </div>

        <div>{message}</div>

        {error ? <div style={{ marginTop: 4 }}>{error}</div> : null}

        {readOnly ? (
          <div
            style={{
              marginTop: 10,
              padding: "8px 12px",
              borderRadius: 14,
              background: "#ffffff",
              border: "1px solid rgba(148, 163, 184, 0.35)",
              color: "#64748b",
              fontWeight: 700,
            }}
          >
            当前是查看模式：地图操作按钮已隐藏，不会请求百度规划，也不会清除路线缓存。
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              marginTop: 10,
            }}
          >
            <button
              type="button"
              onClick={() => handlePlanRoute(false)}
              disabled={!ready || isPlanning || !isDriveDay}
              style={{
                border: "0",
                borderRadius: 999,
                padding: "8px 12px",
                fontWeight: 800,
                cursor:
                  ready && !isPlanning && isDriveDay
                    ? "pointer"
                    : "not-allowed",
                background: "#2563eb",
                color: "#ffffff",
                opacity: ready && !isPlanning && isDriveDay ? 1 : 0.55,
              }}
            >
              {isPlanning
                ? "规划中……"
                : hasCachedRoute
                ? "使用缓存路线"
                : "手动规划路线"}
            </button>

            <button
              type="button"
              onClick={() => handlePlanRoute(true)}
              disabled={!ready || isPlanning || !isDriveDay}
              style={{
                border: "1px solid rgba(148, 163, 184, 0.7)",
                borderRadius: 999,
                padding: "8px 12px",
                fontWeight: 800,
                cursor:
                  ready && !isPlanning && isDriveDay
                    ? "pointer"
                    : "not-allowed",
                background: "#ffffff",
                color: "#334155",
                opacity: ready && !isPlanning && isDriveDay ? 1 : 0.55,
              }}
            >
              重新请求百度规划
            </button>

            <button
              type="button"
              onClick={handleClearCache}
              disabled={!ready || isPlanning || !hasCachedRoute}
              style={{
                border: "1px solid rgba(148, 163, 184, 0.7)",
                borderRadius: 999,
                padding: "8px 12px",
                fontWeight: 800,
                cursor:
                  ready && !isPlanning && hasCachedRoute
                    ? "pointer"
                    : "not-allowed",
                background: "#ffffff",
                color: "#334155",
                opacity: ready && !isPlanning && hasCachedRoute ? 1 : 0.55,
              }}
            >
              清除当前路线缓存
            </button>
          </div>
        )}
      </div>

      <div
        ref={mapRef}
        style={{
          width: "100%",
          height: mapHeight,
          minHeight: 360,
          background: "#e5e7eb",
        }}
      />
    </section>
  );
}
