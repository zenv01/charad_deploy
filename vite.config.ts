import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendLinePush } from './server/linePush.mjs';
import { handleSensorAlert } from './server/sensorAlert.mjs';

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const rawBody = Buffer.concat(chunks).toString('utf8');
  return rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function apiDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'charad-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/notify-line', async (req, res, next) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          next();
          return;
        }

        try {
          const payload = await readJsonBody(req);
          const result = await sendLinePush(payload, {
            channelAccessToken: env.LINE_CHANNEL_ACCESS_TOKEN,
            targetId: env.LINE_TARGET_ID,
          });
          sendJson(res, result.status, result);
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Unknown error',
          });
        }
      });

      server.middlewares.use('/api/alert', async (req, res, next) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          next();
          return;
        }

        try {
          const payload = await readJsonBody(req);
          const apiKeyHeader = req.headers['x-api-key'];
          const receivedApiKey = Array.isArray(apiKeyHeader)
            ? apiKeyHeader[0]
            : apiKeyHeader;

          const result = await handleSensorAlert(payload, {
            receivedApiKey,
            sensorApiKey: env.SENSOR_API_KEY,
            firebaseDatabaseUrl:
              env.FIREBASE_DATABASE_URL || env.VITE_FIREBASE_DATABASE_URL,
            lineChannelAccessToken: env.LINE_CHANNEL_ACCESS_TOKEN,
            lineTargetId: env.LINE_TARGET_ID,
          });
          sendJson(res, result.status, result);
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Unknown error',
          });
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), apiDevPlugin(env)],
  };
});
