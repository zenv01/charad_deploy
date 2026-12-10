import React from 'react';
import { Activity, AlertTriangle, Flame, Thermometer, Wind } from 'lucide-react';
import { useIncidents } from '../../context/IncidentContext';
import { evaluateSensorSeverity } from '../../services/firebaseService';

export const SensorTelemetryCard: React.FC = () => {
  const { buildings, sensorReadings, firebaseStatus } = useIncidents();
  const monitoredBuildings = buildings.filter((b) => b.type !== 'FIRE_STATION');
  const readingsList = monitoredBuildings.map((b) => {
    const reading = sensorReadings[b.id];
    const severity = reading ? evaluateSensorSeverity(reading) : null;
    return { building: b, reading, severity };
  });

  const hasLiveData = readingsList.some((item) => Boolean(item.reading));

  return (
    <div className="rounded-xl border border-light-outline-variant bg-light-surface-container p-5 dark:border-dark-outline-variant dark:bg-dark-surface-container">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-light-primary dark:text-dark-primary" />
          <h3 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
            ค่า Sensor แบบ Real-time (Firebase)
          </h3>
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            firebaseStatus === 'connected'
              ? 'bg-light-safe-container text-light-on-safe-container dark:bg-dark-safe-container dark:text-dark-on-safe-container'
              : firebaseStatus === 'standby'
              ? 'bg-light-surface-container-high text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
              : 'bg-light-warning-container text-light-on-warning-container dark:bg-dark-warning-container dark:text-dark-on-warning-container'
          }`}
        >
          {firebaseStatus === 'connected'
            ? '● รับข้อมูลสดจาก Firebase'
            : firebaseStatus === 'standby'
            ? '○ เชื่อมต่อแล้ว (รอข้อมูล Sensor)'
            : '✕ ยังไม่พบค่า Firebase'}
        </span>
      </div>

      {firebaseStatus === 'unconfigured' ? (
        <p className="mt-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          ยังไม่ได้ตั้งค่า <span className="font-mono">VITE_FIREBASE_*</span> ใน Environment
          Variables (Production) หรือยังไม่ได้ Redeploy หลังเพิ่มค่า
        </p>
      ) : !hasLiveData ? (
        <p className="mt-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          ระบบเชื่อมต่อ Firebase แล้ว กำลังรอข้อมูลจากบอร์ด Sensor ที่โหนด{' '}
          <span className="font-mono">/sensors</span>
        </p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {readingsList.map(({ building, reading, severity }) => (
            <div
              key={building.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                severity === 'CRITICAL'
                  ? 'border-red-500/70 bg-red-500/10'
                  : severity === 'MODERATE'
                  ? 'border-orange-500/70 bg-orange-500/10'
                  : severity === 'LOW'
                  ? 'border-amber-500/60 bg-amber-500/10'
                  : 'border-light-outline-variant/60 bg-light-surface-container-low dark:border-dark-outline-variant/60 dark:bg-dark-surface-container-low'
              }`}
            >
              <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                {building.name}
              </span>
              {reading ? (
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <Thermometer className="h-3.5 w-3.5 text-orange-400" />
                    {reading.temperature.toFixed(1)}°C
                  </span>
                  <span className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <Wind className="h-3.5 w-3.5 text-sky-400" />
                    {reading.smoke}
                  </span>
                  {severity ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[10px] font-bold ${
                        severity === 'CRITICAL'
                          ? 'bg-red-600 text-white'
                          : severity === 'MODERATE'
                          ? 'bg-orange-500 text-white'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {reading.flame ? (
                        <Flame className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {severity === 'CRITICAL'
                        ? 'วิกฤต (CRITICAL)'
                        : severity === 'MODERATE'
                        ? 'มีความเสี่ยง (MODERATE)'
                        : 'เฝ้าระวัง (LOW)'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-light-safe dark:text-dark-safe">
                      <Flame className="h-3.5 w-3.5" />
                      ปกติ
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ไม่มีสัญญาณ
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
