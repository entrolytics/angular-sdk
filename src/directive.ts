import { Directive, type ElementRef, Input, type OnDestroy, type OnInit } from "@angular/core";
import type { EntrolyticsService } from "./index";

@Directive({
  selector: "[entrolyticsTrack]",
  standalone: true,
})
export class EntrolyticsTrackDirective implements OnInit, OnDestroy {
  @Input() entrolyticsTrack!: string;
  @Input() entrolyticsProperties?: Record<string, unknown>;
  @Input() entrolyticsEvent: string = "click";

  private listener?: () => void;

  constructor(
    private element: ElementRef,
    private entrolytics: EntrolyticsService,
  ) {}

  ngOnInit(): void {
    const eventType = this.entrolyticsEvent || "click";

    this.listener = () => {
      this.entrolytics
        .trackComponent(this.entrolyticsTrack, eventType, this.entrolyticsProperties)
        .subscribe({
          error: (err) => {
            if (console && console.error) {
              console.error("Entrolytics tracking failed:", err);
            }
          },
        });
    };

    this.element.nativeElement.addEventListener(eventType, this.listener);
  }

  ngOnDestroy(): void {
    if (this.listener) {
      const eventType = this.entrolyticsEvent || "click";
      this.element.nativeElement.removeEventListener(eventType, this.listener);
    }
  }
}
