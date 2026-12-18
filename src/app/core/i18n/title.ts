import { Injectable, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { lang, t } from './i18n';

/** Seitentitel aus den Routen, übersetzt und beim Sprachwechsel aktualisiert. */
@Injectable({ providedIn: 'root' })
export class SpTitleStrategy extends TitleStrategy {
  private title = inject(Title);
  private current = 'Secupipe';

  constructor() {
    super();
    effect(() => {
      lang();
      this.title.setTitle(t(this.current));
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot) {
    this.current = this.buildTitle(snapshot) ?? 'Secupipe';
    this.title.setTitle(t(this.current));
  }
}
