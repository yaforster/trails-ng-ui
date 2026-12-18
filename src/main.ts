import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideLucideConfig } from '@lucide/angular';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

bootstrapApplication(AppComponent, { providers: [provideRouter(routes, withHashLocation()), provideHttpClient(), provideLucideConfig({ strokeWidth: 4 / 3 })] })
  .catch((error: unknown) => console.error('Frontend bootstrap failed', error));
