import type { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import type { Observable } from "rxjs";

export interface EntrolyticsConfig {
  endpoint: string;
  apiKey: string;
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

const VISITOR_STORAGE_KEY = "entrolytics:visitorId";
const SESSION_STORAGE_KEY = "entrolytics:sessionId";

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

  constructor(private http: HttpClient) {}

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

    return this.http.post<unknown>(`${this.config.endpoint}/collect`, payload, {
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.config.apiKey,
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
    if (typeof window === "undefined") {
      return createUuid();
    }

    const existingVisitorId = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existingVisitorId) {
      return existingVisitorId;
    }

    const visitorId = createUuid();
    window.localStorage.setItem(VISITOR_STORAGE_KEY, visitorId);
    return visitorId;
  }

  private getSessionId(): string {
    if (typeof window === "undefined") {
      return createUuid();
    }

    const existingSessionId = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existingSessionId) {
      return existingSessionId;
    }

    const sessionId = createUuid();
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, sessionId);
    return sessionId;
  }
}

import { HttpClientModule } from "@angular/common/http";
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
