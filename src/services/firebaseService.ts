import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getDatabase, onValue, ref } from 'firebase/database';
import { collection, getFirestore, onSnapshot } from 'firebase/firestore';
import type { FireSeverity, SensorReading } from '../types';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || undefined,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    (firebaseConfig.apiKey && firebaseConfig.projectId) ||
      firebaseConfig.databaseURL
  );
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) return null;
  if (getApps().length > 0) return getApps()[0];
  return initializeApp(firebaseConfig);
}

/**
 * ประเมินระดับความรุนแรงจากค่า Sensor จริง
 * คืนค่า null หากยังอยู่ในเกณฑ์ปกติ
 */
export function evaluateSensorSeverity(
  reading: SensorReading
): FireSeverity | null {
  if (reading.flame || reading.temperature >= 65 || reading.smoke >= 600) {
    return 'CRITICAL';
  }
  if (reading.temperature >= 50 || reading.smoke >= 350) {
    return 'MODERATE';
  }
  if (reading.smoke >= 200 || reading.temperature >= 42) {
    return 'LOW';
  }
  if (reading.active) {
    return reading.severity ?? 'MODERATE';
  }
  return null;
}

/**
 * เชื่อมต่อรับค่า Sensor แบบ Real-time จาก Firebase
 * รองรับทั้ง Realtime Database (เมื่อกำหนด VITE_FIREBASE_DATABASE_URL) และ Cloud Firestore (collection "sensors")
 */
export function subscribeToSensors(
  onData: (readings: Record<string, SensorReading>, source: 'rtdb' | 'firestore') => void,
  onError?: (err: Error) => void
): () => void {
  const app = getFirebaseApp();
  const unsubscribers: Array<() => void> = [];

  if (!app && firebaseConfig.databaseURL) {
    // Fallback REST polling เมื่อตั้งแค่ VITE_FIREBASE_DATABASE_URL
    const baseUrl = firebaseConfig.databaseURL.replace(/\/+$/, '');
    const poll = async () => {
      try {
        const res = await fetch(`${baseUrl}/sensors.json`);
        if (!res.ok) return;
        const val = (await res.json()) as Record<string, Partial<SensorReading>> | null;
        if (!val) return;
        const normalized: Record<string, SensorReading> = {};
        Object.entries(val).forEach(([buildingId, item]) => {
          normalized[buildingId] = {
            buildingId,
            temperature: Number(item?.temperature ?? 0),
            smoke: Number(item?.smoke ?? 0),
            flame: Boolean(item?.flame ?? false),
            active: Boolean(item?.active ?? false),
            severity: item?.severity ?? null,
            updatedAt: Number(item?.updatedAt ?? Date.now()),
          };
        });
        onData(normalized, 'rtdb');
      } catch (err) {
        onError?.(err instanceof Error ? err : new Error('RTDB polling error'));
      }
    };
    void poll();
    const timer = window.setInterval(poll, 3000);
    return () => window.clearInterval(timer);
  }

  if (!app) return () => {};

  // 1) Realtime Database listener (ถ้าตั้งค่า VITE_FIREBASE_DATABASE_URL ไว้)
  if (firebaseConfig.databaseURL) {
    try {
      const db = getDatabase(app);
      const sensorsRef = ref(db, 'sensors');
      const unsub = onValue(
        sensorsRef,
        (snapshot) => {
          const val = snapshot.val() as Record<string, Partial<SensorReading>> | null;
          if (!val) return;
          const normalized: Record<string, SensorReading> = {};
          Object.entries(val).forEach(([buildingId, item]) => {
            normalized[buildingId] = {
              buildingId,
              temperature: Number(item?.temperature ?? 0),
              smoke: Number(item?.smoke ?? 0),
              flame: Boolean(item?.flame ?? false),
              active: Boolean(item?.active ?? false),
              severity: item?.severity ?? null,
              updatedAt: Number(item?.updatedAt ?? Date.now()),
            };
          });
          onData(normalized, 'rtdb');
        },
        (err) => onError?.(err)
      );
      unsubscribers.push(unsub);
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error('RTDB connection error'));
    }
  }

  // 2) Cloud Firestore listener (collection: "sensors", documentId: buildingId)
  try {
    const firestore = getFirestore(app);
    const sensorsCol = collection(firestore, 'sensors');
    const unsubFs = onSnapshot(
      sensorsCol,
      (snapshot) => {
        if (snapshot.empty) return;
        const normalized: Record<string, SensorReading> = {};
        snapshot.forEach((doc) => {
          const d = doc.data();
          normalized[doc.id] = {
            buildingId: doc.id,
            temperature: Number(d.temperature ?? 0),
            smoke: Number(d.smoke ?? 0),
            flame: Boolean(d.flame ?? false),
            updatedAt: Number(d.updatedAt ?? Date.now()),
          };
        });
        onData(normalized, 'firestore');
      },
      (err) => onError?.(err)
    );
    unsubscribers.push(unsubFs);
  } catch (err) {
    onError?.(err instanceof Error ? err : new Error('Firestore connection error'));
  }

  return () => {
    unsubscribers.forEach((fn) => fn());
  };
}
