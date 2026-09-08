import "@angular/compiler";

import { of } from "rxjs";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { EntrolyticsService } from "./index";

interface RecordedRequest {
  body: unknown;
  options: { headers: Record<string, string> };
  url: string;
}

class RecordingHttpClient {
  readonly requests: RecordedRequest[] = [];

  post(url: string, body: unknown, options: RecordedRequest["options"]) {
    this.requests.push({ body, options, url });
    return of({ accepted: true });
  }
}

describe("EntrolyticsService", () => {
  let http: RecordingHttpClient;
  let service: EntrolyticsService;

  beforeEach(() => {
    http = new RecordingHttpClient();
    service = new EntrolyticsService(http);
  });

  it("requires initialization", () => {
    expect(() => service.track({ event: "signup" })).toThrow("not initialized");
  });

  it("posts a timestamped collection event with explicit consent", () => {
    service.initialize({
      clientKey: "public-key",
      consentGranted: true,
      endpoint: "https://api.example.test",
      websiteId: "website-id",
    });

    service.track({ event: "signup", timestamp: new Date("2026-08-28T10:00:00.000Z") }).subscribe();

    expect(http.requests).toHaveLength(1);
    expect(http.requests[0]?.url).toBe("https://api.example.test/collect");
    expect(http.requests[0]?.body).toMatchObject({
      clientKey: "public-key",
      consent: true,
      eventName: "signup",
      timestamp: "2026-08-28T10:00:00.000Z",
      websiteId: "website-id",
    });
  });
});
