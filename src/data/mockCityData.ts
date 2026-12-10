import type {
  Building,
  Coordinates2D,
  Coordinates3D,
  Incident,
  RoadSegment,
  TrafficStatus,
} from '../types';

export const MAP_2D_WIDTH = 1024;
export const MAP_2D_HEIGHT = 680;
export const MAP_3D_WIDTH = 30;
export const MAP_3D_DEPTH = 20;

export const FIRE_STATION_ID = 'BLD-01';

interface BuildingSpecInput {
  id: string;
  name: string;
  englishName: string;
  type: Building['type'];
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  floors: number;
  color: string;
  assemblyPoint: string;
}

function createBuildingFromPercent(spec: BuildingSpecInput): Building {
  const height3D = Number((spec.floors * 0.72).toFixed(2));
  const width3D = Number(((spec.wPct / 100) * MAP_3D_WIDTH).toFixed(2));
  const depth3D = Number(((spec.hPct / 100) * MAP_3D_DEPTH).toFixed(2));

  const x3D = Number((((spec.xPct / 100) - 0.5) * MAP_3D_WIDTH).toFixed(2));
  const z3D = Number((((spec.yPct / 100) - 0.5) * MAP_3D_DEPTH).toFixed(2));

  return {
    id: spec.id,
    name: spec.name,
    englishName: spec.englishName,
    type: spec.type,
    position3D: [x3D, Number((height3D / 2).toFixed(2)), z3D],
    size3D: [width3D, height3D, depth3D],
    position2D: {
      x: Math.round((spec.xPct / 100) * MAP_2D_WIDTH),
      y: Math.round((spec.yPct / 100) * MAP_2D_HEIGHT),
    },
    size2D: [
      Math.round((spec.wPct / 100) * MAP_2D_WIDTH),
      Math.round((spec.hPct / 100) * MAP_2D_HEIGHT),
    ],
    color: spec.color,
    floors: spec.floors,
    assemblyPoint: spec.assemblyPoint,
  };
}

function createRoadFromPercent(
  id: string,
  fromBuildingId: string,
  toBuildingId: string,
  percentPoints: [number, number][]
): RoadSegment {
  const points2D: Coordinates2D[] = percentPoints.map(([xPct, yPct]) => ({
    x: Math.round((xPct / 100) * MAP_2D_WIDTH),
    y: Math.round((yPct / 100) * MAP_2D_HEIGHT),
  }));

  const points3D: Coordinates3D[] = percentPoints.map(([xPct, yPct]) => [
    Number((((xPct / 100) - 0.5) * MAP_3D_WIDTH).toFixed(2)),
    0.06,
    Number((((yPct / 100) - 0.5) * MAP_3D_DEPTH).toFixed(2)),
  ]);

  return {
    id,
    fromBuildingId,
    toBuildingId,
    points2D,
    points3D,
  };
}

export const MOCK_BUILDINGS: Building[] = [
  createBuildingFromPercent({
    id: 'BLD-01',
    name: 'สถานีดับเพลิง',
    englishName: 'Fire Station',
    type: 'FIRE_STATION',
    xPct: 70.5,
    yPct: 13.0,
    wPct: 15.5,
    hPct: 17.0,
    floors: 2,
    color: '#1D4ED8',
    assemblyPoint: 'ลานจอดรถหน้าสถานีดับเพลิง',
  }),
  createBuildingFromPercent({
    id: 'BLD-02',
    name: 'ห้างสรรพสินค้า',
    englishName: 'Mall',
    type: 'COMMERCIAL',
    xPct: 45.0,
    yPct: 22.0,
    wPct: 10.5,
    hPct: 35.0,
    floors: 3,
    color: '#64748B',
    assemblyPoint: 'ลานสวนสาธารณะวงรีฝั่งตะวันออก (หน้าห้างสรรพสินค้า)',
  }),
  createBuildingFromPercent({
    id: 'BLD-03',
    name: 'หอพัก 1',
    englishName: 'Dormitory 1',
    type: 'DORMITORY',
    xPct: 56.5,
    yPct: 15.0,
    wPct: 10.0,
    hPct: 12.5,
    floors: 3,
    color: '#64748B',
    assemblyPoint: 'ลานสวนสาธารณะวงรีด้านหน้าหอพัก 1',
  }),
  createBuildingFromPercent({
    id: 'BLD-04',
    name: 'โรงพยาบาล',
    englishName: 'Hospital',
    type: 'COMMERCIAL',
    xPct: 7.0,
    yPct: 53.2,
    wPct: 10.5,
    hPct: 18.5,
    floors: 4,
    color: '#64748B',
    assemblyPoint: 'ลานสวนสาธารณะด้านทิศเหนือ (จุดรวมพลโรงพยาบาล)',
  }),
  createBuildingFromPercent({
    id: 'BLD-05',
    name: 'RS Tower',
    englishName: 'RS Tower',
    type: 'COMMERCIAL',
    xPct: 32.0,
    yPct: 85.8,
    wPct: 9.0,
    hPct: 14.5,
    floors: 6,
    color: '#64748B',
    assemblyPoint: 'ลานสวนสาธารณะด้านตะวันตกของ RS Tower',
  }),
  createBuildingFromPercent({
    id: 'BLD-06',
    name: 'หอพัก 2',
    englishName: 'Dormitory 2',
    type: 'DORMITORY',
    xPct: 45.5,
    yPct: 75.0,
    wPct: 15.5,
    hPct: 23.0,
    floors: 4,
    color: '#64748B',
    assemblyPoint: 'ลานกว้างด้านหน้าหอพัก 2',
  }),
  createBuildingFromPercent({
    id: 'BLD-07',
    name: 'คอนโด',
    englishName: 'Condo',
    type: 'DORMITORY',
    xPct: 87.5,
    yPct: 76.5,
    wPct: 13.0,
    hPct: 22.0,
    floors: 5,
    color: '#64748B',
    assemblyPoint: 'ลานสวนวงรีฝั่งตะวันตกของคอนโด',
  }),
];

// เส้นทางเดินรถดับเพลิงจากสถานีดับเพลิง (BLD-01) มุมขวาบน ตามแนวถนนหลักของผังเมือง
export const MOCK_ROADS: RoadSegment[] = [
  createRoadFromPercent('road-bld01-bld02', 'BLD-01', 'BLD-02', [
    [78.0, 13.0],
    [86.5, 13.0],
    [86.5, 51.5],
    [45.0, 51.5],
    [45.0, 39.5],
  ]),
  createRoadFromPercent('road-bld01-bld03', 'BLD-01', 'BLD-03', [
    [78.0, 13.0],
    [86.5, 13.0],
    [86.5, 51.5],
    [56.5, 51.5],
    [56.5, 21.5],
  ]),
  createRoadFromPercent('road-bld01-bld04', 'BLD-01', 'BLD-04', [
    [78.0, 13.0],
    [86.5, 13.0],
    [86.5, 51.5],
    [12.5, 51.5],
  ]),
  createRoadFromPercent('road-bld01-bld05', 'BLD-01', 'BLD-05', [
    [78.0, 13.0],
    [86.5, 13.0],
    [86.5, 51.5],
    [61.5, 51.5],
    [61.5, 85.8],
    [36.5, 85.8],
  ]),
  createRoadFromPercent('road-bld01-bld06', 'BLD-01', 'BLD-06', [
    [78.0, 13.0],
    [86.5, 13.0],
    [86.5, 51.5],
    [61.5, 51.5],
    [61.5, 75.0],
    [53.5, 75.0],
  ]),
  createRoadFromPercent('road-bld01-bld07', 'BLD-01', 'BLD-07', [
    [78.0, 13.0],
    [86.5, 13.0],
    [86.5, 51.5],
    [87.5, 51.5],
    [87.5, 65.5],
  ]),
];

export function calculateTrafficAndEta(buildingId: string): {
  trafficStatus: TrafficStatus;
  etaMinutesRange: [number, number];
  distanceKm: number;
} {
  const trafficOptions: TrafficStatus[] = ['LOW', 'MODERATE', 'HEAVY'];
  const trafficStatus =
    trafficOptions[Math.floor(Math.random() * trafficOptions.length)];

  const distanceMap: Record<string, number> = {
    'BLD-01': 0.1,
    'BLD-02': 1.4,
    'BLD-03': 1.8,
    'BLD-04': 2.2,
    'BLD-05': 1.2,
    'BLD-06': 1.6,
    'BLD-07': 2.0,
  };
  const distanceKm = distanceMap[buildingId] ?? 1.6;

  let etaMinutesRange: [number, number] = [3, 5];
  if (trafficStatus === 'MODERATE') {
    etaMinutesRange = [6, 10];
  } else if (trafficStatus === 'HEAVY') {
    etaMinutesRange = [12, 18];
  }

  return { trafficStatus, etaMinutesRange, distanceKm };
}

export const INITIAL_INCIDENTS: Incident[] = [];
