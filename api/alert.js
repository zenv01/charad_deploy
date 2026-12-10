import { handleSensorAlert } from '../server/sensorAlert.mjs';

/**
 * Vercel Serverless API Route (POST /api/alert)
 * รับค่าจากบอร์ด ESP32 CYD -> อัปเดต Firebase RTDB -> ส่ง LINE Messaging API
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const result = await handleSensorAlert(payload, {
      receivedApiKey: req.headers['x-api-key'],
      sensorApiKey: process.env.SENSOR_API_KEY,
      firebaseDatabaseUrl:
        process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL,
      lineChannelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN,
      lineTargetId: process.env.LINE_TARGET_ID,
    });
    res.status(result.status).json(result);
  } catch (err) {
    const safeMsg =
      err instanceof Error && !err.message.includes('Bearer')
        ? err.message
        : 'Internal Server Error';
    res.status(500).json({ ok: false, error: safeMsg });
  }
}
