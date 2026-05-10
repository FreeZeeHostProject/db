import { Component, OnInit, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MongoApiService } from './mongo-api.service';

@Component({
// ... (keep selector and template as is)

  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-shell">
      <div class="background-blobs">
        <div class="blob blob-1"></div>
        <div class="blob blob-2"></div>
      </div>
      
      <div class="login-card glass slideUp">
        <h1 class="hero-title">ATLAS STUDIO</h1>
        <p class="hero-tagline">INITIALIZE_NEURAL_UPLINK</p>

        <div class="tabs">
          <button [class.active]="mode === 'login'" (click)="mode = 'login'">LOGIN</button>
          <button [class.active]="mode === 'register'" (click)="mode = 'register'">REGISTER</button>
        </div>
        
        <!-- LOGIN MODE -->
        <ng-container *ngIf="mode === 'login'">
          <div class="form-group" *ngIf="!twoFactorRequired">
            <label>ACCESS_IDENTIFIER</label>
            <input type="email" [(ngModel)]="email" placeholder="email@atlash.io" [disabled]="loading">
            
            <label [style.color]="password && password.length < 8 ? '#ff4d4d' : null">
              SECURITY_KEY {{ password && password.length < 8 ? '(MIN_8_CHARS)' : '' }}
            </label>
            <input type="password" [(ngModel)]="password" placeholder="••••••••" [disabled]="loading"
                   [style.border-color]="password && password.length < 8 ? '#ff4d4d' : null">
            
            <button class="btn-accent" [disabled]="loading || (password && password.length < 8)" (click)="login()" style="width: 100%; margin-top: 1rem;">
              {{ loading ? 'PROCESSING...' : 'INITIATE' }}
            </button>
          </div>

          <div class="form-group" *ngIf="twoFactorRequired">
            <label>TWO-FACTOR_CODE (SENT TO EMAIL)</label>
            <input type="text" [(ngModel)]="otp" placeholder="123456" [disabled]="loading">
            <button class="btn-accent" [disabled]="loading" (click)="verify2FA()" style="width: 100%; margin-top: 1rem;">
              {{ loading ? 'VERIFYING...' : 'COMPLETE_UPLINK' }}
            </button>
            <button class="btn-ghost" (click)="twoFactorRequired = false" style="font-size: 9px; margin-top: 0.5rem;">CANCEL</button>
          </div>
        </ng-container>

        <!-- REGISTER MODE -->
        <ng-container *ngIf="mode === 'register'">
          <div class="form-group" *ngIf="!otpSent">
            <label>NEW_IDENTIFIER</label>
            <input type="email" [(ngModel)]="email" placeholder="email@atlash.io" [disabled]="loading">
            
            <label [style.color]="password && password.length < 8 ? '#ff4d4d' : null">
              SECURITY_KEY {{ password && password.length < 8 ? '(MIN_8_CHARS)' : '' }}
            </label>
            <input type="password" [(ngModel)]="password" placeholder="••••••••" [disabled]="loading"
                   [style.border-color]="password && password.length < 8 ? '#ff4d4d' : null">
            
            <button class="btn-accent" [disabled]="loading || !password || password.length < 8" (click)="sendOtp()" style="width: 100%; margin-top: 1rem;">
              {{ loading ? 'SENDING...' : 'SEND_VERIFICATION' }}
            </button>
          </div>

          <div class="form-group" *ngIf="otpSent">
            <label>VERIFICATION_CODE (SENT TO EMAIL)</label>
            <input type="text" [(ngModel)]="otp" placeholder="123456" [disabled]="loading">
            <button class="btn-accent" [disabled]="loading" (click)="register()" style="width: 100%; margin-top: 1rem;">
              {{ loading ? 'VERIFYING...' : 'VERIFY_&_CREATE' }}
            </button>
          </div>
        </ng-container>
        
        <div class="divider">
          <span>OR</span>
        </div>

        <div id="google-btn" style="display: flex; justify-content: center; margin-top: 0.5rem;"></div>

        <p class="status-msg" *ngIf="status">{{ status }}</p>
      </div>
    </div>
  `,
  styles: [`
    .login-shell { 
      height: 100vh; display: flex; align-items: center; justify-content: center; 
      background: #050505; font-family: 'Plus Jakarta Sans', sans-serif; 
      position: relative; overflow: hidden;
    }
    .background-blobs { position: absolute; width: 100%; height: 100%; z-index: 0; }
    .blob { position: absolute; border-radius: 50%; filter: blur(80px); opacity: 0.15; }
    .blob-1 { width: 400px; height: 400px; background: #00dc82; top: -100px; left: -100px; }
    .blob-2 { width: 300px; height: 300px; background: #00b368; bottom: -50px; right: -50px; }

    .login-card { 
      width: 320px; padding: 2.5rem; border-radius: 32px; 
      background: rgba(15, 15, 15, 0.7); 
      backdrop-filter: blur(20px);
      border: 1px solid rgba(255,255,255,0.08); 
      text-align: center; z-index: 1;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }
    .hero-title { font-size: 1.8rem; font-weight: 800; letter-spacing: -0.05em; color: #fff; margin-bottom: 0.4rem; }
    .hero-tagline { font-family: 'JetBrains Mono'; font-size: 8px; color: #00dc82; opacity: 0.6; letter-spacing: 0.2em; margin-bottom: 1.5rem; }
    
    .tabs { display: flex; gap: 0.5rem; margin-bottom: 1.5rem; background: rgba(0,0,0,0.3); padding: 0.3rem; border-radius: 12px; }
    .tabs button { flex: 1; background: transparent; border: none; color: #444; font-size: 10px; font-weight: 800; padding: 0.5rem; cursor: pointer; border-radius: 8px; transition: 0.3s; }
    .tabs button.active { background: #111; color: #00dc82; }

    input { width: 100%; background: rgba(0,0,0,0.3); border: 1px solid #222; padding: 0.9rem; border-radius: 16px; color: #fff; font-family: 'JetBrains Mono'; font-size: 11px; margin-bottom: 1rem; outline: none; transition: 0.3s; box-sizing: border-box; }
    input:focus { border-color: #00dc82; box-shadow: 0 0 15px rgba(0, 220, 130, 0.1); }
    label { display: block; font-size: 9px; font-weight: 800; color: #666; margin-bottom: 0.5rem; text-align: left; letter-spacing: 0.05em; }
    .btn-accent { 
      background: linear-gradient(145deg, #00dc82, #00b368); 
      color: #000; border: none; padding: 1rem; border-radius: 16px; 
      font-weight: 900; font-size: 11px; text-transform: uppercase;
      cursor: pointer; transition: 0.3s; 
      box-shadow: 0 5px 15px rgba(0, 220, 130, 0.2);
    }
    .btn-accent:hover:not(:disabled) { 
      transform: translateY(-2px); 
      box-shadow: 0 10px 25px rgba(0, 220, 130, 0.4); 
    }
    .btn-accent:disabled { 
      background: #222; color: #555; cursor: not-allowed; 
      transform: none; box-shadow: none; filter: grayscale(1);
    }
    input:disabled { opacity: 0.5; cursor: not-allowed; background: rgba(255,255,255,0.05); }
    .divider { margin: 1.2rem 0; position: relative; border-bottom: 1px solid #222; }
    .divider span { position: absolute; top: -10px; left: 50%; transform: translateX(-50%); background: #0a0a0a; padding: 0 10px; color: #444; font-size: 9px; font-weight: 800; }
    .status-msg { font-size: 10px; color: #00dc82; margin-top: 1rem; font-family: 'JetBrains Mono'; }
    .slideUp { animation: slideUp 0.8s cubic-bezier(0.16, 1, 0.3, 1); }
    @keyframes slideUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
  `]
})
export class LoginComponent implements OnInit, AfterViewInit {
  email = ''; password = ''; otp = ''; status = '';
  _mode: 'login' | 'register' = 'login';
  otpSent = false; loading = false;
  twoFactorRequired = false; // NEW STATE
  private clientId = '223317229642-r0pqllkbd3k26100i1ddrkqfb55nmrom.apps.googleusercontent.com';


  constructor(
    private api: MongoApiService, 
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  get mode() { return this._mode; }
  set mode(v: 'login' | 'register') {
    this._mode = v;
    this.otpSent = false;
    this.status = '';
    this.loading = false;
    this.cdr.detectChanges();
  }

  ngOnInit() {
    const user = localStorage.getItem('user');
    if (user) this.router.navigate(['/dashboard']);
  }

  ngAfterViewInit() {
    this.initGoogleAuth();
  }

  initGoogleAuth() {
    const google = (window as any).google;
    if (google) {
      google.accounts.id.initialize({
        client_id: this.clientId,
        callback: (response: any) => this.handleGoogleLogin(response)
      });
      google.accounts.id.renderButton(
        document.getElementById('google-btn'),
        { theme: 'dark', size: 'medium', width: 240, shape: 'pill' }
      );
    } else {
      setTimeout(() => this.initGoogleAuth(), 1000);
    }
  }

  handleGoogleLogin(response: any) {
    if (this.loading) return;
    this.loading = true;
    this.status = 'Authenticating with Google...';
    this.api.googleAuth(response.credential).subscribe({
      next: (res: any) => {
        this.loading = false;
        localStorage.setItem('user', JSON.stringify(res));
        this.router.navigate(['/dashboard']);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error(err);
        this.loading = false;
        this.status = 'Google Login Failed. Check origins.';
        this.cdr.detectChanges();
      }
    });
  }

  sendOtp() {
    if (!this.email || !this.password || this.loading) return;
    if (this.password.length < 8) {
      this.status = 'SECURITY_KEY_TOO_SHORT (MIN 8)';
      return;
    }
    this.loading = true;
    this.status = 'Sending Verification Code...';
    console.log('[UI] Sending OTP to:', this.email);
    
    this.api.registerOtp(this.email.trim()).subscribe({
      next: (res) => {
        console.log('[UI] OTP Success Response:', res);
        this.otpSent = true;
        this.loading = false;
        this.status = 'Code sent to ' + this.email;
        this.cdr.detectChanges(); // Paksa UI Update
        console.log('[UI] State otpSent is now:', this.otpSent);
      },
      error: (err) => {
        console.error('[UI] OTP Error:', err);
        this.loading = false;
        this.status = err.error?.error || 'Failed to send OTP';
        this.cdr.detectChanges();
      }
    });
  }

  register() {
    if (!this.otp || this.loading) return;
    this.loading = true;
    this.status = 'Verifying Code...';
    
    this.api.register({ 
      email: this.email.trim(), 
      password: this.password, 
      otp: this.otp.trim() 
    }).subscribe({
      next: (res: any) => {
        console.log('[UI] Register Success');
        this.loading = false;
        localStorage.setItem('user', JSON.stringify(res));
        this.router.navigate(['/dashboard']);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[UI] Register Error:', err);
        this.loading = false;
        this.status = err.error?.error || 'Registration Failed';
        this.cdr.detectChanges();
      }
    });
  }

  login() {
    if (!this.email || this.loading) return;
    if (this.password && this.password.length < 8) {
      this.status = 'SECURITY_KEY_INVALID (MIN 8)';
      return;
    }
    this.loading = true;
    this.status = 'Uplinking...';
    this.api.userLogin(this.email.trim(), this.password).subscribe({
      next: (res: any) => {
        this.loading = false;
        if (res.twoFactorRequired) {
          this.twoFactorRequired = true;
          this.status = '2FA_CODE_SENT';
          this.otp = '';
        } else {
          localStorage.setItem('user', JSON.stringify(res));
          this.router.navigate(['/dashboard']);
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.status = err.error?.error || 'Login Failed';
        this.cdr.detectChanges();
      }
    });
  }

  verify2FA() {
    if (!this.otp || this.loading) return;
    this.loading = true;
    this.status = 'Verifying 2FA...';
    this.api.verify2fa(this.email.trim(), this.otp.trim()).subscribe({
      next: (res: any) => {
        this.loading = false;
        localStorage.setItem('user', JSON.stringify(res));
        this.router.navigate(['/dashboard']);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.status = err.error?.error || '2FA Failed';
        this.cdr.detectChanges();
      }
    });
  }
}
