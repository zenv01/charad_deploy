import React from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Flame,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useIncidents } from '../../context/IncidentContext';
import { CityMapContainer } from '../map/CityMapContainer';
import { EtaTrafficCard } from '../dashboard/EtaTrafficCard';

interface FirefighterViewProps {
  isDark: boolean;
}

const TRAFFIC_LABEL = {
  LOW: 'การจราจรคล่องตัว (3–5 นาที)',
  MODERATE: 'การจราจรหนาแน่นปานกลาง (6–10 นาที)',
  HEAVY: 'การจราจรติดขัดหนัก (12–18 นาที)',
};

export const FirefighterView: React.FC<FirefighterViewProps> = ({ isDark }) => {
  const {
    activeIncidents,
    selectedIncident,
    updateIncidentStatus,
    setSelectedIncidentId,
  } = useIncidents();

  const urgentIncident =
    selectedIncident && selectedIncident.status !== 'RESOLVED'
      ? selectedIncident
      : activeIncidents[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-light-outline-variant bg-light-surface-container-low px-5 py-4 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container">
            <Truck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
              ศูนย์ปฏิบัติการหน่วยดับเพลิง (Firefighter Unit)
            </h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              รับแจ้งเตือนเหตุเพลิงไหม้ ตรวจสอบเส้นทาง และอัปเดตสถานะการปฏิบัติงานแบบ Real-time
            </p>
          </div>
        </div>
      </div>

      {/* Red Alert Banner when active fire exists */}
      {urgentIncident ? (
        <div
          role="alert"
          className="rounded-xl border-2 border-light-error bg-light-error-container/75 p-5 shadow-lg dark:border-dark-error dark:bg-dark-error-container/60"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-error text-light-on-error animate-pulse dark:bg-dark-error dark:text-dark-on-error">
                <AlertOctagon className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-light-error px-2 py-0.5 font-mono text-xs font-bold text-light-on-error dark:bg-dark-error dark:text-dark-on-error">
                    FIRE ALERT • {urgentIncident.id}
                  </span>
                  <span className="text-xs font-semibold text-light-on-error-container dark:text-dark-on-error-container">
                    ความรุนแรง: {urgentIncident.severity}
                  </span>
                </div>
                <h2 className="mt-1.5 font-headline text-xl font-bold text-light-on-error-container dark:text-dark-on-error-container">
                  🔥 แจ้งเหตุเพลิงไหม้ที่: {urgentIncident.buildingName}
                </h2>
                <p className="mt-1 text-sm text-light-on-error-container/90 dark:text-dark-on-error-container/90">
                  รายละเอียด: {urgentIncident.description}
                </p>
                <p className="mt-1.5 text-xs font-semibold text-light-on-error-container dark:text-dark-on-error-container">
                  สภาพการจราจร: {TRAFFIC_LABEL[urgentIncident.trafficStatus]} • ระยะทาง{' '}
                  {urgentIncident.distanceKm} กม.
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedIncidentId(urgentIncident.id);
                  updateIncidentStatus(urgentIncident.id, 'ACKNOWLEDGED');
                }}
                disabled={
                  urgentIncident.status === 'ACKNOWLEDGED' ||
                  urgentIncident.status === 'EN_ROUTE'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-light-outline bg-light-surface-container-lowest px-4 py-2.5 text-xs font-bold text-light-on-surface transition-opacity hover:opacity-90 disabled:opacity-50 dark:border-dark-outline dark:bg-dark-surface-container-lowest dark:text-dark-on-surface"
              >
                <Flame className="h-4 w-4 text-light-warning dark:text-dark-warning" />
                รับทราบเหตุ (Acknowledge)
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedIncidentId(urgentIncident.id);
                  updateIncidentStatus(urgentIncident.id, 'EN_ROUTE');
                }}
                disabled={urgentIncident.status === 'EN_ROUTE'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-light-secondary-container px-4 py-2.5 text-xs font-bold text-light-on-secondary-container shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-dark-secondary-container dark:text-dark-on-secondary-container"
              >
                🚒 กำลังเดินทางไปที่เกิดเหตุ (En Route)
              </button>

              <button
                type="button"
                onClick={() =>
                  updateIncidentStatus(urgentIncident.id, 'RESOLVED')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-light-safe-container px-4 py-2.5 text-xs font-bold text-light-on-safe-container shadow-sm transition-opacity hover:opacity-90 dark:bg-dark-safe-container dark:text-dark-on-safe-container"
              >
                <CheckCircle2 className="h-4 w-4" />
                ✅ ควบคุมเพลิงสำเร็จ (Resolved)
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-light-safe/50 bg-light-safe-container/30 p-5 dark:border-dark-safe/50 dark:bg-dark-safe-container/30">
          <ShieldCheck className="h-6 w-6 text-light-safe dark:text-dark-safe" />
          <div>
            <h2 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
              ไม่มีเหตุเพลิงไหม้ที่ต้องปฏิบัติการในขณะนี้
            </h2>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              หน่วยดับเพลิงพร้อมสแตนด์บายอยู่ที่สถานีดับเพลิงกลาง
            </p>
          </div>
        </div>
      )}

      {/* Map + ETA */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <CityMapContainer isDark={isDark} />
        </div>
        <div className="space-y-6 lg:col-span-4">
          <EtaTrafficCard />

          {/* Active Queue - แสดงทุกจุดที่กำลังเกิดเหตุ ให้เลือก/สั่งกำลังเดินทาง/ปิดเคสแยกทีละตึกได้ */}
          {activeIncidents.length > 0 && (
            <div className="rounded-xl border border-light-outline-variant bg-light-surface-container p-4 dark:border-dark-outline-variant dark:bg-dark-surface-container">
              <h3 className="font-title text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                จุดเกิดเหตุที่กำลังปฏิบัติการ ({activeIncidents.length})
              </h3>
              <p className="mt-0.5 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                คลิกเลือกอาคารเพื่อดูเส้นทาง หรือสั่งกำลังเดินทาง/ปิดเคสแยกทีละจุด
              </p>
              <div className="mt-3 space-y-2.5">
                {activeIncidents.map((inc) => {
                  const isFocused = urgentIncident?.id === inc.id;
                  const isEnRoute = inc.status === 'EN_ROUTE';
                  return (
                    <div
                      key={inc.id}
                      onClick={() => setSelectedIncidentId(inc.id)}
                      className={`cursor-pointer rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                        isFocused
                          ? 'border-light-primary bg-light-primary-container/25 dark:border-dark-primary dark:bg-dark-primary-container/25'
                          : 'border-light-outline-variant/60 bg-light-surface-container-low hover:border-light-outline dark:border-dark-outline-variant/60 dark:bg-dark-surface-container-low'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                            {isFocused ? '📍 ' : ''}
                            {inc.buildingName}
                          </div>
                          <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {inc.id} • {inc.severity} • {inc.status}
                          </div>
                        </div>
                      </div>
                      <div
                        className="mt-2 flex flex-wrap gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={isEnRoute}
                          onClick={() => {
                            setSelectedIncidentId(inc.id);
                            updateIncidentStatus(inc.id, 'EN_ROUTE');
                          }}
                          className="rounded-md bg-light-secondary-container px-2.5 py-1 text-[11px] font-semibold text-light-on-secondary-container transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-dark-secondary-container dark:text-dark-on-secondary-container"
                        >
                          {isEnRoute ? '🚒 กำลังเดินทางแล้ว' : '🚒 กำลังเดินทาง'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateIncidentStatus(inc.id, 'RESOLVED')}
                          className="rounded-md bg-light-safe-container px-2.5 py-1 text-[11px] font-semibold text-light-on-safe-container transition-opacity hover:opacity-90 dark:bg-dark-safe-container dark:text-dark-on-safe-container"
                        >
                          ✅ ควบคุมเพลิงสำเร็จ
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
