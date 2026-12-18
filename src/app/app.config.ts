import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { Auth } from './core/data/auth.service';
import { NavHistory } from './core/nav-history';
import { TitleStrategy, provideRouter } from '@angular/router';
import { SpTitleStrategy } from './core/i18n/title';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners(), provideAppInitializer(() => inject(Auth).init()), provideRouter(routes),
    // von Anfang an mitschreiben, damit auch die erste Seite einen Weg zurück hat
    provideAppInitializer(() => void inject(NavHistory)), { provide: TitleStrategy, useClass: SpTitleStrategy }],
};
