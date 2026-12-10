import React from 'react';
import {
  Flame,
  Headphones,
  Moon,
  ShieldCheck,
  Sun,
  Truck,
  User,
} from 'lucide-react';
import { useIncidents } from '../../context/IncidentContext';
import { evaluateSensorSeverity } from '../../services/firebaseService';
import type { UserRole } from '../../types';

interface NavbarProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

const ROLES: { id: UserRole; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  {
    id: 'CITIZEN',
    label: 'ประชาชน / ผู้ใช้ทั่วไป',
    shortLabel: 'Citizen',
    icon: <User className="h-4 w-4" />,
  },
  {
    id: 'CALL_CENTER',
    label: 'เจ้าหน้าที่ศูนย์รับแจ้งเหตุ',
    shortLabel: 'Call Center',
    icon: <Headphones className="h-4 w-4" />,
  },
  {
    id: 'FIREFIGHTER',
    label: 'พนักงานดับเพลิง',
    shortLabel: 'Firefighter',
    icon: <Truck className="h-4 w-4" />,
  },
];

export const Navbar: React.FC<NavbarProps> = ({ isDark, onToggleTheme }) => {
  const { role, setRole, activeIncidents, sensorReadings } = useIncidents();
  const pendingCount = activeIncidents.filter((i) => i.status === 'PENDING').length;
  const sensorRiskCount = Object.values(sensorReadings).filter(
    (r) => evaluateSensorSeverity(r) !== null
  ).length;
  const callCenterAlertCount = Math.max(pendingCount, sensorRiskCount);

  return (
    <header className="sticky top-0 z-40 border-b border-light-outline-variant bg-light-surface-container-low/95 backdrop-blur dark:border-dark-outline-variant dark:bg-dark-surface-container-low/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-light-primary-container text-light-on-primary-container shadow-sm dark:bg-dark-primary-container dark:text-dark-on-primary-container">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface">
                Charad
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container px-2 py-0.5 text-[10px] font-semibold text-light-on-surface-variant dark:border-dark-outline-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant">
                {activeIncidents.length > 0 ? (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-ping" />
                    {activeIncidents.length} เหตุที่กำลังดำเนินการ
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3 w-3 text-light-safe dark:text-dark-safe" />
                    ระบบปกติ
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ระบบแจ้งเตือนและเฝ้าระวังอัคคีภัยอัจฉริยะ
            </p>
          </div>
        </div>

        {/* Right Controls: Role Switcher + Theme Toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Role Switcher */}
          <div
            className="inline-flex rounded-xl border border-light-outline-variant bg-light-surface-container-high p-1 dark:border-dark-outline-variant dark:bg-dark-surface-container-high"
            role="tablist"
            aria-label="สลับบทบาทผู้ใช้งาน"
          >
            {ROLES.map((r) => {
              const isActive = role === r.id;
              const badgeCount =
                r.id === 'CALL_CENTER'
                  ? callCenterAlertCount
                  : r.id === 'FIREFIGHTER'
                  ? activeIncidents.length
                  : 0;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setRole(r.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-light-primary-container text-light-on-primary-container shadow-sm dark:bg-dark-primary-container dark:text-dark-on-primary-container'
                      : 'text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface'
                  }`}
                >
                  {r.icon}
                  <span className="hidden md:inline">{r.label}</span>
                  <span className="md:hidden">{r.shortLabel}</span>
                  {badgeCount > 0 && (
                    <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white animate-pulse">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'สลับเป็นโหมดสว่าง (Daylight View)' : 'สลับเป็นโหมดมืด (Command Center)'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-light-outline-variant bg-light-surface-container-high text-light-on-surface transition-colors hover:bg-light-surface-container-highest dark:border-dark-outline-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface dark:hover:bg-dark-surface-container-highest"
            aria-label="สลับโหมดมืด/สว่าง"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-blue-700" />}
          </button>
        </div>
      </div>
    </header>
  );
};
