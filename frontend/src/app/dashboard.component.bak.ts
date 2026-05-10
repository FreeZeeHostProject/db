import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MongoApiService } from './mongo-api.service';

interface BotModule { name: string; enabled: boolean; }
interface Bot { _id?: string; name: string; platform: string; status: string; uptime: string; metrics: { messages_sent: number; errors: number; }; modules: BotModule[]; ownerEmail?: string; sessions?: any[]; botKey?: string; }
interface Toast { message: string; type: 'success' | 'error' | 'info'; id: number; }

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="elite-shell">
      <!-- ELITE NOTIFICATIONS -->
      <div class="toast-overlay">
        <div *ngFor="let t of toasts" class="toast-bubble glass slideInRight" [class]="t.type">
          <div class="t-accent"></div>
          <span class="t-icon">{{ t.type === 'success' ? '✓' : '!' }}</span>
          <span class="t-msg">{{ t.message }}</span>
        </div>
      </div>

      <!-- MASTER SIDEBAR (50px - Precision Alignment) -->
      <nav class="master-nav glass">
        <div class="nav-brand-area">
          <div class="brand-leaf" (click)="goHome()" title="Elite Hub">🍃</div>
        </div>
        
        <div class="nav-stack top">
          <div class="nav-item" [class.active]="view === 'explorer'" (click)="view = 'explorer'" title="Data Explorer">
            <svg class="icon-explorer" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            <div class="active-pill"></div>
          </div>
          <div class="nav-item" [class.active]="view === 'bots'" (click)="setViewToBots()" title="Bot Studio">
            <svg class="icon-bots" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"></path></svg>
            <div class="active-pill"></div>
          </div>
          <div class="nav-item" [class.active]="view === 'settings'" (click)="view = 'settings'" title="System Config">
            <svg class="icon-settings" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            <div class="active-pill"></div>
          </div>
          <!-- DEV PAGE (🛡️) -->
          <div class="nav-item admin-item" *ngIf="isAdmin" [class.active]="view === 'admin'" (click)="setViewToAdmin()" title="Security Control">
            <svg class="icon-admin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <div class="active-pill"></div>
          </div>
        </div>

        <div class="nav-stack bottom">
          <div class="nav-item" [class.active]="view === 'profile'" (click)="view = 'profile'" title="Profile Identity">
            <svg class="icon-profile" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            <div class="active-pill"></div>
          </div>
          <div class="nav-item logout-trigger" (click)="logout()" title="Secure Logout">
            <svg class="icon-logout" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
          </div>
        </div>
      </nav>

      <!-- DATA DRAWER (200px) -->
      <aside class="drawer glass" *ngIf="view === 'explorer'">
        <header class="d-header">INVENTORY <button class="refresh-btn" (click)="loadDatabases()">⟳</button></header>
        <div class="d-list scrollable">
          <div class="db-node-group staggered" *ngFor="let db of databases; let i = index" [style.animation-delay]="i * 0.05 + 's'">
            <div class="db-node" (click)="toggleDb(db.name)" [class.active]="selectedDb === db.name">
              <span class="chevron" [class.open]="expandedDbs.has(db.name)">›</span> {{ db.name }}
            </div>
            <div class="coll-stack" *ngIf="expandedDbs.has(db.name)">
              <div class="coll-node" *ngFor="let coll of collections[db.name]" 
                (click)="selectCollection(db.name, coll.name)"
                [class.active]="selectedColl === coll.name">
                :: {{ coll.name }}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <!-- MAIN STAGE -->
      <main class="stage">
        <header class="top-bar glass">
          <div class="breadcrumb">{{ view === 'home' ? 'ATLAS_CORE' : 'WORKSPACE' }} <span class="sep">/</span> <span class="loc slideUp">{{ getViewTitle() }}</span></div>
          <div class="session-badge glass" [class.is-admin]="isAdmin">
            <span class="dot-pulse"></span> {{ isAdmin ? 'DEVELOPER_CORE' : 'LIVE_SESSION' }}
          </div>
        </header>

        <div class="viewport scrollable content-fade">
          
          <!-- VIEW: ELITE HUB -->
          <div class="canvas-welcome slideUp" *ngIf="view === 'home'">
            <div class="welcome-container glass lift">
              <div class="hero-header">
                <div class="hero-leaf-large">🍃</div>
                <h1 class="hero-title">ATLAS STUDIO</h1>
                <p class="hero-tagline">Advanced MongoDB Command & Bot Orchestration Suite</p>
              </div>
              <div class="hero-grid">
                <div class="hero-card glass staggered" style="animation-delay: 0.1s">
                  <div class="c-accent"></div>
                  <h3>DATABASE_ENGINE</h3>
                  <p>Real-time CRUD orchestration. Direct secure proxy bridge to internal and external Atlas clusters.</p>
                </div>
                <div class="hero-card glass staggered" style="animation-delay: 0.2s">
                  <div class="c-accent"></div>
                  <h3>BOT_COMMAND_CENTER</h3>
                  <p>Unified terminal for Telegram, Discord, and WhatsApp Gateway. Control your nodes from one elite dashboard.</p>
                </div>
              </div>
              <div class="hero-credits glass pulse-border">
                <div class="cred-item"><span class="lbl">LEAD_ARCHITECT</span><span class="val accent-glow">FreeZeeHost</span></div>
                <div class="cred-sep"></div>
                <div class="cred-item"><span class="lbl">STATUS</span><span class="val">OPERATIONAL</span></div>
              </div>
              <div class="hero-action"><span class="arrow-blink">⇠</span> Select a tactical module from the sidebar.</div>
            </div>
          </div>

          <!-- VIEW: PROFILE -->
          <div class="canvas-profile slideUp" *ngIf="view === 'profile'">
            <div class="profile-card glass pulse-border">
              <div class="p-avatar">{{ userName ? userName.substring(0,1) : 'U' }}</div>
              <h2>Account Identity</h2>
              <p class="muted">{{ userEmail }}</p>
              <div class="p-form">
                <div class="field"><label>DISPLAY_NAME</label><input type="text" [(ngModel)]="newDisplayName"></div>
                <button class="btn-primary-wide glow-on-hover" (click)="updateName()" [disabled]="syncing">COMMIT_CHANGES</button>
              </div>
            </div>
          </div>

          <!-- VIEW: ADMIN CORE -->
          <div class="canvas-admin slideUp" *ngIf="view === 'admin'">
            <div class="admin-grid">
              <div class="card glass lift">
                <header class="c-head">ACTIVE_USER_SESSIONS</header>
                <div class="list-container scrollable">
                  <div class="u-row staggered" *ngFor="let u of adminUsers; let i = index" [style.animation-delay]="i * 0.05 + 's'">
                    <div class="u-meta"><div class="u-name">{{ u.name }}</div><div class="u-details"><span class="badge">IP: {{ u.ip }}</span></div></div>
                    <button class="wipe-btn" (click)="deleteUser(u._id)">WIPE</button>
                  </div>
                </div>
              </div>
              <div class="card glass lift full-width">
                <header class="c-head">SECURITY_STREAM_LOGS</header>
                <div class="log-stream scrollable">
                  <div class="log-line staggered" *ngFor="let l of adminLogs; let i = index" [style.animation-delay]="i * 0.02 + 's'">
                    <span class="ts">[{{ l.createdAt | date:'HH:mm' }}]</span><span class="ip">{{ l.ip }}</span><span class="evt">{{ l.type }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- VIEW: SETTINGS -->
          <div class="canvas-settings slideUp" *ngIf="view === 'settings'">
            <div class="config-panel glass pulse-border">
              <h2>Cluster Endpoint</h2>
              <div class="field">
                <label>MONGODB_URI_ENDPOINT</label>
                <input type="password" [(ngModel)]="tempUri">
              </div>
              <button class="btn-primary-wide glow-on-hover" (click)="updateUri()" [disabled]="syncing">INITIALIZE_SYNC</button>
            </div>
          </div>

          <!-- VIEW: DATA EXPLORER (ELITE INVENTORY) -->
          <div class="canvas-explorer slideUp" *ngIf="view === 'explorer' && selectedColl">
            <header class="explorer-header">
              <div class="eh-left">
                <h1>{{ selectedColl }}</h1>
                <span class="count-pill glass">{{ filteredDocuments.length }} NODES</span>
              </div>
              <div class="eh-right">
                <div class="search-buffer glass">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><circle cx="11" cy="11" r="8"></circle><line x1="21" x1="21" x2="16.65" y2="16.65"></line></svg>
                  <input type="text" [(ngModel)]="docSearch" placeholder="Filter buffer...">
                </div>
                <button class="btn-accent glow-on-hover" (click)="openAddModal()">+ New Entry</button>
              </div>
            </header>

            <div class="document-grid">
              <div class="doc-card glass lift staggered" *ngFor="let doc of filteredDocuments; let i = index" [style.animation-delay]="i * 0.05 + 's'">
                <div class="card-edge"></div>
                <header class="doc-header">
                  <span class="doc-id">HEX_REF: {{ doc._id }}</span>
                  <div class="doc-actions">
                    <button class="act-btn edit" (click)="editDoc(doc)" title="Edit Node">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="act-btn drop" (click)="deleteDoc(doc._id)" title="Drop Node">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                  </div>
                </header>
                <div class="doc-body">
                   <div class="json-readout">
                      <div class="json-row" *ngFor="let entry of getDocEntries(doc)">
                         <span class="j-key">{{ entry.key }}:</span>
                         <span class="j-val" [class.v-str]="entry.type === 'string'" [class.v-num]="entry.type === 'number'">{{ entry.value }}</span>
                      </div>
                   </div>
                </div>
              </div>
            </div>
          </div>

          <!-- EXPLORER EMPTY STATE -->
          <div class="canvas-welcome slideUp" *ngIf="view === 'explorer' && !selectedColl">
             <div class="welcome-container glass">
                <div class="hero-logo-small">📁</div>
                <h2>Inventory Explorer</h2>
                <p class="muted">Select a collection from the side drawer to begin document orchestration.</p>
             </div>
          </div>

          <!-- VIEW: BOTS -->
          <div class="canvas-bots slideUp" *ngIf="view === 'bots'">
            <div class="bot-inventory" *ngIf="!selectedBot">
              <header class="view-header">
                <h2>Bot Studio</h2>
                <button class="btn-accent glow-on-hover" (click)="openBotModal()">+ Register Bot</button>
              </header>
              <div class="bot-grid">
                <div class="bot-card glass lift staggered" *ngFor="let bot of bots; let i = index" (click)="selectBot(bot)" [style.animation-delay]="i * 0.05 + 's'">
                  <div class="status-dot" [class.on]="bot.status === 'active'"></div>
                  <div class="bot-platform">{{ bot.platform }}</div>
                  <h3 class="truncate">{{ bot.name }}</h3>
                  <div class="bot-link">Enter Terminal ›</div>
                </div>
              </div>
            </div>
            <div class="bot-console slideUp" *ngIf="selectedBot">
               <header class="c-header"><button class="back-link" (click)="selectedBot = null">← EXIT</button><div class="tag">TERMINAL_ACTIVE</div></header>
               <div class="terminal glass lift">
                  <div class="t-body scrollable"><div class="t-row" *ngFor="let log of terminalLogs"><span class="ts">[{{ log.time }}]</span> {{ log.message }}</div></div>
                  <div class="t-footer"><span>$</span><input type="text" [(ngModel)]="commandInput" (keyup.enter)="sendCommand()" placeholder="..."></div>
               </div>
            </div>
          </div>
        </div>
      </main>

      <!-- MODALS -->
      <div class="modal-overlay glass-overlay" *ngIf="showModal || showBotModal || showKeyModal" (click)="closeModals()">
        <div class="modal glass popIn" *ngIf="showModal" (click)="$event.stopPropagation()">
          <header class="m-header"><h3>MODIFY_OBJECT</h3></header>
          <div class="m-body"><textarea [(ngModel)]="docJson"></textarea></div>
          <div class="m-footer"><button class="btn-ghost" (click)="showModal = false">ABORT</button><button class="btn-accent" (click)="saveDoc()">COMMIT</button></div>
        </div>
        <div class="modal glass popIn bot-reg-modal" *ngIf="showBotModal" (click)="$event.stopPropagation()">
          <header class="m-header"><h3>REGISTER_BOT</h3></header>
          <div class="m-body">
            <div class="field"><label>NAME</label><input type="text" [(ngModel)]="tempBot.name"></div>
            <div class="field"><label>PLATFORM</label><select [(ngModel)]="tempBot.platform"><option value="Telegram">Telegram</option><option value="Discord">Discord</option></select></div>
            <div class="field"><label>TOKEN</label><input type="password" [(ngModel)]="tempBot.token"></div>
          </div>
          <div class="m-footer"><button class="btn-ghost" (click)="showBotModal = false">ABORT</button><button class="btn-accent" (click)="saveBot()">INITIALIZE</button></div>
        </div>
        <div class="modal glass popIn key-modal" *ngIf="showKeyModal" (click)="$event.stopPropagation()">
          <div class="success-icon">✓</div><h2>Node Ready</h2>
          <div class="key-display glass" (click)="copyToClipboard(generatedBotKey)">{{ generatedBotKey }} <span>⎘</span></div>
          <button class="btn-primary-wide" (click)="showKeyModal = false">DONE</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .elite-shell { display: flex; height: 100vh; width: 100vw; background: #000; overflow: hidden; position: relative; color: #fff; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 13px; }
    
    /* TOASTS */
    .toast-overlay { position: fixed; top: 1.5rem; right: 1.5rem; z-index: 9999; display: flex; flex-direction: column; gap: 0.6rem; }
    .toast-bubble { padding: 0.6rem 1.2rem; border-radius: 12px; font-weight: 700; background: rgba(10,10,10,0.8); backdrop-filter: blur(10px); min-width: 260px; display: flex; align-items: center; gap: 0.8rem; border: 1px solid rgba(255,255,255,0.05); }
    .t-accent { position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: #00dc82; }
    .toast-bubble.error .t-accent { background: #ff4d4d; }

    /* MASTER SIDEBAR - SYMMETRIC & KINETIC */
    .master-nav { width: 50px; display: flex; flex-direction: column; align-items: center; padding: 1.5rem 0; border-right: 1px solid rgba(255,255,255,0.1); z-index: 100; background: rgba(0,0,0,0.4); backdrop-filter: blur(25px); }
    .nav-brand-area { margin-bottom: 2.5rem; }
    .brand-leaf { font-size: 26px; cursor: pointer; transition: 0.5s; filter: drop-shadow(0 0 10px rgba(0,220,130,0.4)); animation: logoFloat 6s infinite ease-in-out; }
    .brand-leaf:hover { transform: scale(1.2) rotate(15deg); filter: drop-shadow(0 0 20px #00dc82); }

    .nav-stack { display: flex; flex-direction: column; align-items: center; gap: 0.8rem; width: 100%; }
    .nav-stack.bottom { margin-top: auto; }
    
    .nav-item { width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; color: #555; cursor: pointer; border-radius: 10px; transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); position: relative; }
    .nav-item svg { transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
    
    /* UNIQUE KINETIC HOVERS */
    .nav-item:hover { color: #fff; background: rgba(255,255,255,0.08); transform: scale(1.1) translateY(-2px); }
    .nav-item:hover .icon-settings { animation: spinIcon 2.5s linear infinite; color: #00dc82; }
    .nav-item:hover .icon-explorer { animation: breatheIcon 1.5s ease-in-out infinite; color: #00dc82; }
    .nav-item:hover .icon-bots { animation: layerFloat 1.5s ease-in-out infinite; color: #00dc82; }
    .nav-item:hover .icon-admin { animation: shieldShake 0.6s ease-in-out infinite; color: #ff4d4d; filter: drop-shadow(0 0 8px #ff4d4d); }
    .nav-item:hover .icon-profile { animation: profileTilt 1.5s ease-in-out infinite; color: #00dc82; }
    .nav-item.logout-trigger:hover .icon-logout { animation: ejectSlide 0.8s ease-in-out infinite; color: #ff4d4d; }

    .nav-item.active { color: #00dc82; background: rgba(0, 220, 130, 0.12); box-shadow: 0 0 15px rgba(0, 220, 130, 0.1); }
    .active-pill { position: absolute; left: -10px; width: 3px; height: 0; background: #00dc82; border-radius: 0 4px 4px 0; transition: height 0.3s ease; }
    .nav-item.active .active-pill { height: 18px; }

    /* KEYFRAMES */
    @keyframes spinIcon { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes breatheIcon { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.2); } }
    @keyframes layerFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
    @keyframes shieldShake { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-10deg); } 75% { transform: rotate(10deg); } }
    @keyframes profileTilt { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(15deg); } }
    @keyframes ejectSlide { 0% { transform: translateX(0); opacity: 1; } 50% { transform: translateX(5px); opacity: 0.5; } 100% { transform: translateX(0); opacity: 1; } }
    @keyframes logoFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
    
    /* ENHANCED EXPLORER */
    .explorer-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 2rem; padding: 0.5rem; }
    .eh-left h1 { font-size: 2.2rem; font-weight: 900; margin: 0; letter-spacing: -0.04em; }
    .count-pill { font-size: 9px; font-weight: 900; color: #666; padding: 2px 10px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.05); }
    .eh-right { display: flex; gap: 1rem; align-items: center; }
    .search-buffer { display: flex; align-items: center; gap: 0.8rem; padding: 0.4rem 1rem; border-radius: 12px; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.01); width: 220px; }
    .search-buffer input { background: transparent; border: none; font-size: 12px; color: #fff; outline: none; padding: 0; }
    .search-buffer svg { opacity: 0.4; }

    .document-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1.2rem; }
    .doc-card { border-radius: 20px; border: 1px solid rgba(255,255,255,0.05); overflow: hidden; position: relative; background: rgba(255,255,255,0.01); transition: 0.4s; }
    .card-edge { position: absolute; left: 0; top: 0; bottom: 0; width: 1px; background: linear-gradient(to bottom, transparent, #00dc82, transparent); opacity: 0.4; }
    .doc-header { padding: 0.8rem 1.2rem; background: rgba(0,0,0,0.2); border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center; }
    .doc-id { font-size: 9px; font-weight: 900; color: #444; font-family: 'JetBrains Mono'; }
    .act-btn { width: 24px; height: 24px; border-radius: 6px; border: none; background: transparent; cursor: pointer; color: #444; transition: 0.3s; display: flex; align-items: center; justify-content: center; }
    .act-btn:hover { background: rgba(255,255,255,0.05); color: #fff; }
    .act-btn.edit:hover { color: #00dc82; }
    .act-btn.drop:hover { color: #ff4d4d; }

    .json-readout { padding: 1.2rem; font-family: 'JetBrains Mono', monospace; font-size: 11px; line-height: 1.5; }
    .json-row { margin-bottom: 0.4rem; display: flex; gap: 0.6rem; border-bottom: 1px solid rgba(255,255,255,0.02); padding-bottom: 0.2rem; }
    .j-key { color: #00dc82; font-weight: 700; opacity: 0.8; }
    .j-val { color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .j-val.v-str { color: #fbbf24; }
    .j-val.v-num { color: #38bdf8; }

    /* MAIN AREA */
    .stage { flex: 1; display: flex; flex-direction: column; overflow: hidden; background: #000; }
    .top-bar { height: 50px; padding: 0 1.5rem; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); backdrop-filter: blur(15px); }
    .viewport { flex: 1; padding: 1.5rem; overflow-y: auto; scrollbar-width: none; }
    .viewport::-webkit-scrollbar { display: none; }
    .glass { backdrop-filter: blur(25px); background: rgba(0,0,0,0.3); }
    .lift { transition: 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
    .lift:hover { transform: translateY(-8px); border-color: rgba(0, 220, 130, 0.3); box-shadow: 0 20px 40px rgba(0,0,0,0.4); }
    .staggered { opacity: 0; animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    @keyframes slideUp { from { transform: translateY(30px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    @keyframes popIn { 0% { transform: scale(0.9); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
    .popIn { animation: popIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    .dot-pulse { width: 8px; height: 8px; background: #00dc82; border-radius: 50%; display: inline-block; margin-right: 0.6rem; animation: pulse 2s infinite; }
    @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(0,220,130,0.4); } 70% { box-shadow: 0 0 0 10px rgba(0,220,130,0); } 100% { box-shadow: 0 0 0 0 rgba(0,220,130,0); } }
    .drawer { width: 200px; border-right: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; background: rgba(0,0,0,0.2); }
    .d-header { padding: 1.5rem 1.2rem 0.8rem; font-size: 9px; font-weight: 900; color: #555; display: flex; justify-content: space-between; letter-spacing: 0.15em; }
    .refresh-btn { background: transparent; border: none; color: #555; cursor: pointer; transition: 0.3s; }
    .refresh-btn:hover { color: #fff; transform: rotate(180deg); }
    .db-node { padding: 0.6rem 1.2rem; cursor: pointer; color: #888; font-weight: 700; transition: 0.2s; border-radius: 8px; margin: 0 0.5rem; }
    .db-node:hover, .db-node.active { color: #fff; background: rgba(255,255,255,0.05); }
    .coll-node { padding: 0.4rem 1.2rem 0.4rem 2.2rem; font-size: 12px; color: #555; cursor: pointer; transition: 0.2s; }
    .coll-node:hover { color: #fff; }
    .coll-node.active { color: #00dc82; font-weight: 800; background: rgba(0, 220, 130, 0.05); }
    .chevron { display: inline-block; transition: 0.3s; opacity: 0.3; }
    .chevron.open { transform: rotate(90deg); color: #00dc82; opacity: 1; }
    .terminal { flex: 1; display: flex; flex-direction: column; background: #000; border-radius: 20px; border: 1px solid rgba(255,255,255,0.05); overflow: hidden; box-shadow: 0 30px 60px rgba(0,0,0,0.5); }
    .t-body { flex: 1; padding: 1.5rem; font-family: 'JetBrains Mono', monospace; color: #00dc82; font-size: 12px; line-height: 1.7; }
    .t-footer { padding: 1rem 1.5rem; background: rgba(255,255,255,0.02); display: flex; align-items: center; gap: 1rem; border-top: 1px solid rgba(255,255,255,0.05); }
    .t-footer input { flex: 1; background: transparent; border: none; color: #fff; outline: none; font-family: 'JetBrains Mono'; font-size: 13px; }
    .admin-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
    .card { padding: 2rem; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.01); }
    .c-head { font-size: 11px; font-weight: 900; color: #00dc82; letter-spacing: 0.15em; margin-bottom: 2rem; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 0.8rem; }
    .list-container { height: 320px; overflow-y: auto; }
    .u-row { display: flex; justify-content: space-between; align-items: center; padding: 1rem 0; border-bottom: 1px solid rgba(255,255,255,0.05); }
    .u-name { font-weight: 700; font-size: 14px; }
    .badge { font-size: 8px; background: #111; padding: 2px 8px; border-radius: 4px; color: #555; }
    .badge.link { color: #00dc82; background: rgba(0,220,130,0.05); cursor: pointer; }
    .wipe-btn { background: rgba(255,77,77,0.1); color: #ff4d4d; border: none; padding: 0.4rem 1rem; border-radius: 8px; font-weight: 800; font-size: 9px; cursor: pointer; }
    .log-stream { height: 250px; font-family: 'JetBrains Mono'; color: #444; font-size: 11px; }
    .welcome-container { max-width: 720px; width: 100%; padding: 4rem 3rem; border-radius: 40px; text-align: center; border: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.01); backdrop-filter: blur(15px); }
    .hero-leaf-large { font-size: 4.5rem; margin-bottom: 1rem; filter: drop-shadow(0 0 30px #00dc82); animation: logoFloat 6s infinite ease-in-out; }
    .hero-title { font-size: 4.2rem; font-weight: 900; letter-spacing: -0.06em; margin-bottom: 0.5rem; background: linear-gradient(to bottom, #fff 40%, #555); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .hero-tagline { font-size: 13px; font-weight: 700; color: #666; letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 4rem; }
    .hero-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 4rem; }
    .hero-card { padding: 2rem; border-radius: 24px; text-align: left; border: 1px solid rgba(255,255,255,0.03); background: rgba(255,255,255,0.01); position: relative; overflow: hidden; }
    .c-accent { position: absolute; left: 0; top: 0; bottom: 0; width: 2px; background: #00dc82; opacity: 0.4; }
    .hero-credits { display: flex; align-items: center; justify-content: center; gap: 2.5rem; padding: 1.2rem 2.5rem; border-radius: 50px; background: rgba(0, 220, 130, 0.04); margin-bottom: 2rem; border: 1px solid rgba(0, 220, 130, 0.1); }
    .accent-glow { color: #00dc82 !important; text-shadow: 0 0 10px rgba(0, 220, 130, 0.5); }
    .cred-item .lbl { font-size: 8px; font-weight: 900; color: #666; letter-spacing: 0.2em; }
    .cred-item .val { font-size: 15px; font-weight: 800; color: #fff; }
    .cred-sep { width: 1px; height: 30px; background: rgba(255,255,255,0.1); }
    .hero-action { font-size: 11px; font-weight: 800; color: #444; display: flex; align-items: center; justify-content: center; gap: 0.8rem; }
    .arrow-blink { color: #00dc82; animation: blink 2s infinite; font-size: 16px; }
    .modal { width: 90%; max-width: 600px; padding: 2.5rem; border-radius: 28px; background: rgba(10,10,10,0.9); border: 1px solid rgba(255,255,255,0.1); }
    .btn-primary-wide { width: 100%; background: #fff; color: #000; padding: 0.8rem; border: none; border-radius: 12px; font-weight: 800; font-size: 13px; margin-top: 1.5rem; cursor: pointer; }
    input, select, textarea { width: 100%; background: #000; border: 1px solid rgba(255,255,255,0.1); padding: 0.8rem; border-radius: 12px; color: #fff; outline: none; font-size: 13px; }
    .btn-accent { background: #fff; color: #000; border: none; padding: 0.6rem 1.4rem; border-radius: 10px; font-weight: 800; font-size: 12px; cursor: pointer; transition: 0.3s; }
  `]
})
export class DashboardComponent implements OnInit {
  view: 'home' | 'explorer' | 'bots' | 'settings' | 'admin' | 'profile' = 'home';
  uri = ''; tempUri = ''; syncing = false;
  userRole = 'user'; userEmail = ''; userName = ''; newDisplayName = ''; isAdmin = false;
  databases: any[] = []; collections: { [key: string]: any[] } = {}; expandedDbs = new Set<string>();
  selectedDb = ''; selectedColl = ''; documents: any[] = []; bots: Bot[] = []; selectedBot: Bot | null = null;
  terminalLogs: {time: string, message: string}[] = [];
  commandInput = ''; showModal = false; showBotModal = false; showKeyModal = false; docJson = ''; generatedBotKey = ''; editingDocId: string | null = null; tempBot: any = { name: '', token: '', platform: 'Telegram' };
  adminUsers: any[] = []; blocklist: any[] = []; adminLogs: any[] = []; newBlockIp = '';
  toasts: Toast[] = []; private toastCounter = 0;
  selectedUserEmail = ''; selectedUserName = '';
  docSearch = '';

  constructor(private api: MongoApiService, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      this.userEmail = (user.email || '').toLowerCase().trim();
      this.userName = user.name || '';
      this.newDisplayName = this.userName;
      const admins = ['freezeehost@gmail.com', 'freezeehost@mail.com'];
      this.isAdmin = admins.includes(this.userEmail) || this.userEmail.includes('freezeehost');
    }
    this.uri = localStorage.getItem('mongo_uri') || '';
    this.tempUri = this.uri;
    if (!userStr && !this.uri) { this.router.navigate(['/login']); return; }
    if (this.uri) { 
      this.api.login(this.uri, this.userEmail).subscribe({ 
        next: () => { this.loadDatabases(); this.cdr.detectChanges(); }, 
        error: () => this.showNotify('Session Expired', 'error') 
      }); 
    }
    this.loadBots();
    if (this.isAdmin) { this.loadAdminData(); }
  }

  get filteredDocuments() {
    if (!this.docSearch) return this.documents;
    const s = this.docSearch.toLowerCase();
    return this.documents.filter(d => JSON.stringify(d).toLowerCase().includes(s));
  }

  getDocEntries(doc: any) {
    const { _id, ...rest } = doc;
    return Object.entries(rest).map(([key, value]) => ({
      key,
      value: typeof value === 'object' ? JSON.stringify(value) : value,
      type: typeof value
    }));
  }

  showNotify(message: string, type: 'success' | 'error' | 'info' = 'success') {
    const id = this.toastCounter++;
    this.toasts.push({ message, type, id });
    this.cdr.detectChanges();
    setTimeout(() => { this.toasts = this.toasts.filter(t => t.id !== id); this.cdr.detectChanges(); }, 4000);
  }

  copyToClipboard(text: string) { navigator.clipboard.writeText(text).then(() => this.showNotify('Copied', 'success')); }
  goHome() { this.view = 'home'; this.selectedColl = ''; this.cdr.detectChanges(); }
  setViewToAdmin() { this.view = 'admin'; this.loadAdminData(); }
  loadAdminData() { 
    this.api.getAdminUsers().subscribe(res => { this.adminUsers = res; this.cdr.detectChanges(); }); 
    this.api.getAdminBlocklist().subscribe(res => { this.blocklist = res; this.cdr.detectChanges(); }); 
    this.api.getAdminLogs().subscribe(res => { this.adminLogs = res; this.cdr.detectChanges(); }); 
  }

  updateUri() {
    if (!this.tempUri) return;
    this.syncing = true;
    this.api.login(this.tempUri, this.userEmail).subscribe({
      next: () => { this.uri = this.tempUri; localStorage.setItem('mongo_uri', this.uri); this.syncing = false; this.showNotify('Synced', 'success'); this.loadDatabases(); },
      error: () => { this.syncing = false; this.showNotify('Failed', 'error'); }
    });
  }

  updateName() {
    if (!this.newDisplayName) return;
    this.syncing = true;
    this.api.updateProfile(this.userEmail, this.newDisplayName).subscribe({
      next: () => {
        this.userName = this.newDisplayName;
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        user.name = this.userName;
        localStorage.setItem('user', JSON.stringify(user));
        this.syncing = false;
        this.showNotify('Updated', 'success');
      },
      error: () => { this.syncing = false; this.showNotify('Error', 'error'); }
    });
  }

  getViewTitle() {
    if (this.view === 'home') return 'HUB';
    if (this.view === 'profile') return 'PROFILE';
    if (this.view === 'admin') return 'SECURITY';
    if (this.view === 'settings') return 'CONFIG';
    if (this.view === 'bots') return this.selectedBot ? this.selectedBot.name.toUpperCase() : 'BOTS';
    return this.selectedColl ? this.selectedColl.toUpperCase() : 'EXPLORER';
  }

  deleteUser(id: string) { if(confirm('Wipe?')) this.api.deleteAdminUser(id).subscribe(() => this.loadAdminData()); }
  blockIp() { if(this.newBlockIp) this.api.blockIp(this.newBlockIp).subscribe(() => { this.newBlockIp = ''; this.loadAdminData(); }); }
  unblockIp(ip: string) { this.api.unblockIp(ip).subscribe(() => this.loadAdminData()); }
  setViewToBots() { this.view = 'bots'; this.selectedBot = null; this.loadBots(); this.cdr.detectChanges(); }
  loadDatabases() { this.api.getDatabases().subscribe(dbs => { this.databases = dbs; this.cdr.detectChanges(); }); }
  loadBots() { this.api.getDocuments('studio_data', 'bots').subscribe({ next: (res: any) => { this.bots = res.documents; this.cdr.detectChanges(); }, error: () => this.bots = [] }); }
  selectUserWorkspace(user: any) { this.selectedUserEmail = user.email; this.selectedUserName = user.name; this.cdr.detectChanges(); }
  get filteredBots() { return this.isAdmin && this.selectedUserEmail ? this.bots.filter(b => b.ownerEmail === this.selectedUserEmail) : this.bots.filter(b => b.ownerEmail === this.userEmail); }
  selectBot(bot: Bot) { this.selectedBot = bot; this.terminalLogs = [{ time: new Date().toLocaleTimeString(), message: `Terminal active.` }]; this.cdr.detectChanges(); }
  toggleModule(mod: any) { mod.enabled = !mod.enabled; this.api.updateDocument('studio_data', 'bots', this.selectedBot!._id!, this.selectedBot).subscribe(); }
  sendCommand() { if (!this.commandInput.trim()) return; this.terminalLogs.push({ time: new Date().toLocaleTimeString(), message: `EXEC: ${this.commandInput}` }); this.api.createDocument('studio_data', 'commands', { bot_id: this.selectedBot?._id, command: this.commandInput, status: 'pending', createdAt: new Date() }).subscribe(); this.commandInput = ''; }
  toggleDb(dbName: string) { if (this.expandedDbs.has(dbName)) this.expandedDbs.delete(dbName); else { this.expandedDbs.add(dbName); if (!this.collections[dbName]) this.api.getCollections(dbName).subscribe(colls => { this.collections[dbName] = colls; this.cdr.detectChanges(); }); } }
  selectCollection(dbName: string, collName: string) { this.selectedDb = dbName; this.selectedColl = collName; this.api.getDocuments(dbName, collName).subscribe(res => { this.documents = res.documents; this.cdr.detectChanges(); }); }
  openBotModal() { this.tempBot = { name: '', token: '', platform: 'Telegram' }; this.showBotModal = true; }
  saveBot() { const user = JSON.parse(localStorage.getItem('user') || '{}'); const newBot = { ...this.tempBot, ownerEmail: user.email, status: 'active', metrics: { messages_sent: 0, errors: 0 }, modules: [{ name: 'Auto Response', enabled: true }], sessions: [{ name: 'Default', is_current: true }] }; this.api.createDocument('studio_data', 'bots', newBot).subscribe((res: any) => { this.showBotModal = false; this.generatedBotKey = res.botKey; this.showKeyModal = true; this.loadBots(); }); }
  closeModals() { this.showModal = false; this.showBotModal = false; this.showKeyModal = false; }
  logout() { localStorage.clear(); this.router.navigate(['/login']); }
  openAddModal() { this.editingDocId = null; this.docJson = '{}'; this.showModal = true; }
  editDoc(doc: any) { this.editingDocId = doc._id; const { _id, ...rest } = doc; this.docJson = JSON.stringify(rest, null, 2); this.showModal = true; }
  saveDoc() { try { const doc = JSON.parse(this.docJson); const obs = this.editingDocId ? this.api.updateDocument(this.selectedDb, this.selectedColl, this.editingDocId, doc) : this.api.createDocument(this.selectedDb, this.selectedColl, doc); obs.subscribe(() => { this.showModal = false; this.selectCollection(this.selectedDb, this.selectedColl); }); } catch(e) { this.showNotify('JSON Error', 'error'); } }
  deleteDoc(id: string) { if(confirm('Drop?')) this.api.deleteDocument(this.selectedDb, this.selectedColl, id).subscribe(() => this.selectCollection(this.selectedDb, this.selectedColl)); }
}
