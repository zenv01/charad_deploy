import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  Building,
  FireSeverity,
  Incident,
  IncidentStatus,
  NewIncidentInput,
  SensorReading,
  ToastMessage,
  UserRole,
} from '../types';
import {
  INITIAL_INCIDENTS,
  MOCK_BUILDINGS,
  calculateTrafficAndEta,
} from '../data/mockCityData';
import { sendLineFireAlert } from '../services/lineNotifyService';
import {
  evaluateSensorSeverity,
  isFirebaseConfigured,
  subscribeToSensors,
} from '../services/firebaseService';

interface IncidentContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  buildings: Building[];
  incidents: Incident[];
  activeIncidents: Incident[];
  selectedIncident: Incident | null;
  selectedIncidentId: string | null;
  setSelectedIncidentId: (id: string | null) => void;
  reportFire: (
    input: NewIncidentInput,
    options?: { skipLineNotify?: boolean }
  ) => Promise<Incident>;
  sendTestLineAlert: () => Promise<boolean>;
  updateIncidentStatus: (id: string, status: IncidentStatus) => void;
  updateIncidentSeverity: (id: string, severity: FireSeverity) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  sensorReadings: Record<string, SensorReading>;
  firebaseStatus: 'connected' | 'standby' | 'unconfigured';
}

const IncidentContext = createContext<IncidentContextValue | undefined>(
  undefined
);

const STORAGE_KEYS = {
  INCIDENTS: 'sentinel_incidents_v2',
  SELECTED_ID: 'sentinel_selected_incident_v2',
  ROLE: 'sentinel_role_v2',
} as const;

function loadStoredIncidents(): Incident[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.INCIDENTS);
    if (!raw) return INITIAL_INCIDENTS;
    const parsed = JSON.parse(raw) as Incident[];
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_INCIDENTS;

    // ป้องกันรหัสซ้ำที่อาจค้างอยู่ใน localStorage เดิม
    const seenIds = new Set<string>();
    return parsed.map((inc, idx) => {
      let id = inc.id;
      if (seenIds.has(id)) {
        id = `${inc.id}-${inc.buildingId}-${idx}`;
      }
      seenIds.add(id);
      return id === inc.id ? inc : { ...inc, id };
    });
  } catch {
    return INITIAL_INCIDENTS;
  }
}

function loadStoredRole(): UserRole {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ROLE);
    if (raw === 'CITIZEN' || raw === 'CALL_CENTER' || raw === 'FIREFIGHTER') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'CITIZEN';
}

export const IncidentProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [role, setRole] = useState<UserRole>(loadStoredRole);
  const [buildings] = useState<Building[]>(MOCK_BUILDINGS);
  const [incidents, setIncidents] = useState<Incident[]>(loadStoredIncidents);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(() => {
    try {
      return (
        localStorage.getItem(STORAGE_KEYS.SELECTED_ID) ??
        loadStoredIncidents()[0]?.id ??
        null
      );
    } catch {
      return INITIAL_INCIDENTS[0]?.id ?? null;
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sensorReadings, setSensorReadings] = useState<
    Record<string, SensorReading>
  >({});
  const [firebaseStatus, setFirebaseStatus] = useState<
    'connected' | 'standby' | 'unconfigured'
  >(isFirebaseConfigured() ? 'standby' : 'unconfigured');
  const incidentsRef = useRef<Incident[]>(incidents);
  incidentsRef.current = incidents;
  const incidentSeqRef = useRef<number>(42 + incidents.length);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.INCIDENTS, JSON.stringify(incidents));
    } catch {
      // ignore storage quota errors
    }
  }, [incidents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ROLE, role);
    } catch {
      // ignore
    }
  }, [role]);

  useEffect(() => {
    try {
      if (selectedIncidentId) {
        localStorage.setItem(STORAGE_KEYS.SELECTED_ID, selectedIncidentId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.SELECTED_ID);
      }
    } catch {
      // ignore
    }
  }, [selectedIncidentId]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const reportFire = useCallback(
    async (
      input: NewIncidentInput,
      options?: { skipLineNotify?: boolean }
    ): Promise<Incident> => {
      const building = buildings.find((b) => b.id === input.buildingId);
      const { trafficStatus, etaMinutesRange, distanceKm } =
        calculateTrafficAndEta(input.buildingId);

      incidentSeqRef.current += 1;
      const nextNum = incidentSeqRef.current;
      const newIncident: Incident = {
        id: `INC-2026-${String(nextNum).padStart(3, '0')}-${input.buildingId}`,
        buildingId: input.buildingId,
        buildingName: building?.name ?? 'ไม่ระบุอาคาร',
        severity: input.severity,
        description: input.description,
        reporterName: input.reporterName?.trim() || 'ผู้แจ้งเหตุทั่วไป',
        reporterPhone: input.reporterPhone?.trim() || '-',
        status: 'PENDING',
        trafficStatus,
        etaMinutesRange,
        distanceKm,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setIncidents((prev) => [newIncident, ...prev]);
      setSelectedIncidentId(newIncident.id);

      if (options?.skipLineNotify) {
        pushToast({
          title: `🚨 ตรวจพบเหตุจาก IoT Sensor (${newIncident.buildingName})`,
          description: `ระดับ ${newIncident.severity}: ${newIncident.description}`,
          variant: 'warning',
        });
        return newIncident;
      }

      // ส่งแจ้งเตือนเข้า LINE Messaging API ผ่าน Backend Route (/api/notify-line)
      const lineResult = await sendLineFireAlert({
        incidentId: newIncident.id,
        title: `แจ้งเตือนเหตุเพลิงไหม้ (${newIncident.id})`,
        location: newIncident.buildingName,
        severity: newIncident.severity,
        description: newIncident.description,
        timestamp: newIncident.createdAt,
      });

      if (lineResult.ok) {
        pushToast({
          title: 'ส่งแจ้งเตือนเข้า LINE สำเร็จ',
          description: `ส่งข้อมูลเหตุ ${newIncident.id} (${newIncident.buildingName}) ให้ผู้ใช้งานทั่วไปแล้ว`,
          variant: 'success',
        });
      } else {
        pushToast({
          title: 'ส่งแจ้งเตือนเข้า LINE ไม่สำเร็จ',
          description: lineResult.error || 'กรุณาตรวจสอบการตั้งค่า Backend / Token',
          variant: 'error',
        });
      }

      return newIncident;
    },
    [buildings, pushToast]
  );

  const sendTestLineAlert = useCallback(async (): Promise<boolean> => {
    const result = await sendLineFireAlert({
      incidentId: 'TEST-LINE-ALERT',
      title: 'ทดสอบระบบแจ้งเตือนเหตุเพลิงไหม้ (Test Alert)',
      location: 'ห้างสรรพสินค้า Mall (ทดสอบระบบ)',
      severity: 'MODERATE',
      description: 'ข้อความทดสอบการเชื่อมต่อ LINE Messaging API จากศูนย์ Call Center',
      timestamp: new Date().toISOString(),
    });

    if (result.ok) {
      pushToast({
        title: 'ทดสอบส่งแจ้งเตือน LINE สำเร็จ',
        description: 'ข้อความทดสอบถูกส่งไปยัง LINE Messaging API เรียบร้อยแล้ว',
        variant: 'success',
      });
      return true;
    }

    pushToast({
      title: 'ทดสอบส่งแจ้งเตือน LINE ไม่สำเร็จ',
      description: result.error || 'เกิดข้อผิดพลาดในการส่งข้อความทดสอบ',
      variant: 'error',
    });
    return false;
  }, [pushToast]);

  const updateIncidentStatus = useCallback(
    (id: string, status: IncidentStatus) => {
      const target = incidentsRef.current.find((inc) => inc.id === id);
      const now = new Date().toISOString();

      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === id ? { ...inc, status, updatedAt: now } : inc
        )
      );

      const statusLabels: Record<IncidentStatus, string> = {
        PENDING: 'รอรับเรื่อง',
        DISPATCHED: 'ส่งต่อให้หน่วยดับเพลิงแล้ว',
        ACKNOWLEDGED: 'หน่วยดับเพลิงรับทราบเหตุ',
        EN_ROUTE: 'รถดับเพลิงกำลังเดินทาง',
        RESOLVED: 'ควบคุมเพลิงสำเร็จ',
      };

      if (status === 'RESOLVED' && target) {
        pushToast({
          title: `✅ ควบคุมเพลิงสำเร็จแล้ว (${target.buildingName})`,
          description: `เหตุการณ์ ${id} กลับสู่ภาวะปกติแล้ว กำลังส่งแจ้งเตือนไปยัง LINE`,
          variant: 'success',
        });

        void sendLineFireAlert({
          eventType: 'RESOLVED',
          incidentId: target.id,
          title: `ควบคุมเพลิงสำเร็จแล้ว (${target.id})`,
          location: target.buildingName,
          severity: target.severity,
          description: target.description,
          timestamp: now,
        }).then((res) => {
          if (res.ok) {
            pushToast({
              title: 'ส่งแจ้งเตือนควบคุมเพลิงสำเร็จเข้า LINE แล้ว',
              description: `แจ้งประชาชนทราบว่า ${target.buildingName} ปลอดภัยแล้ว`,
              variant: 'success',
            });
          } else {
            pushToast({
              title: 'ส่งแจ้งเตือน LINE (ควบคุมเพลิงสำเร็จ) ไม่สำเร็จ',
              description: res.error || 'กรุณาตรวจสอบการเชื่อมต่อ LINE API',
              variant: 'error',
            });
          }
        });
        return;
      }

      pushToast({
        title: `อัปเดตสถานะ ${id}`,
        description: `สถานะปัจจุบัน: ${statusLabels[status]}`,
        variant: status === 'RESOLVED' ? 'success' : 'info',
      });
    },
    [pushToast]
  );

  const updateIncidentSeverity = useCallback(
    (id: string, severity: FireSeverity) => {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === id
            ? { ...inc, severity, updatedAt: new Date().toISOString() }
            : inc
        )
      );
      pushToast({
        title: `ปรับระดับความรุนแรง ${id}`,
        description: `เปลี่ยนระดับความรุนแรงเป็น ${severity}`,
        variant: 'warning',
      });
    },
    [pushToast]
  );

  const activeIncidents = incidents.filter((inc) => inc.status !== 'RESOLVED');
  const selectedIncident =
    incidents.find((inc) => inc.id === selectedIncidentId) ??
    activeIncidents[0] ??
    incidents[0] ??
    null;

  // เชื่อมต่อ Firebase Real-time Sensor Listener และสร้าง Incident อัตโนมัติเมื่อค่าเกินเกณฑ์
  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setFirebaseStatus('unconfigured');
      return;
    }

    const unsubscribe = subscribeToSensors(
      (readings) => {
        setFirebaseStatus('connected');
        setSensorReadings((prev) => ({ ...prev, ...readings }));

        Object.values(readings).forEach((reading) => {
          const detectedSeverity = evaluateSensorSeverity(reading);
          if (!detectedSeverity) return;

          const alreadyActive = incidentsRef.current.some(
            (inc) =>
              inc.buildingId === reading.buildingId && inc.status !== 'RESOLVED'
          );
          if (alreadyActive) return;

          void reportFire(
            {
              buildingId: reading.buildingId,
              severity: detectedSeverity,
              description: `ตรวจพบค่าผิดปกติจาก Sensor อัตโนมัติ (อุณหภูมิ ${reading.temperature}°C, ควัน ${reading.smoke}${
                reading.flame ? ', พบเปลวไฟ!' : ''
              })`,
              reporterName: 'IoT Fire Sensor (Firebase)',
              reporterPhone: '-',
            },
            { skipLineNotify: true }
          );
        });
      },
      (err) => {
        console.warn('[Firebase Sensor Listener]', err.message);
      }
    );

    return () => unsubscribe();
  }, [reportFire]);

  return (
    <IncidentContext.Provider
      value={{
        role,
        setRole,
        buildings,
        incidents,
        activeIncidents,
        selectedIncident,
        selectedIncidentId,
        setSelectedIncidentId,
        reportFire,
        sendTestLineAlert,
        updateIncidentStatus,
        updateIncidentSeverity,
        toasts,
        dismissToast,
        pushToast,
        sensorReadings,
        firebaseStatus,
      }}
    >
      {children}
    </IncidentContext.Provider>
  );
};

export const useIncidents = (): IncidentContextValue => {
  const ctx = useContext(IncidentContext);
  if (!ctx) {
    throw new Error('useIncidents must be used within an IncidentProvider');
  }
  return ctx;
};
