import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="err-container glass fadeIn">
      <div class="glitch" data-text="404">404</div>
      <h1>TERMINAL_NOT_FOUND</h1>
      <p>The requested data node does not exist in the current cluster.</p>
      <button routerLink="/dashboard">RE-ROUTE TO CORE</button>
    </div>
  `,
  styles: [`
    .err-container {
      height: 100vh; width: 100vw;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      background: #000; color: #fff;
      text-align: center;
    }
    .glitch {
      font-size: 8rem; font-weight: 900;
      color: var(--accent, #00dc82);
      letter-spacing: -5px;
      animation: glitch 1s linear infinite;
    }
    h1 { font-size: 1.5rem; letter-spacing: 0.3em; margin: 1rem 0; opacity: 0.8; }
    p { color: #666; margin-bottom: 2rem; }
    button {
      background: transparent; border: 1px solid #333;
      color: #fff; padding: 0.8rem 2rem; border-radius: 30px;
      font-weight: 700; cursor: pointer; transition: 0.3s;
    }
    button:hover { background: #fff; color: #000; border-color: #fff; }
    @keyframes glitch {
      0% { transform: translate(0); }
      20% { transform: translate(-2px, 2px); }
      40% { transform: translate(-2px, -2px); }
      60% { transform: translate(2px, 2px); }
      80% { transform: translate(2px, -2px); }
      100% { transform: translate(0); }
    }
  `]
})
export class NotFoundComponent {}
