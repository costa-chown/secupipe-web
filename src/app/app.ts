import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SpConsent } from './shared/legal/legal';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SpConsent],
  template: '<router-outlet /><sp-consent />',
})
export class App {}
