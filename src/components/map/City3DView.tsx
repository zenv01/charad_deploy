import React, { Suspense, useMemo, useRef, type ComponentRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Edges, Html, OrbitControls, useTexture } from '@react-three/drei';
import { RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import type { Building, FireSeverity, Incident, RoadSegment } from '../../types';
import {
  FIRE_STATION_ID,
  MAP_3D_DEPTH,
  MAP_3D_WIDTH,
  MOCK_ROADS,
} from '../../data/mockCityData';

interface City3DViewProps {
  buildings: Building[];
  activeIncidents: Incident[];
  selectedIncident: Incident | null;
  onSelectBuilding?: (buildingId: string) => void;
  isDark: boolean;
}

const INITIAL_CAMERA_POS: [number, number, number] = [0, 18, 18];
const INITIAL_CAMERA_TARGET: [number, number, number] = [0, 0, 0];

/**
 * พื้นแผนที่ขนาด 30 x 20 หน่วย พร้อม Texture จาก public/images/city-map.jpg
 */
const TexturedGroundPlane: React.FC = () => {
  const texture = useTexture('/images/city-map.jpg', (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
  });

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow
    >
      <planeGeometry args={[MAP_3D_WIDTH, MAP_3D_DEPTH]} />
      <meshStandardMaterial map={texture} roughness={0.92} metalness={0.02} />
    </mesh>
  );
};

/**
 * วงแหวนเตือนภัย (Pulse Ring) รอบฐานตึกเมื่อเกิดไฟไหม้
 */
const FirePulseRing: React.FC<{ radius: number }> = ({ radius }) => {
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!ringRef.current) return;
    const cycle = (clock.getElapsedTime() * 0.9) % 1;
    const scale = 1 + cycle * 0.65;
    ringRef.current.scale.set(scale, scale, 1);
    const mat = ringRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = (1 - cycle) * 0.85;
  });

  return (
    <mesh
      ref={ringRef}
      position={[0, 0.04, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <ringGeometry args={[radius * 0.82, radius, 40]} />
      <meshBasicMaterial
        color="#EF4444"
        transparent
        opacity={0.85}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

/**
 * อนุภาคไฟและควันจำลองเหนือหลังคาอาคารที่เกิดเหตุ
 */
const FireSmokeParticles: React.FC<{
  position: [number, number, number];
  severity: FireSeverity;
}> = ({ position, severity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const particleCount =
    severity === 'CRITICAL' ? 10 : severity === 'MODERATE' ? 6 : 4;

  const seeds = useMemo(
    () =>
      Array.from({ length: particleCount }, (_, i) => ({
        offsetX: Math.sin(i * 1.7) * 0.55,
        offsetZ: Math.cos(i * 2.1) * 0.55,
        speed: 1.4 + (i % 3) * 0.45,
        phase: i * 0.7,
        isFlame: i % 2 === 0,
      })),
    [particleCount]
  );

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((child, idx) => {
      const s = seeds[idx];
      if (!s) return;
      const cycle = ((t * s.speed + s.phase) % 2.4) / 2.4;
      child.position.y = cycle * (severity === 'CRITICAL' ? 3.0 : 2.1);
      child.position.x = s.offsetX * (1 + cycle * 0.45);
      child.position.z = s.offsetZ * (1 + cycle * 0.45);
      const scale = s.isFlame ? (1 - cycle) * 0.5 + 0.15 : 0.22 + cycle * 0.6;
      child.scale.setScalar(scale);
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {seeds.map((s, idx) => (
        <mesh key={idx}>
          <sphereGeometry args={[0.42, 10, 10]} />
          <meshStandardMaterial
            color={
              s.isFlame
                ? severity === 'CRITICAL'
                  ? '#FF2A1F'
                  : '#F97316'
                : '#64748B'
            }
            emissive={s.isFlame ? '#EA580C' : '#000000'}
            emissiveIntensity={s.isFlame ? 1.6 : 0}
            transparent
            opacity={s.isFlame ? 0.9 : 0.55}
          />
        </mesh>
      ))}
    </group>
  );
};

/**
 * กล่องอาคาร 3D แบบเรียบง่าย (Minimal Box + Edges)
 */
const BuildingMesh: React.FC<{
  building: Building;
  incident?: Incident;
  isSelected: boolean;
  onSelect?: (buildingId: string) => void;
  isDark: boolean;
}> = ({ building, incident, isSelected, onSelect, isDark }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const [w, h, d] = building.size3D;
  const [px, py, pz] = building.position3D;
  const isBurning = Boolean(incident && incident.status !== 'RESOLVED');
  const isFireStation = building.type === 'FIRE_STATION';

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material as THREE.MeshStandardMaterial;
    if (isBurning) {
      const pulse = (Math.sin(clock.getElapsedTime() * 5.5) + 1) / 2;
      mat.emissive.set('#DC2626');
      mat.emissiveIntensity = 0.45 + pulse * 0.85;
    } else if (isFireStation) {
      mat.emissive.set('#1D4ED8');
      mat.emissiveIntensity = 0.22;
    } else {
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0;
    }
  });

  const baseColor = isBurning
    ? '#EF4444'
    : isFireStation
    ? '#1E40AF'
    : isDark
    ? '#CBD5E1'
    : '#E2E8F0';

  const edgeColor = isBurning
    ? '#FCA5A5'
    : isSelected
    ? '#F97316'
    : isFireStation
    ? '#EF4444'
    : isDark
    ? '#475569'
    : '#64748B';

  const shortLabel = building.name.replace(/\s*\(.*?\)\s*/g, '').trim();

  return (
    <group position={[px, py, pz]}>
      <mesh
        ref={meshRef}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(building.id);
        }}
      >
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={baseColor}
          roughness={0.8}
          metalness={0.06}
        />
        <Edges color={edgeColor} threshold={15} />
      </mesh>

      {/* วงแหวนเตือนภัย (Pulse Ring) รอบฐานตึกเมื่อเกิดไฟไหม้ */}
      {isBurning && (
        <group position={[0, -py, 0]}>
          <FirePulseRing radius={Math.max(w, d) * 0.85} />
        </group>
      )}

      {/* กรอบไฮไลต์เมื่อถูกเลือก */}
      {isSelected && !isBurning && (
        <mesh position={[0, -py + 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[Math.max(w, d) * 0.65, Math.max(w, d) * 0.78, 32]}
          />
          <meshBasicMaterial color="#F97316" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* เอฟเฟกต์ไฟและควันเหนือตึก */}
      {isBurning && incident && (
        <FireSmokeParticles
          position={[0, h / 2 + 0.25, 0]}
          severity={incident.severity}
        />
      )}

      {/* ป้ายชื่อตึก 3D ลอยเหนือหลังคา */}
      <Html
        position={[0, h / 2 + (isBurning ? 2.4 : 0.9), 0]}
        center
        distanceFactor={20}
        zIndexRange={[10, 0]}
      >
        <div
          onClick={() => onSelect?.(building.id)}
          className={`cursor-pointer select-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold shadow-md transition-transform hover:scale-105 ${
            isBurning
              ? 'animate-pulse border-red-400 bg-red-950/90 text-red-100'
              : isFireStation
              ? 'border-blue-400 bg-blue-950/90 text-blue-100'
              : 'border-slate-500/70 bg-slate-900/85 text-slate-100'
          }`}
        >
          <div className="flex items-center gap-1">
            <span>
              {isBurning ? '🔥' : isFireStation ? '🚒' : '🏢'}
            </span>
            <span>{shortLabel}</span>
          </div>
        </div>
      </Html>
    </group>
  );
};

/**
 * ไฮไลต์เส้นทางรถดับเพลิงไปยังอาคารที่เกิดเหตุ
 */
const ActiveRoute3D: React.FC<{
  roads: RoadSegment[];
  targetBuildingId?: string;
}> = ({ roads, targetBuildingId }) => {
  const segments = useMemo(() => {
    if (!targetBuildingId) return [];
    const road = roads.find(
      (r) =>
        r.fromBuildingId === FIRE_STATION_ID &&
        r.toBuildingId === targetBuildingId
    );
    if (!road) return [];

    const list: {
      key: string;
      mid: [number, number, number];
      length: number;
      angle: number;
    }[] = [];

    for (let i = 0; i < road.points3D.length - 1; i++) {
      const [x1, y1, z1] = road.points3D[i];
      const [x2, , z2] = road.points3D[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      list.push({
        key: `${road.id}-${i}`,
        mid: [(x1 + x2) / 2, y1, (z1 + z2) / 2],
        length: Math.hypot(dx, dz),
        angle: Math.atan2(dx, dz),
      });
    }
    return list;
  }, [roads, targetBuildingId]);

  if (segments.length === 0) return null;

  return (
    <group>
      {segments.map((seg) => (
        <mesh
          key={seg.key}
          position={seg.mid}
          rotation={[0, seg.angle, 0]}
        >
          <boxGeometry args={[0.45, 0.08, seg.length + 0.35]} />
          <meshStandardMaterial
            color="#F66018"
            emissive="#F66018"
            emissiveIntensity={0.65}
          />
        </mesh>
      ))}
    </group>
  );
};

/**
 * รถดับเพลิงจำลองเคลื่อนที่บนเส้นทางเมื่อสถานะเป็น EN_ROUTE
 */
const AnimatedFireTruck: React.FC<{
  targetBuildingId: string;
}> = ({ targetBuildingId }) => {
  const truckRef = useRef<THREE.Group>(null);
  const road = MOCK_ROADS.find(
    (r) =>
      r.fromBuildingId === FIRE_STATION_ID &&
      r.toBuildingId === targetBuildingId
  );

  useFrame(({ clock }) => {
    if (!truckRef.current || !road || road.points3D.length < 2) return;
    const pts = road.points3D;
    const totalSegments = pts.length - 1;
    const progress = (clock.getElapsedTime() * 0.25) % 1;
    const scaled = progress * totalSegments;
    const idx = Math.min(Math.floor(scaled), totalSegments - 1);
    const localT = scaled - idx;

    const [x1, , z1] = pts[idx];
    const [x2, , z2] = pts[idx + 1];
    truckRef.current.position.set(
      x1 + (x2 - x1) * localT,
      0.38,
      z1 + (z2 - z1) * localT
    );
    truckRef.current.rotation.y = Math.atan2(x2 - x1, z2 - z1);
  });

  if (!road) return null;

  return (
    <group ref={truckRef}>
      <mesh castShadow>
        <boxGeometry args={[0.65, 0.5, 1.2]} />
        <meshStandardMaterial
          color="#EF4444"
          emissive="#DC2626"
          emissiveIntensity={0.4}
        />
      </mesh>
      <mesh position={[0, 0.32, 0.22]}>
        <boxGeometry args={[0.32, 0.14, 0.24]} />
        <meshStandardMaterial
          color="#60A5FA"
          emissive="#3B82F6"
          emissiveIntensity={1.5}
        />
      </mesh>
    </group>
  );
};

export const City3DView: React.FC<City3DViewProps> = ({
  buildings,
  activeIncidents,
  selectedIncident,
  onSelectBuilding,
  isDark,
}) => {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const bgColor = isDark ? '#000F21' : '#DCE9FF';

  const enRouteIncidents = activeIncidents.filter((i) => i.status === 'EN_ROUTE');
  const activeRouteBuildingId =
    selectedIncident && selectedIncident.status !== 'RESOLVED'
      ? selectedIncident.buildingId
      : activeIncidents.find((i) => i.status !== 'RESOLVED')?.buildingId;

  const handleResetCamera = () => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.object.position.set(...INITIAL_CAMERA_POS);
    controls.target.set(...INITIAL_CAMERA_TARGET);
    controls.update();
  };

  return (
    <div className="relative h-full w-full min-h-[380px]">
      <Canvas
        shadows
        camera={{ position: INITIAL_CAMERA_POS, fov: 45 }}
        dpr={[1, 2]}
      >
        <color attach="background" args={[bgColor]} />
        <ambientLight intensity={isDark ? 0.65 : 0.9} />
        <directionalLight
          position={[12, 20, 12]}
          intensity={isDark ? 1.05 : 1.25}
          castShadow
        />
        <pointLight position={[-12, 10, -10]} intensity={0.35} color="#93C5FD" />

        {/* พื้นแผนที่ 30 x 20 แปะภาพ city-map.jpg */}
        <Suspense
          fallback={
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[MAP_3D_WIDTH, MAP_3D_DEPTH]} />
              <meshStandardMaterial color={isDark ? '#07182C' : '#CBD5E1'} />
            </mesh>
          }
        >
          <TexturedGroundPlane />
        </Suspense>

        {/* เส้นทางรถดับเพลิง */}
        <ActiveRoute3D
          roads={MOCK_ROADS}
          targetBuildingId={activeRouteBuildingId}
        />

        {/* อาคาร 3 มิติทั้ง 7 หลัง */}
        {buildings.map((bld) => {
          const incident = activeIncidents.find(
            (inc) => inc.buildingId === bld.id
          );
          return (
            <BuildingMesh
              key={bld.id}
              building={bld}
              incident={incident}
              isSelected={selectedIncident?.buildingId === bld.id}
              onSelect={onSelectBuilding}
              isDark={isDark}
            />
          );
        })}

        {/* รถดับเพลิงเคลื่อนที่เมื่อกด En Route (รองรับหลายคันพร้อมกัน) */}
        {enRouteIncidents.map((inc) => (
          <AnimatedFireTruck
            key={`truck-3d-${inc.id}`}
            targetBuildingId={inc.buildingId}
          />
        ))}

        <OrbitControls
          ref={controlsRef}
          enableDamping
          dampingFactor={0.08}
          maxPolarAngle={Math.PI / 2.15}
          minDistance={10}
          maxDistance={38}
        />
      </Canvas>

      {/* ปุ่มรีเซ็ตมุมกล้อง (มุมมองเริ่มต้นเฉียง 45 องศา) */}
      <button
        type="button"
        onClick={handleResetCamera}
        className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low/90 px-3 py-1.5 text-xs font-semibold text-light-on-surface shadow-sm backdrop-blur transition-colors hover:bg-light-surface-container-high dark:border-dark-outline-variant dark:bg-dark-surface-container-low/90 dark:text-dark-on-surface dark:hover:bg-dark-surface-container-high"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        รีเซ็ตมุมกล้อง
      </button>

      {/* คำแนะนำการควบคุมกล้อง 3D */}
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-light-outline-variant/60 bg-light-surface-container-low/90 px-2.5 py-1 text-[11px] font-medium text-light-on-surface-variant backdrop-blur dark:border-dark-outline-variant/60 dark:bg-dark-surface-container-low/90 dark:text-dark-on-surface-variant">
        ลากเมาส์เพื่อหมุนมุมกล้อง • Scroll เพื่อซูมเข้า-ออก • คลิกที่อาคารเพื่อดูรายละเอียด
      </div>
    </div>
  );
};
