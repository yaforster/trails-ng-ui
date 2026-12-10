import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({providedIn:'root'})
export class ApiErrorRouter {
  private readonly router = inject(Router);

  async handleBackendResponse(status: number, endpoint: 'capabilities' | 'resource'): Promise<void> {
    const essentialEndpointWasNotFound = endpoint === 'capabilities' && status === 404;
    if (status >= 500 || essentialEndpointWasNotFound) await this.router.navigateByUrl('/error');
  }
}
