export interface SensorAlertPayload {
  buildings?: string;
  flame?: boolean | number;
  smoke?: number;
  temperature?: number;
  humidity?: number;
  risk?: number;
}

export interface SensorAlertConfig {
  receivedApiKey?: string;
  sensorApiKey?: string;
  firebaseDatabaseUrl?: string;
  lineChannelAccessToken?: string;
  lineTargetId?: string;
}

export interface SensorAlertResult {
  ok: boolean;
  status: number;
  error?: string;
  updatedBuildings?: string[];
  lineNotifications?: Array<{
    buildingId: string;
    ok: boolean;
    error?: string;
  }>;
}

export function handleSensorAlert(
  payload: SensorAlertPayload,
  config: SensorAlertConfig
): Promise<SensorAlertResult>;
