import { Component, computed, inject, signal } from '@angular/core';
import { SupabaseService } from '../../core/services/supabase';
import { PwaService } from '../../core/services/pwa';
import { Squirrel, SquirrelMood } from '../../shared/squirrel/squirrel';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [Squirrel],
  templateUrl: './login.html',
})
export class Login {
  private supabaseService = inject(SupabaseService);
  pwa = inject(PwaService);

  isLoading = signal(false);
  error = signal('');

  // Tupai ikut bereaksi: sedih kalau gagal, loncat girang saat membuka Google
  mood = computed<SquirrelMood>(() =>
    this.error() ? 'sad' : this.isLoading() ? 'cheer' : 'happy'
  );

  sapaan = computed(() =>
    this.error()
      ? 'Waduh, gagal masuk!'
      : this.isLoading()
        ? 'Sebentar, buka Google...'
        : 'Halo! Yuk catat uangmu.'
  );

  async loginGoogle() {
    this.error.set('');
    this.isLoading.set(true);
    try {
      // Jika service-mu mengembalikan { error } alih-alih melempar exception, tetap tertangani
      const hasil: any = await this.supabaseService.signInWithGoogle();
      if (hasil?.error) throw hasil.error;
    } catch (e) {
      console.error('Login Google gagal:', e);
      this.error.set('Gagal membuka Google. Cek koneksi internetmu, lalu coba lagi.');
    } finally {
      this.isLoading.set(false);
    }
  }
}
