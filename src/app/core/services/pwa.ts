import { ApplicationRef, Injectable, computed, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { filter, first } from 'rxjs';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

@Injectable({
  providedIn: 'root',
})
export class PwaService {
  private swUpdate = inject(SwUpdate);
  private appRef = inject(ApplicationRef);

  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  readonly isStandalone = signal(false);
  readonly isIos = signal(false);
  readonly canInstallPrompt = signal(false);
  readonly canInstall = computed(
    () => !this.isStandalone() && (this.canInstallPrompt() || this.isIos())
  );
  readonly showIosGuide = signal(false);
  readonly updateReady = signal(false);
  readonly updating = signal(false);

  constructor() {
    if (typeof window === 'undefined') return;

    this.initInstallPrompt();
    this.initAutoUpdate();
  }

  private initInstallPrompt() {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    this.isStandalone.set(standalone);

    const ua = window.navigator.userAgent;
    const ios =
      /iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    this.isIos.set(ios);

    if (!standalone) {
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredPrompt = e as BeforeInstallPromptEvent;
        this.canInstallPrompt.set(true);
      });

      window.addEventListener('appinstalled', () => {
        this.deferredPrompt = null;
        this.canInstallPrompt.set(false);
        this.isStandalone.set(true);
      });
    }
  }

  private initAutoUpdate() {
    if (!this.swUpdate.isEnabled) return;

    // Munculkan notifikasi begitu versi baru selesai diunduh di latar belakang
    this.swUpdate.versionUpdates
      .pipe(filter((evt) => evt.type === 'VERSION_READY'))
      .subscribe(() => {
        this.updateReady.set(true);
      });

    // Cek pembaruan saat aplikasi selesai dimuat pertama kali
    this.appRef.isStable
      .pipe(first((stable) => stable))
      .subscribe(() => {
        void this.checkForUpdate();
      });

    // Cek pembaruan setiap kali aplikasi/PWA dibuka kembali dari latar belakang
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void this.checkForUpdate();
      }
    });

    // Cek berkala tiap 30 menit selama aplikasi terbuka
    setInterval(() => {
      void this.checkForUpdate();
    }, 30 * 60 * 1000);
  }

  async checkForUpdate(): Promise<void> {
    if (!this.swUpdate.isEnabled) return;
    try {
      await this.swUpdate.checkForUpdate();
    } catch {
      // Abaikan jika sedang offline
    }
  }

  async applyUpdate(): Promise<void> {
    if (!this.swUpdate.isEnabled || this.updating()) return;
    this.updating.set(true);
    try {
      await this.swUpdate.activateUpdate();
    } finally {
      document.location.reload();
    }
  }

  dismissUpdate(): void {
    this.updateReady.set(false);
  }

  closeIosGuide(): void {
    this.showIosGuide.set(false);
  }

  async install(): Promise<boolean> {
    if (this.deferredPrompt) {
      await this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      this.canInstallPrompt.set(false);
      return outcome === 'accepted';
    }
    if (this.isIos() && !this.isStandalone()) {
      this.showIosGuide.set(true);
    }
    return false;
  }
}
