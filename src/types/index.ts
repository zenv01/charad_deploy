export type UserRole = 'CITIZEN' | 'CALL_CENTER' | 'FIREFIGHTER';

export type FireSeverity = 'LOW' | 'MODERATE' | 'CRITICAL';

export type IncidentStatus =
  | 'PENDING'       // รอรับเรื่อง
  | 'DISPATCHED'    // Call Center ส่งต่อให้หน่วยดับเพลิงแล้ว
  | 'ACKNOWLEDGED'  // หน่วยดับเพลิงรับทราบเหตุ
  | 'EN_ROUTE'      // รถดับเพลิงกำลังเดินทาง
  | 'RESOLVED';     // ควบคุมเพลิงสำเร็จ

export type TrafficStatus = 'LOW' | 'MODERATE' | 'HEAVY';

export type Coordinates3D = [number, number, number];

export interface Coordinates2D {
  x: number; // SVG viewBox 0..800
  y: number; // SVG viewBox 0..500
}

export interface Building {
  id: string;
  name: string;
  englishName: string;
  type: 'FIRE_STATION' | 'ACADEMIC' | 'DORMITORY' | 'COMMERCIAL';
  position3D: Coordinates3D;
  size3D: [number, number, number]; // width, height, depth
  position2D: Coordinates2D;
  size2D: [number, number]; // width, height
  color: string;
  floors: number;
  assemblyPoint: string;
}

export interface RoadSegment {
  id: string;
  fromBuildingId: string;
  toBuildingId: string;
  points2D: Coordinates2D[];
  points3D: [number, number, number][];
}

export interface Incident {
  id: string;
  buildingId: string;
  buildingName: string;
  severity: FireSeverity;
  description: string;
  reporterName?: string;
  reporterPhone?: string;
  status: IncidentStatus;
  trafficStatus: TrafficStatus;
  etaMinutesRange: [number, number];
  distanceKm: number;
  createdAt: string;
  updatedAt: string;
}

export interface NewIncidentInput {
  buildingId: string;
  severity: FireSeverity;
  description: string;
  reporterName?: string;
  reporterPhone?: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description: string;
  variant: 'info' | 'success' | 'warning' | 'error';
}

export interface SensorReading {
  buildingId: string;
  temperature: number; // °C
  smoke: number;       // ppm / ADC (0-1023)
  flame: boolean;
  active?: boolean;
  severity?: FireSeverity | null;
  updatedAt: number;
}

