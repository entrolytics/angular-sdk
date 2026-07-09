export interface EntrolyticsConfig {
  endpoint: string;
  apiKey: string;
  websiteId: string;
  debug?: boolean;
}

export interface Event {
  event: string;
  properties?: Record<string, unknown>;
  userId?: string;
  anonymousId?: string;
  timestamp?: Date;
}

export interface TrackingResponse {
  success: boolean;
  error?: string;
}
