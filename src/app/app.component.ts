import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ClarityIcons, ClrIcon, moonIcon, storageIcon, sunIcon } from '@clr/angular/icon';
import { ThemeService } from './services/theme';
import { WorkspaceContext } from './services/workspace-context';

ClarityIcons.addIcons(storageIcon, sunIcon, moonIcon);

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ClrIcon],
  template: `
    <div class="main-container">
      <header class="header header-6">
        <div class="branding"><span class="title">Trails</span></div>
        <nav class="header-nav" aria-label="Main navigation">
          <a class="nav-link nav-text" [routerLink]="workspaceLink('data')" routerLinkActive="active" ariaCurrentWhenActive="page">
            <clr-icon shape="storage" aria-hidden="true" />
            Data management
          </a>
          <a class="nav-link nav-text" [routerLink]="workspaceLink('test-results')" routerLinkActive="active" ariaCurrentWhenActive="page">
            Test results
          </a>
        </nav>
        <div class="header-actions">
          <button type="button" class="nav-link theme-toggle" (click)="theme.toggle()"
            [attr.aria-label]="theme.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
            [attr.title]="theme.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'">
            <clr-icon [shape]="theme.theme() === 'dark' ? 'sun' : 'moon'" aria-hidden="true" />
          </button>
        </div>
      </header>
      <div class="content-container">
        <main class="content-area"><router-outlet/></main>
      </div>
    </div>
  `,
})
export class AppComponent {
  readonly theme = inject(ThemeService);
  private readonly context = inject(WorkspaceContext);

  workspaceLink(page: 'data' | 'test-results'): (string | number)[] {
    const application = this.context.applicationId();
    const stage = this.context.stageId();
    if (!application) return ['/' + page];
    const path: (string | number)[] = ['/' + page, 'applications', application];
    if (stage) path.push('stages', stage, ...(page === 'data' ? ['elements'] : []));
    return path;
  }
}
