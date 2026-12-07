import { AfterViewInit, Directive, ElementRef, inject } from '@angular/core';

/**
 * Custom attribute directive: puts the keyboard cursor in this element as soon
 * as the page opens, e.g. <input appAutofocus>. Helps keyboard and
 * screen-reader users because they can start typing straight away.
 */
@Directive({ selector: '[appAutofocus]' })
export class Autofocus implements AfterViewInit {
  /** The element the directive sits on. */
  private el = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Move the cursor into the element. */
  ngAfterViewInit(): void {
    this.el.nativeElement.focus();
  }
}
