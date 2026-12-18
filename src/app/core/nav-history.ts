import { Injectable, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';

/**
 * Merkt sich den Weg durch die App, damit jede Seite, die über einen Link aus einer anderen Seite erreicht wurde
 * (z. B. die Befunde einer Komponente aus einer SBOM), einen Zurück-Link anbieten kann.
 * Ein Klick im Menü beginnt einen neuen Weg; Filter und Seitenwechsel innerhalb einer Seite zählen nicht.
 */
@Injectable({ providedIn: 'root' })
export class NavHistory {
  private router = inject(Router);
  private stack: string[] = [];
  private mode: 'menu' | 'back' | 'pop' | 'link' = 'link';
  /** Adresse der vorigen Seite, wenn es einen Weg zurück gibt */
  readonly previous = signal<string | null>(null);

  constructor() {
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        const state = this.router.getCurrentNavigation()?.extras.state as { menu?: boolean; back?: boolean } | undefined;
        this.mode = state?.menu ? 'menu' : state?.back ? 'back' : e.navigationTrigger === 'popstate' ? 'pop' : 'link';
      } else if (e instanceof NavigationEnd) {
        this.push(e.urlAfterRedirects);
      }
    });
  }

  private path(url: string): string {
    return url.split(/[?#]/)[0];
  }

  private push(url: string) {
    const top = this.stack[this.stack.length - 1];
    // neue Seite beginnt oben; beim Zurückgehen und bei Filtern derselben Seite bleibt die Stelle
    if (top !== undefined && this.path(top) !== this.path(url) && (this.mode === 'menu' || this.mode === 'link')) window.scrollTo(0, 0);
    if (this.mode === 'menu') {
      this.stack = [url];
    } else if (top !== undefined && this.path(top) === this.path(url)) {
      this.stack[this.stack.length - 1] = url; // gleiche Seite, nur andere Filter
    } else if ((this.mode === 'back' || this.mode === 'pop') && this.stack.length > 1 && this.path(this.stack[this.stack.length - 2]) === this.path(url)) {
      this.stack.pop();
      this.stack[this.stack.length - 1] = url;
    } else if (this.mode === 'pop') {
      this.stack = [url]; // Vor/Zurück des Browsers an eine Stelle außerhalb des gemerkten Wegs
    } else {
      this.stack.push(url);
      if (this.stack.length > 30) this.stack.shift();
    }
    this.previous.set(this.stack.length > 1 ? this.stack[this.stack.length - 2] : null);
  }

  /** Zur vorigen Seite, mit den Filtern, die dort eingestellt waren. */
  back() {
    const prev = this.previous();
    if (prev) this.router.navigateByUrl(prev, { state: { back: true } });
  }
}
