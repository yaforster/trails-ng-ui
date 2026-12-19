import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it } from 'vitest';
import { ThemeService } from './theme';

afterEach(() => {
  localStorage.removeItem('trails-theme');
  document.body.setAttribute('cds-theme', 'dark');
  document.documentElement.style.colorScheme = '';
});

it('switches the Clarity theme and restores the choice in a new session — initial theme equals dark', () => {
  const theme = TestBed.inject(ThemeService);
  const document = TestBed.inject(DOCUMENT);
  const initialTheme = theme.theme();
  theme.toggle();
  theme.theme();
  document.body.getAttribute('cds-theme');

  // A new TestBed instance models a fresh application session reading persisted theme state.
  TestBed.resetTestingModule();
  TestBed.inject(ThemeService).theme();
  expect(initialTheme).toEqual('dark');
});

it('switches the Clarity theme and restores the choice in a new session — selected theme equals light', () => {
  const theme = TestBed.inject(ThemeService);
  const document = TestBed.inject(DOCUMENT);
  theme.theme();
  theme.toggle();
  const selectedTheme = theme.theme();
  document.body.getAttribute('cds-theme');

  // A new TestBed instance models a fresh application session reading persisted theme state.
  TestBed.resetTestingModule();
  TestBed.inject(ThemeService).theme();
  expect(selectedTheme).toEqual('light');
});

it('switches the Clarity theme and restores the choice in a new session — clarity theme equals light', () => {
  const theme = TestBed.inject(ThemeService);
  const document = TestBed.inject(DOCUMENT);
  theme.theme();
  theme.toggle();
  theme.theme();
  const clarityTheme = document.body.getAttribute('cds-theme');

  // A new TestBed instance models a fresh application session reading persisted theme state.
  TestBed.resetTestingModule();
  TestBed.inject(ThemeService).theme();
  expect(clarityTheme).toEqual('light');
});

it('switches the Clarity theme and restores the choice in a new session — browser color scheme equals light', () => {
  const theme = TestBed.inject(ThemeService);
  const document = TestBed.inject(DOCUMENT);
  theme.theme();
  theme.toggle();
  theme.theme();
  document.body.getAttribute('cds-theme');
  const browserColorScheme = document.documentElement.style.colorScheme;
  // A new TestBed instance models a fresh application session reading persisted theme state.
  TestBed.resetTestingModule();
  TestBed.inject(ThemeService).theme();
  expect(browserColorScheme).toEqual('light');
});

it('switches the Clarity theme and restores the choice in a new session — restored theme equals light', () => {
  const theme = TestBed.inject(ThemeService);
  const document = TestBed.inject(DOCUMENT);
  theme.theme();
  theme.toggle();
  theme.theme();
  document.body.getAttribute('cds-theme');

  // A new TestBed instance models a fresh application session reading persisted theme state.
  TestBed.resetTestingModule();
  const restoredTheme = TestBed.inject(ThemeService).theme();
  expect(restoredTheme).toEqual('light');
});
