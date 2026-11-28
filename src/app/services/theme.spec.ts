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
  expect(theme.theme()).toBe('dark');
  theme.toggle();
  expect(document.body.getAttribute('cds-theme')).toBe('light');
  expect(document.documentElement.style.colorScheme).toBe('light');
  TestBed.resetTestingModule();
  expect(TestBed.inject(ThemeService).theme()).toBe('light');
});
