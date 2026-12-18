import { Component, OnInit, inject, signal } from '@angular/core';
import { User } from '@supabase/supabase-js';
import { SupabaseService } from './core/services/supabase';
import { PwaService } from './core/services/pwa';
import { Login } from './pages/login/login';
import { Dashboard } from './pages/dashboard/dashboard';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [Login, Dashboard],
  templateUrl: './app.html',
})
export class App implements OnInit {
  private supabaseService = inject(SupabaseService);
  private _pwa = inject(PwaService);
  user = signal<User | null>(null);
  loading = signal(true);

  async ngOnInit() {
    try {
      const currentUser = await this.supabaseService.getUser();
      this.user.set(currentUser);
    } catch (error) {
      console.error('Gagal cek user:', error);
    } finally {
      this.loading.set(false);
    }

    this.supabaseService.supabase.auth.onAuthStateChange((_event, session) => {
      this.user.set(session?.user ?? null);
    });
  }
}