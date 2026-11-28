import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

type Theme = 'light' | 'dark';
const THEME_KEY = 'trails-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<Theme>(this.readTheme());
  readonly theme = this.current.asReadonly();

  constructor() {
    this.apply(this.current());
  }

  toggle(): void {
    const theme = this.current() === 'dark' ? 'light' : 'dark';
    this.current.set(theme);
    this.apply(theme);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // The current session remains usable when browser storage is unavailable.
    }
  }

  private readTheme(): Theme {
    try {
      return this.document.defaultView?.localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }

  private apply(theme: Theme): void {
    this.document.body.setAttribute('cds-theme', theme);
    this.document.documentElement.style.colorScheme = theme;
  }
}
