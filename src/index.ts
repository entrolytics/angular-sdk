import { HttpClient, HttpClientModule } from "@angular/common/http";
import { Inject, Injectable } from "@angular/core";
import type { Observable } from "rxjs";

export interface EntrolyticsConfig {
  endpoint: string;
  clientKey: string;
  websiteId: string;
  consentGranted?: boolean;
  debug?: boolean;
}

export interface Event {
  event: string;
  properties?: Record<string, unknown>;
  userId?: string;
  anonymousId?: string;
  timestamp?: Date;
}

type AngularWindow = Window & {
  ng?: {
    version?: {
      full?: string;
    };
  };
};

const SESSION_STORAGE_KEY = "entrolytics:sessionId";
const SESSION_IDLE_MS = 30 * 60 * 1000;

interface EntrolyticsHttpClient {
  post: (
    url: string,
    body: unknown,
    options: { headers: Record<string, string> },
  ) => Observable<unknown>;
}

function createUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

@Injectable({
  providedIn: "root",
})
export class EntrolyticsService {
  private config!: EntrolyticsConfig;
  private initialized = false;
  private visitorDay?: string;
  private visitorId?: string;

  constructor(@Inject(HttpClient) private http: EntrolyticsHttpClient) {}

  initialize(config: EntrolyticsConfig): void {
    this.config = config;
    this.initialized = true;

    if (config.debug) {
      console.log("Entrolytics initialized with config:", config);
    }
  }

  track(event: Event): Observable<unknown> {
    if (!this.initialized) {
      throw new Error("Entrolytics not initialized. Call initialize() first.");
    }

    const payload = {
      websiteId: this.config.websiteId,
      clientKey: this.config.clientKey,
      eventId: createUuid(),
      consent: this.config.consentGranted === true,
      sessionId: this.getSessionId(),
      visitorId: this.getVisitorId(),
      url: this.getCurrentUrl(),
      eventType: event.event === "page" ? "pageview" : "custom_event",
      eventName: event.event,
      timestamp: (event.timestamp ?? new Date()).toISOString(),
      properties: {
        ...event.properties,
        framework: "angular",
        anonymousId: event.anonymousId,
        userId: event.userId,
        version: this.getAngularVersion(),
      },
    };

    if (this.config.debug) {
      console.log("Tracking event:", payload);
    }

    return this.http.post(`${this.config.endpoint}/collect`, payload, {
      headers: {
        "Content-Type": "application/json",
      },
    });
  }

  identify(userId: string, traits?: Record<string, unknown>): Observable<unknown> {
    return this.track({
      event: "identify",
      userId,
      properties: traits,
    });
  }

  page(name?: string, properties?: Record<string, unknown>): Observable<unknown> {
    return this.track({
      event: "page",
      properties: {
        ...properties,
        page_name: name || this.getCurrentPageName(),
        url: typeof window !== "undefined" ? window.location.href : undefined,
      },
    });
  }

  // Angular-specific tracking methods
  trackComponent(
    component: string,
    action: string,
    properties?: Record<string, unknown>,
  ): Observable<unknown> {
    return this.track({
      event: "component_interaction",
      properties: {
        ...properties,
        component,
        action,
        framework: "angular",
      },
    });
  }

  trackDirective(directive: string, properties?: Record<string, unknown>): Observable<unknown> {
    return this.track({
      event: "directive_interaction",
      properties: {
        ...properties,
        directive,
        framework: "angular",
      },
    });
  }

  trackRouteChange(route: string, properties?: Record<string, unknown>): Observable<unknown> {
    return this.track({
      event: "route_change",
      properties: {
        ...properties,
        route,
        framework: "angular",
      },
    });
  }

  private getAngularVersion(): string {
    try {
      // Try to get Angular version from global
      if (typeof window !== "undefined") {
        const windowRef = window as AngularWindow;
        const version = windowRef.ng?.version?.full;
        if (version) {
          return version;
        }
      }
    } catch {
      // Fallback to unknown
    }
    return "unknown";
  }

  private getCurrentPageName(): string {
    if (typeof window === "undefined") return "server-side";

    const path = window.location.pathname;
    return path === "/" ? "home" : path.substring(1).split("/")[0];
  }

  private getCurrentUrl(): string {
    if (typeof window === "undefined") {
      return "https://localhost/";
    }

    return window.location.href;
  }

  private getVisitorId(): string {
    const currentDay = new Date().toISOString().slice(0, 10);
    if (!this.visitorId || this.visitorDay !== currentDay) {
      this.visitorDay = currentDay;
      this.visitorId = createUuid();
    }
    return this.visitorId;
  }

  private getSessionId(): string {
    if (typeof window === "undefined") {
      return createUuid();
    }

    const now = Date.now();
    try {
      const stored = JSON.parse(
        window.sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "null",
      ) as unknown;
      if (
        typeof stored === "object" &&
        stored !== null &&
        "id" in stored &&
        "lastActivity" in stored &&
        typeof stored.id === "string" &&
        typeof stored.lastActivity === "number" &&
        now - stored.lastActivity < SESSION_IDLE_MS
      ) {
        window.sessionStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify({ id: stored.id, lastActivity: now }),
        );
        return stored.id;
      }
    } catch {
      // Storage can be unavailable; generate an in-memory session.
    }

    const sessionId = createUuid();
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ id: sessionId, lastActivity: now }),
      );
    } catch {
      // Storage can be unavailable; return the generated session.
    }
    return sessionId;
  }
}

// Angular module for easy setup
import { type ModuleWithProviders, NgModule } from "@angular/core";

@NgModule({
  imports: [HttpClientModule],
  exports: [],
})
export class EntrolyticsModule {
  static forRoot(config: EntrolyticsConfig): ModuleWithProviders<EntrolyticsModule> {
    return {
      ngModule: EntrolyticsModule,
      providers: [
        {
          provide: "ENTROLYTICS_CONFIG",
          useValue: config,
        },
        EntrolyticsService,
      ],
    };
  }
}
