import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AccessSessionError } from './auth-session';
import { ApiFailure } from './api-transport';

@Injectable({providedIn:'root'})
export class ApiErrorRouter {
  private readonly router = inject(Router);

  async handle(error: unknown): Promise<void> {
    if (error instanceof AccessSessionError ||
        error instanceof ApiFailure && error.status === 401) {
      await this.router.navigateByUrl('/login');
      return;
    }
    if (error instanceof ApiFailure && error.category === 'USER_INPUT') return;
    await this.router.navigateByUrl(error instanceof ApiFailure && error.status === 403 ?
      '/error?kind=denied' : '/error');
  }
}
