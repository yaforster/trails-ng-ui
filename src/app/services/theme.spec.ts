import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it } from 'vitest';
import { ThemeService } from './theme';

afterEach(() => {
  localStorage.removeItem('trails-theme');
  document.body.setAttribute('cds-theme', 'dark');
  document.documentElement.style.colorScheme = '';
});

it('switches the Clarity theme and restores the choice in a new session', () => {
  const theme = TestBed.inject(ThemeService);
  const document = TestBed.inject(DOCUMENT);
  const initialTheme = theme.theme();
  theme.toggle();
  const selectedTheme = theme.theme();
  const clarityTheme = document.body.getAttribute('cds-theme');
  const browserColorScheme = document.documentElement.style.colorScheme;
  // A new TestBed instance models a fresh application session reading persisted theme state.
  TestBed.resetTestingModule();
  const restoredTheme = TestBed.inject(ThemeService).theme();
  expect({ initialTheme, selectedTheme, clarityTheme, browserColorScheme, restoredTheme })
    .toEqual({ initialTheme: 'dark', selectedTheme: 'light', clarityTheme: 'light',
      browserColorScheme: 'light', restoredTheme: 'light' });
});
