import React from 'react';
import type { Building, Incident } from '../../types';
import {
  FIRE_STATION_ID,
  MAP_2D_HEIGHT,
  MAP_2D_WIDTH,
  MOCK_ROADS,
} from '../../data/mockCityData';

interface City2DViewProps {
  buildings: Building[];
  activeIncidents: Incident[];
  selectedIncident: Incident | null;
  onSelectBuilding?: (buildingId: string) => void;
  isDark: boolean;
}

export const City2DView: React.FC<City2DViewProps> = ({
  buildings,
  activeIncidents,
  selectedIncident,
  onSelectBuilding,
  isDark,
}) => {
  const activeRouteRoad =
    selectedIncident && selectedIncident.status !== 'RESOLVED'
      ? MOCK_ROADS.find(
          (r) =>
            r.fromBuildingId === FIRE_STATION_ID &&
            r.toBuildingId === selectedIncident.buildingId
        )
      : undefined;

  // ถ้ายังไม่ได้เลือกเหตุการณ์ แต่มีเหตุไฟไหม้ที่กำลังทำงานอยู่ ให้แสดงเส้นทางไปยังเหตุล่าสุดด้วย
  const fallbackBurningIncident = !activeRouteRoad
    ? activeIncidents.find((i) => i.status !== 'RESOLVED')
    : undefined;

  const displayedRouteRoad =
    activeRouteRoad ??
    (fallbackBurningIncident
      ? MOCK_ROADS.find(
          (r) =>
            r.fromBuildingId === FIRE_STATION_ID &&
            r.toBuildingId === fallbackBurningIncident.buildingId
        )
      : undefined);

  const enRouteRoads = activeIncidents
    .filter((i) => i.status === 'EN_ROUTE')
    .map((inc) =>
      MOCK_ROADS.find(
        (r) =>
          r.fromBuildingId === FIRE_STATION_ID &&
          r.toBuildingId === inc.buildingId
      )
    )
    .filter((road): road is NonNullable<typeof road> => Boolean(road));

  const routePathD = (points: { x: number; y: number }[]) =>
    points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <div
      className={`relative flex h-full w-full min-h-[380px] items-center justify-center overflow-hidden ${
        isDark ? 'bg-[#071426]' : 'bg-[#E8F0FE]'
      }`}
    >
      <svg
        viewBox={`0 0 ${MAP_2D_WIDTH} ${MAP_2D_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full select-none"
        role="img"
        aria-label="แผนที่เมืองจำลอง 2 มิติ มุมมองด้านบน"
      >
        {/* ภาพแผนผังเมืองฐาน (city-map.jpg) */}
        <image
          href="/images/city-map.jpg"
          x={0}
          y={0}
          width={MAP_2D_WIDTH}
          height={MAP_2D_HEIGHT}
          preserveAspectRatio="none"
        />

        {/* เลเยอร์ปรับโทนมืดเล็กน้อยใน Dark Mode เพื่อให้เส้นทางและป้ายเด่นขึ้น */}
        {isDark && (
          <rect
            x={0}
            y={0}
            width={MAP_2D_WIDTH}
            height={MAP_2D_HEIGHT}
            fill="#020B18"
            fillOpacity={0.22}
          />
        )}

        {/* เส้นประสีส้มจากสถานีดับเพลิงกลาง (BLD-01) ตามแนวถนนไปยังตึกที่เกิดเหตุ */}
        {displayedRouteRoad && (
          <>
            <path
              d={routePathD(displayedRouteRoad.points2D)}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="10"
              strokeOpacity="0.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={routePathD(displayedRouteRoad.points2D)}
              fill="none"
              stroke="#F66018"
              strokeWidth="6"
              strokeDasharray="14 10"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-pulse"
            />
          </>
        )}

        {/* รถดับเพลิงเคลื่อนที่ตามเส้นทางเมื่อสถานะเป็น EN_ROUTE (รองรับหลายคันพร้อมกัน) */}
        {enRouteRoads.map((road) => (
          <g key={`truck-${road.id}`}>
            <circle r="14" fill="#2563EB" stroke="#FFFFFF" strokeWidth="3">
              <animateMotion
                dur="4s"
                repeatCount="indefinite"
                path={routePathD(road.points2D)}
              />
            </circle>
            <text
              textAnchor="middle"
              dy="5"
              fontSize="14"
              fill="#FFFFFF"
            >
              🚒
              <animateMotion
                dur="4s"
                repeatCount="indefinite"
                path={routePathD(road.points2D)}
              />
            </text>
          </g>
        ))}

        {/* กล่องโปร่งแสงทับตำแหน่งบล็อกสีน้ำเงินของอาคารทั้ง 7 หลัง */}
        {buildings.map((bld) => {
          const incident = activeIncidents.find((i) => i.buildingId === bld.id);
          const isBurning = Boolean(incident && incident.status !== 'RESOLVED');
          const isSelected = selectedIncident?.buildingId === bld.id;
          const isFireStation = bld.type === 'FIRE_STATION';

          const [bw, bh] = bld.size2D;
          const x = bld.position2D.x - bw / 2;
          const y = bld.position2D.y - bh / 2;

          const fillColor = isBurning
            ? '#EF4444'
            : isFireStation
            ? '#1D4ED8'
            : '#3B82F6';
          const fillOpacity = isBurning ? 0.58 : isFireStation ? 0.25 : 0.16;

          const strokeColor = isBurning
            ? '#FCA5A5'
            : isSelected
            ? '#F97316'
            : isFireStation
            ? '#93C5FD'
            : '#60A5FA';

          // คำนวณความกว้างป้ายชื่อ (Badge) ให้พอดีกับชื่อตึก
          const shortLabel = bld.name.replace(/\s*\(.*?\)\s*/g, '').trim();
          const badgeText = isBurning
            ? `🔥 ${shortLabel}`
            : isFireStation
            ? `🚒 ${shortLabel}`
            : shortLabel;
          const badgeWidth = Math.max(88, badgeText.length * 7.2 + 20);

          return (
            <g
              key={bld.id}
              onClick={() => onSelectBuilding?.(bld.id)}
              className="cursor-pointer transition-opacity hover:opacity-95"
            >
              {/* วงคลื่นเตือนภัยเมื่อเกิดไฟไหม้ */}
              {isBurning && (
                <circle
                  cx={bld.position2D.x}
                  cy={bld.position2D.y}
                  r={Math.max(bw, bh) * 0.65}
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth="3.5"
                  opacity="0.85"
                >
                  <animate
                    attributeName="r"
                    from={Math.max(bw, bh) * 0.45}
                    to={Math.max(bw, bh) * 0.95}
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    from="0.9"
                    to="0"
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}

              {/* กล่องสี่เหลี่ยมโปร่งแสงทับตำแหน่งตึก */}
              <rect
                x={x}
                y={y}
                width={bw}
                height={bh}
                rx="6"
                fill={fillColor}
                fillOpacity={fillOpacity}
                stroke={strokeColor}
                strokeWidth={isBurning || isSelected ? 3.5 : 2}
                className={isBurning ? 'animate-pulse' : undefined}
              />

              {/* ป้ายชื่อตึก (Badge) กึ่งกลางตึก */}
              <g
                transform={`translate(${bld.position2D.x}, ${bld.position2D.y})`}
              >
                <rect
                  x={-badgeWidth / 2}
                  y={-13}
                  width={badgeWidth}
                  height={26}
                  rx={13}
                  fill={
                    isBurning
                      ? '#991B1B'
                      : isFireStation
                      ? '#1E3A8A'
                      : 'rgba(15, 23, 42, 0.86)'
                  }
                  stroke={
                    isBurning
                      ? '#FCA5A5'
                      : isFireStation
                      ? '#93C5FD'
                      : 'rgba(148, 163, 184, 0.7)'
                  }
                  strokeWidth={1.5}
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  {badgeText}
                </text>
              </g>

              {/* ป้ายจุดรวมพลเมื่อเกิดเหตุระดับ CRITICAL */}
              {isBurning && incident?.severity === 'CRITICAL' && (
                <g transform={`translate(${bld.position2D.x}, ${y - 16})`}>
                  <rect
                    x="-62"
                    y="-11"
                    width="124"
                    height="22"
                    rx="11"
                    fill="#006E2D"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#FFFFFF"
                  >
                    จุดรวมพลปลอดภัย
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-light-outline-variant/60 bg-light-surface-container-low/90 px-2.5 py-1 text-[11px] font-medium text-light-on-surface-variant backdrop-blur dark:border-dark-outline-variant/60 dark:bg-dark-surface-container-low/90 dark:text-dark-on-surface-variant">
        มุมมองผังเมือง 2D (Top-Down) • เส้นประสีส้มแสดงเส้นทางรถดับเพลิงจากสถานีกลาง (BLD-01)
      </div>
    </div>
  );
};
