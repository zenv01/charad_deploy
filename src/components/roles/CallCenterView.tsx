import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Headphones,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useIncidents } from '../../context/IncidentContext';
import { evaluateSensorSeverity } from '../../services/firebaseService';
import type { FireSeverity, IncidentStatus } from '../../types';
import { SensorTelemetryCard } from '../dashboard/SensorTelemetryCard';
import { CityMapContainer } from '../map/CityMapContainer';

interface CallCenterViewProps {
  isDark: boolean;
}

const STATUS_DISPLAY: Record<
  IncidentStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: 'รอรับเรื่อง',
    badgeClass:
      'bg-light-warning-container text-light-on-warning-container dark:bg-dark-warning-container dark:text-dark-on-warning-container',
  },
  DISPATCHED: {
    label: 'กำลังส่งเจ้าหน้าที่ (ส่งต่อแล้ว)',
    badgeClass:
      'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container',
  },
  ACKNOWLEDGED: {
    label: 'หน่วยดับเพลิงรับทราบเหตุ',
    badgeClass:
      'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container',
  },
  EN_ROUTE: {
    label: 'กำลังส่งเจ้าหน้าที่ (รถกำลังเดินทาง)',
    badgeClass:
      'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container',
  },
  RESOLVED: {
    label: 'ควบคุมเพลิงได้แล้ว',
    badgeClass:
      'bg-light-safe-container text-light-on-safe-container dark:bg-dark-safe-container dark:text-dark-on-safe-container',
  },
};

export const CallCenterView: React.FC<CallCenterViewProps> = ({ isDark }) => {
  const {
    buildings,
    incidents,
    sensorReadings,
    sendTestLineAlert,
    updateIncidentStatus,
    updateIncidentSeverity,
    setSelectedIncidentId,
  } = useIncidents();
  const [isTestingLine, setIsTestingLine] = useState(false);

  const sensorRiskAlerts = Object.values(sensorReadings)
    .map((reading) => {
      const severity = evaluateSensorSeverity(reading);
      if (!severity) return null;
      const building = buildings.find((b) => b.id === reading.buildingId);
      return {
        reading,
        severity,
        buildingName: building?.name ?? reading.buildingId,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const handleTestLine = async () => {
    setIsTestingLine(true);
    try {
      await sendTestLineAlert();
    } finally {
      setIsTestingLine(false);
    }
  };

  const sortedIncidents = [...incidents].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const pendingCount = incidents.filter((i) => i.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-light-outline-variant bg-light-surface-container-low px-5 py-4 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container">
            <Headphones className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
              ศูนย์รับแจ้งเหตุและสั่งการ (Call Center)
            </h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ตรวจสอบข้อมูลแจ้งเหตุ ประเมินระดับความรุนแรง และส่งต่อให้หน่วยดับเพลิง
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleTestLine}
            disabled={isTestingLine}
            className="inline-flex items-center gap-2 rounded-lg bg-[#06C755] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <BellRing className="h-4 w-4" />
            {isTestingLine ? 'กำลังส่งทดสอบ LINE...' : 'ทดสอบส่งแจ้งเตือน LINE (Test LINE Alert)'}
          </button>
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container px-3.5 py-2 text-xs dark:border-dark-outline-variant dark:bg-dark-surface-container">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              รอรับเรื่อง:{' '}
            </span>
            <span className="font-mono text-sm font-bold text-light-warning dark:text-dark-warning">
              {pendingCount}
            </span>
          </div>
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container px-3.5 py-2 text-xs dark:border-dark-outline-variant dark:bg-dark-surface-container">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              เหตุการณ์ทั้งหมด:{' '}
            </span>
            <span className="font-mono text-sm font-bold text-light-on-surface dark:text-dark-on-surface">
              {incidents.length}
            </span>
          </div>
        </div>
      </div>

      {/* IoT Sensor Risk Alert Banner */}
      {sensorRiskAlerts.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border-2 border-orange-500 bg-orange-500/15 p-4 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-orange-700 dark:text-orange-300">
              <AlertTriangle className="h-5 w-5 animate-pulse" />
              <h2 className="font-title text-sm font-bold">
                แจ้งเตือนด่วน: ตรวจพบความเสี่ยงจาก IoT Sensor ({sensorRiskAlerts.length} อาคาร)
              </h2>
            </div>
            <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ระบบสร้างเคสรอรับเรื่องให้อัตโนมัติแล้ว
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {sensorRiskAlerts.map(({ reading, severity, buildingName }) => (
              <div
                key={reading.buildingId}
                className="flex items-center justify-between rounded-lg border border-orange-500/40 bg-light-surface-container-lowest/90 px-3 py-2 text-xs dark:bg-dark-surface-container-lowest/90"
              >
                <div>
                  <span className="font-bold text-light-on-surface dark:text-dark-on-surface">
                    {buildingName}
                  </span>
                  <div className="mt-0.5 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    อุณหภูมิ {reading.temperature.toFixed(1)}°C • ควัน {reading.smoke} •{' '}
                    {reading.flame ? '🔥 พบเปลวไฟ!' : 'ไม่พบเปลวไฟ'}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    severity === 'CRITICAL'
                      ? 'bg-red-600 text-white'
                      : severity === 'MODERATE'
                      ? 'bg-orange-500 text-white'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {severity}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Incidents Table */}
      <div className="overflow-hidden rounded-xl border border-light-outline-variant bg-light-surface-container dark:border-dark-outline-variant dark:bg-dark-surface-container">
        <div className="border-b border-light-outline-variant bg-light-surface-container-low px-5 py-3.5 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
          <h2 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
            รายการแจ้งเหตุทั้งหมด (เรียงตามเวลาล่าสุด)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-light-surface-container-high text-xs font-semibold text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant">
              <tr>
                <th className="px-4 py-3">รหัสเหตุการณ์</th>
                <th className="px-4 py-3">วัน-เวลาที่แจ้ง</th>
                <th className="px-4 py-3">สถานที่เกิดเหตุ</th>
                <th className="px-4 py-3">ระดับความรุนแรง</th>
                <th className="px-4 py-3">รายละเอียด & ผู้แจ้ง</th>
                <th className="px-4 py-3">สถานะปัจจุบัน</th>
                <th className="px-4 py-3 text-right">การดำเนินการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {sortedIncidents.map((inc) => {
                const statusInfo = STATUS_DISPLAY[inc.status];
                const formattedTime = new Date(inc.createdAt).toLocaleString(
                  'th-TH',
                  {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }
                );

                return (
                  <tr
                    key={inc.id}
                    onClick={() => setSelectedIncidentId(inc.id)}
                    className="cursor-pointer transition-colors hover:bg-light-surface-container-highest/50 dark:hover:bg-dark-surface-container-highest/50"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-light-primary dark:text-dark-primary">
                      {inc.id}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-light-on-surface-variant tabular-nums dark:text-dark-on-surface-variant">
                      {formattedTime}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {inc.buildingName}
                    </td>
                    <td
                      className="px-4 py-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={inc.severity}
                        disabled={inc.status === 'RESOLVED'}
                        onChange={(e) =>
                          updateIncidentSeverity(
                            inc.id,
                            e.target.value as FireSeverity
                          )
                        }
                        aria-label={`แก้ไขระดับความรุนแรงของ ${inc.id}`}
                        className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1 text-xs font-semibold text-light-on-surface focus:border-light-primary focus:outline-none disabled:opacity-60 dark:border-dark-outline-variant dark:bg-dark-surface-container-lowest dark:text-dark-on-surface"
                      >
                        <option value="LOW">🟢 ต่ำ (LOW)</option>
                        <option value="MODERATE">🟡 ปานกลาง (MODERATE)</option>
                        <option value="CRITICAL">🔴 รุนแรง (CRITICAL)</option>
                      </select>
                    </td>
                    <td className="max-w-xs px-4 py-3.5">
                      <div className="truncate text-xs text-light-on-surface dark:text-dark-on-surface">
                        {inc.description}
                      </div>
                      <div className="mt-0.5 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        ผู้แจ้ง: {inc.reporterName || '-'} ({inc.reporterPhone || '-'})
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                      >
                        {statusInfo.label}
                      </span>
                    </td>
                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {inc.status === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateIncidentStatus(inc.id, 'DISPATCHED')
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-light-primary-container px-3 py-1.5 text-xs font-semibold text-light-on-primary-container shadow-sm transition-opacity hover:opacity-90 dark:bg-dark-primary-container dark:text-dark-on-primary-container"
                        >
                          <Send className="h-3.5 w-3.5" />
                          ยืนยันข้อมูลและส่งต่อให้หน่วยดับเพลิง
                        </button>
                      ) : inc.status === 'RESOLVED' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-light-safe dark:text-dark-safe">
                          <CheckCircle2 className="h-4 w-4" />
                          ปิดเคสแล้ว
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          ส่งต่อแล้ว
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Sensor Telemetry & Map Reference */}
      <SensorTelemetryCard />
      <CityMapContainer isDark={isDark} />
    </div>
  );
};
