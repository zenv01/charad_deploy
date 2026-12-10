import { sendLinePush } from './linePush.mjs';

/**
 * Mapping B1-B7 (จากบอร์ด 1 & บอร์ด 2) -> อาคารบนผังเมืองใหม่ (เรียง 1-6 + 7 สถานีดับเพลิง)
 */
export const BUILDING_MAP = [
  { bitIndex: 0, buildingId: 'BLD-04', buildingName: 'โรงพยาบาล (Hospital)' },
  { bitIndex: 1, buildingId: 'BLD-05', buildingName: 'RS Tower' },
  { bitIndex: 2, buildingId: 'BLD-02', buildingName: 'ห้างสรรพสินค้า (Mall)' },
  { bitIndex: 3, buildingId: 'BLD-07', buildingName: 'คอนโด (Condo)' },
  { bitIndex: 4, buildingId: 'BLD-06', buildingName: 'หอพัก 2 (Dormitory 2)' },
  { bitIndex: 5, buildingId: 'BLD-03', buildingName: 'หอพัก 1 (Dormitory 1)' },
  { bitIndex: 6, buildingId: 'BLD-01', buildingName: 'สถานีดับเพลิง (Fire Station)' },
];

const DEFAULT_SENSOR_BUILDING_ID = 'BLD-04';
const LINE_COOLDOWN_MS = 120_000; // กันส่ง LINE ซ้ำในตึกเดิมภายใน 2 นาที

function computeSeverity({ active, flame, smoke, temperature, risk }) {
  const sensorExceeded = flame || temperature >= 65 || smoke >= 600;
  const sensorModerate = temperature >= 50 || smoke >= 350 || risk >= 2;
  const sensorLow = temperature >= 42 || smoke >= 200 || risk >= 1;

  if (active) {
    if (sensorExceeded) return 'CRITICAL';
    return 'MODERATE';
  }
  if (sensorExceeded) return 'CRITICAL';
  if (sensorModerate) return 'MODERATE';
  if (sensorLow) return 'LOW';
  return null;
}

/**
 * ประมวลผลข้อมูลจาก ESP32 CYD -> อัปเดต Firebase RTDB (/sensors) -> ส่ง LINE (กันส่งซ้ำด้วย alertSent)
 */
export async function handleSensorAlert(payload, config) {
  const apiKey = config?.receivedApiKey;
  if (!config?.sensorApiKey || !apiKey || apiKey !== config.sensorApiKey) {
    return { ok: false, status: 401, error: 'Unauthorized: Invalid API Key' };
  }

  const firebaseBaseUrl = String(config?.firebaseDatabaseUrl || '').replace(/\/+$/, '');
  if (!firebaseBaseUrl) {
    return {
      ok: false,
      status: 500,
      error: 'Missing FIREBASE_DATABASE_URL on server',
    };
  }

  const buildingsRaw = String(payload?.buildings || '0000000').padEnd(7, '0');
  const flame = Boolean(payload?.flame === true || payload?.flame === 1);
  const smoke = Number(payload?.smoke ?? 0);
  const temperature = Number(payload?.temperature ?? 0);
  const humidity = Number(payload?.humidity ?? 0);
  const risk = Number(payload?.risk ?? 0);
  const now = Date.now();

  const hasAnyButtonActive = BUILDING_MAP.some(
    (entry) => buildingsRaw.charAt(entry.bitIndex) === '1'
  );
  const sensorTriggeredAlone =
    !hasAnyButtonActive && (flame || smoke >= 350 || temperature >= 50);

  // 1) ดึงสถานะ alertSent เดิมจาก Firebase RTDB
  const sensorsUrl = `${firebaseBaseUrl}/sensors.json`;
  let existingSensors = {};
  try {
    const existingRes = await fetch(sensorsUrl);
    if (existingRes.ok) {
      const parsed = await existingRes.json();
      if (parsed && typeof parsed === 'object') {
        existingSensors = parsed;
      }
    }
  } catch (err) {
    console.warn('[sensorAlert] Failed to read existing sensors:', err);
  }

  const updatedSensors = {};
  const lineNotifications = [];

  for (const entry of BUILDING_MAP) {
    const bitActive = buildingsRaw.charAt(entry.bitIndex) === '1';
    const isTarget =
      bitActive ||
      (sensorTriggeredAlone && entry.buildingId === DEFAULT_SENSOR_BUILDING_ID);

    const severity = isTarget
      ? computeSeverity({
          active: bitActive,
          flame,
          smoke,
          temperature,
          risk,
        })
      : null;

    const prevRecord = existingSensors[entry.buildingId] || {};
    let alertSent = Boolean(prevRecord.alertSent);
    let lastAlertAt = Number(prevRecord.lastAlertAt ?? 0);
    const inCooldown = lastAlertAt > 0 && now - lastAlertAt < LINE_COOLDOWN_MS;

    const isDanger = severity === 'MODERATE' || severity === 'CRITICAL';
    if (isDanger && !alertSent && !inCooldown) {
      const lineRes = await sendLinePush(
        {
          incidentId: `IOT-${entry.buildingId}`,
          title:
            severity === 'CRITICAL'
              ? 'แจ้งเตือนวิกฤต! ตรวจพบเหตุเพลิงไหม้จากเซนเซอร์'
              : 'แจ้งเตือนอันตราย! ตรวจพบความเสี่ยงเพลิงไหม้',
          location: entry.buildingName,
          severity,
          description: `ควัน (MQ-2): ${smoke} | อุณหภูมิ: ${temperature.toFixed(
            1
          )}°C | ความชื้น: ${humidity}% | เปลวไฟ: ${flame ? 'พบเปลวไฟ!' : 'ไม่พบ'}`,
          timestamp: new Date(now).toISOString(),
        },
        {
          channelAccessToken: config.lineChannelAccessToken,
          targetId: config.lineTargetId,
        }
      );

      if (lineRes.ok) {
        alertSent = true;
        lastAlertAt = now;
      }
      lineNotifications.push({
        buildingId: entry.buildingId,
        ok: lineRes.ok,
        error: lineRes.error,
      });
    } else if (!severity && !bitActive && smoke < 250 && temperature < 45 && !flame) {
      // รีเซ็ตเมื่อค่าลดลงต่ำกว่าเกณฑ์ปลอดภัยชัดเจน (Hysteresis)
      alertSent = false;
    }

    // ส่งค่าเซนเซอร์ที่แจ้งเหตุเฉพาะตึกที่เป็นเป้าหมาย (isTarget)
    // ตึกที่ไม่ได้เกิดเหตุให้เป็นค่าปกติ เพื่อไม่ให้เว็บแจ้งไฟไหม้ทุกตึกพร้อมกัน
    const buildingTemp = isTarget ? temperature : Math.min(temperature, 32);
    const buildingSmoke = isTarget ? smoke : 0;
    const buildingFlame = isTarget ? flame : false;
    const buildingRisk = isTarget ? risk : 0;

    updatedSensors[entry.buildingId] = {
      buildingId: entry.buildingId,
      buildingName: entry.buildingName,
      active: isTarget,
      temperature: buildingTemp,
      smoke: buildingSmoke,
      flame: buildingFlame,
      humidity,
      risk: buildingRisk,
      severity,
      alertSent,
      lastAlertAt,
      updatedAt: now,
    };
  }

  // 2) บันทึกข้อมูลทั้ง 7 อาคารลง Firebase RTDB
  const writeRes = await fetch(sensorsUrl, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updatedSensors),
  });

  if (!writeRes.ok) {
    const errText = await writeRes.text().catch(() => '');
    return {
      ok: false,
      status: 502,
      error: `Firebase RTDB write failed (${writeRes.status}): ${errText.slice(0, 150)}`,
    };
  }

  return {
    ok: true,
    status: 200,
    updatedBuildings: Object.keys(updatedSensors),
    lineNotifications,
  };
}
