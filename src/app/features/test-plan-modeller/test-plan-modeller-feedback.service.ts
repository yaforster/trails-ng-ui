import { Injectable, signal } from '@angular/core';

const FEEDBACK_DURATION_MS = 5_180;

@Injectable({ providedIn: 'root' })
export class TestPlanModellerFeedbackService {
  readonly error = signal('');
  readonly message = signal('');

  private messageTimer: ReturnType<typeof setTimeout> | undefined;
  private errorTimer: ReturnType<typeof setTimeout> | undefined;

  clear(): void {
    this.clearTimer('message');
    this.clearTimer('error');
    this.error.set('');
    this.message.set('');
  }

  showMessage(message: string): void {
    this.showForDuration('message', message);
  }

  showError(error: string): void {
    this.showForDuration('error', error);
  }

  private showForDuration(type: 'message' | 'error', value: string): void {
    this.clearTimer(type);
    this.signalFor(type).set(value);
    this.setTimer(type, setTimeout(() => {
      this.signalFor(type).set('');
      this.setTimer(type, undefined);
    }, FEEDBACK_DURATION_MS));
  }

  private clearTimer(type: 'message' | 'error'): void {
    const timer = this.timerFor(type);
    if (timer !== undefined) clearTimeout(timer);
    this.setTimer(type, undefined);
  }

  private timerFor(type: 'message' | 'error'): ReturnType<typeof setTimeout> | undefined {
    return type === 'message' ? this.messageTimer : this.errorTimer;
  }

  private setTimer(type: 'message' | 'error', timer: ReturnType<typeof setTimeout> | undefined): void {
    if (type === 'message') this.messageTimer = timer;
    else this.errorTimer = timer;
  }

  private signalFor(type: 'message' | 'error') {
    return type === 'message' ? this.message : this.error;
  }
}
