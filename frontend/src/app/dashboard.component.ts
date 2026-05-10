import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MongoApiService } from './mongo-api.service';

interface Bot { 
  _id?: string; name: string; platform: string; status: string; 
  metrics: { messages_sent: number; errors: number; }; 
  modules: {name:string; enabled:boolean}[]; 
  ownerEmail?: string; botKey?: string; uptime?: string;
  description?: string; globalAccess?: boolean;
}
interface Toast { message: string; type: 'success' | 'error' | 'info'; id: number; }

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  view: 'home' | 'explorer' | 'bots' | 'admin' | 'profile' = 'explorer';
  uri = ''; isAdmin = false;
  userEmail = ''; userName = ''; newDisplayName = ''; profilePic = '';
  newProfilePic = ''; uploading = false;
  
  // SECURITY
  oldPassword = ''; newPassword = ''; twoFactorEnabled = false;
  
  // DATABASE
  databases: any[] = []; collections: { [key: string]: any[] } = {}; expandedDbs = new Set<string>();
  selectedDb = ''; selectedColl = ''; documents: any[] = []; 
  
  // BOTS
  bots: Bot[] = []; 
  selectedBot: Bot | null = null;
  botSubView: 'terminal' | 'config' | 'sessions' | 'broadcast' | 'metrics' = 'terminal';
  private botPolling: any;
  terminalLogs: {time: string, message: string, type?: string}[] = []; commandInput = '';
  terminalLoading = false; // ANTI-SPAM STATE
  showModal = false; showBotModal = false; showKeyModal = false;
  docJson: string = ''; generatedBotKey: string = ''; generatedBotUrl: string = ''; editingDocId: string | null = null;
  tempBot: any = { name: '', platform: 'Telegram', description: '', globalAccess: false };
  activeSessions: any[] = [];

  // BROADCAST
  broadcastTarget: 'all' | 'groups' | 'private' = 'all';
  broadcastMessage = '';
  broadcastProgress = 0;
  isBroadcasting = false;

  // METRICS
  latency = 45;
  memoryUsage = 120;
  healthScore = 98;
  latencyHistory: number[] = [40, 42, 45, 38, 50, 44, 45];

  // TOASTS
  toasts: Toast[] = []; private toastCounter = 0; private toastQueue: Toast[] = []; private isToastShowing = false;
  adminUsers: any[] = []; adminLogs: any[] = [];
  
  // BUTTON INTERACTION
  clickedBtnId: string | null = null;
  btnLoadingId: string | null = null;

  constructor(public api: MongoApiService, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    const savedUser = localStorage.getItem('user');
    const savedUri = localStorage.getItem('mongo_uri');

    if (savedUser) {
      const u = JSON.parse(savedUser);
      this.userEmail = String(u.email || '').toLowerCase();
      this.userName = u.name || '';
      this.profilePic = u.profilePic || '';
      this.twoFactorEnabled = !!u.twoFactorEnabled;
      this.newDisplayName = this.userName;
      this.newProfilePic = this.profilePic;
      
      const admins = ['freezeehost@gmail.com', 'freezeehost@mail.com'];
      this.isAdmin = admins.includes(this.userEmail) || this.userEmail.includes('freezeehost');
    }

    if (savedUri) {
      this.uri = savedUri;
      this.api.login(this.uri, this.userEmail).subscribe({
        next: () => { this.loadDatabases(); this.cdr.detectChanges(); },
        error: () => console.warn('Cluster Link Dormant')
      });
    }

    this.loadBots();
    
    // Fake real-time metrics update
    setInterval(() => {
      if (this.selectedBot && this.botSubView === 'metrics') {
        this.latency = Math.floor(30 + Math.random() * 30);
        this.memoryUsage = Math.floor(100 + Math.random() * 50);
        this.latencyHistory.push(this.latency);
        if (this.latencyHistory.length > 20) this.latencyHistory.shift();
        this.cdr.detectChanges();
      }
    }, 2000);
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.uploading = true;
      this.showNotify('Synchronizing Media...', 'info');
      this.api.uploadToCatbox(file).subscribe({
        next: (res: any) => {
          this.newProfilePic = res.url;
          this.uploading = false;
          this.showNotify('Media Host Bound', 'success');
          this.cdr.detectChanges();
        },
        error: () => { this.uploading = false; this.showNotify('Media Uplink Error', 'error'); }
      });
    }
  }

  saveClusterConfig() {
    if (!this.uri.trim()) return;
    localStorage.setItem('mongo_uri', this.uri.trim());
    this.api.login(this.uri, this.userEmail).subscribe({
      next: () => { this.loadDatabases(); this.showNotify('Cluster Synchronized', 'success'); this.cdr.detectChanges(); },
      error: () => this.showNotify('Uplink Refused', 'error')
    });
  }

  updateName() { 
    if (this.uploading) return;
    this.userName = this.newDisplayName;
    this.profilePic = this.newProfilePic;
    const user = { email: this.userEmail, name: this.userName, profilePic: this.profilePic };
    localStorage.setItem('user', JSON.stringify(user));
    this.showNotify('Identity Locked Locally', 'success');
    this.api.updateProfile(this.userEmail, this.userName, this.profilePic).subscribe({
      next: () => this.showNotify('Identity Cloud Synced', 'success'),
      error: () => console.warn('Cloud Sync Unavailable - Local Preserved.')
    });
    this.cdr.detectChanges();
  }

  updatePassword() {
    if (!this.oldPassword || !this.newPassword) return;
    if (this.newPassword.length < 8) { this.showNotify('New password too short (min 8)', 'error'); return; }
    this.api.changePassword(this.userEmail, this.oldPassword, this.newPassword).subscribe({
      next: () => { this.showNotify('Password Updated', 'success'); this.oldPassword = ''; this.newPassword = ''; },
      error: (err) => this.showNotify(err.error?.error || 'Update Failed', 'error')
    });
  }

  toggle2FA() {
    const newState = !this.twoFactorEnabled;
    this.api.toggle2fa(this.userEmail, newState).subscribe({
      next: () => {
        this.twoFactorEnabled = newState;
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        user.twoFactorEnabled = newState;
        localStorage.setItem('user', JSON.stringify(user));
        this.showNotify(`2FA ${newState ? 'Enabled' : 'Disabled'}`, 'success');
      },
      error: () => this.showNotify('2FA Toggle Failed', 'error')
    });
  }

  showNotify(message: string, type: 'success' | 'error' | 'info' = 'success') {
    const toast: Toast = { message, type, id: this.toastCounter++ };
    this.toastQueue.push(toast);
    this.processToastQueue();
  }

  private processToastQueue() {
    if (this.isToastShowing || this.toastQueue.length === 0) return;
    this.isToastShowing = true;
    const currentToast = this.toastQueue.shift()!;
    this.toasts = [currentToast];
    this.cdr.detectChanges();
    setTimeout(() => {
      this.toasts = [];
      this.isToastShowing = false;
      this.cdr.detectChanges();
      setTimeout(() => this.processToastQueue(), 300);
    }, 3000);
  }

  handleBtnInteraction(btnId: string, action: Function) {
    if (this.btnLoadingId) return;
    this.clickedBtnId = btnId;
    this.cdr.detectChanges();
    setTimeout(() => {
      this.clickedBtnId = null;
      this.btnLoadingId = btnId;
      this.cdr.detectChanges();
      action();
      setTimeout(() => {
        this.btnLoadingId = null;
        this.cdr.detectChanges();
      }, 1500);
    }, 500);
  }

  copyToClipboard(text: string) { 
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => this.showNotify('Buffer Updated', 'info')); 
  }

  goHome() { this.view = 'home'; this.selectedColl = ''; this.cdr.detectChanges(); }
  setViewToAdmin() { this.view = 'admin'; this.loadAdminData(); }
  setViewToBots() { this.view = 'bots'; this.selectedBot = null; this.loadBots(); }
  loadDatabases() { this.api.getDatabases().subscribe(dbs => { this.databases = dbs; this.cdr.detectChanges(); }); }
  loadBots() { this.api.getDocuments('studio_auth', 'bots').subscribe({ next: (res: any) => { this.bots = res.documents.filter((b:any) => this.isAdmin || b.ownerEmail === this.userEmail); this.cdr.detectChanges(); }, error: () => this.bots = [] }); }
  
  loadAdminData() { 
    this.api.getAdminUsers().subscribe(res => this.adminUsers = res); 
    this.api.getAdminLogs().subscribe(res => this.adminLogs = res); 
  }

  toggleBlacklist(user: any) {
    const newStatus = !user.isBlacklisted;
    this.api.toggleBlacklist(user.email, newStatus).subscribe({
      next: () => {
        user.isBlacklisted = newStatus;
        this.showNotify(`User ${newStatus ? 'Blacklisted' : 'Whitelisted'}`, newStatus ? 'error' : 'success');
      },
      error: () => this.showNotify('Action Failed', 'error')
    });
  }

  selectBot(bot: Bot) { 
    this.selectedBot = bot; 
    this.botSubView = 'terminal';
    this.terminalLogs = [{ time: new Date().toLocaleTimeString(), message: 'Uplink established. Syncing history...' }]; 
    this.refreshBotData();
    
    if (this.botPolling) clearInterval(this.botPolling);
    this.botPolling = setInterval(() => this.refreshBotData(), 5000);

    this.showNotify(`Linked: ${bot.name}`, 'success'); 
    this.cdr.detectChanges(); 
  }

  refreshBotData() {
    if (!this.selectedBot) { if (this.botPolling) clearInterval(this.botPolling); return; }
    
    // Refresh Logs
    this.api.getDocuments('studio_auth', 'commands').subscribe({
      next: (res: any) => {
        let logs = res.documents
          .filter((c: any) => c.bot_id === this.selectedBot?._id)
          .slice(-30)
          .map((c: any) => ({ 
            time: new Date(c.createdAt || Date.now()).toLocaleTimeString(), 
            message: `LOG:: [${c.status || 'DONE'}] ${c.command}`,
            type: c.command.includes('RESTART') ? 'system-log' : ''
          }));
        
        this.terminalLogs = logs;
        this.cdr.detectChanges();
      }
    });

    // Refresh Sessions
    this.api.getDocuments('studio_auth', 'sessions').subscribe({
      next: (res: any) => {
        this.activeSessions = res.documents.filter((s: any) => s.bot_id === this.selectedBot?._id);
        
        // Cek jika bot benar-benar offline (tidak ada sesi dalam 1 menit terakhir)
        const isOffline = this.activeSessions.length === 0;
        if (isOffline && !this.terminalLogs.some(l => l.message.includes('NODE_DISCONNECTED'))) {
           this.terminalLogs.push({
             time: new Date().toLocaleTimeString(),
             message: 'CRITICAL:: NODE_DISCONNECTED - WAITING_FOR_UPLINK...',
             type: 'error-log'
           });
        }
        this.cdr.detectChanges();
      }
    });
  }

  saveBotConfig() {
    if (!this.selectedBot) return;
    this.api.updateDocument('studio_auth', 'bots', this.selectedBot._id!, this.selectedBot).subscribe({
      next: () => this.showNotify('Configuration Deployed', 'success'),
      error: () => this.showNotify('Deploy Failed', 'error')
    });
  }

  toggleBotStatus(forceActive?: boolean) {
    if (!this.selectedBot) return;
    const currentStatus = this.selectedBot.status;
    const newStatus = forceActive !== undefined ? (forceActive ? 'active' : 'paused') : (currentStatus === 'active' ? 'paused' : 'active');
    this.selectedBot.status = newStatus;
    this.api.updateDocument('studio_auth', 'bots', this.selectedBot._id!, this.selectedBot).subscribe({
      next: () => { this.showNotify(`Node ${newStatus === 'active' ? 'Activated' : 'Suspended'}`, newStatus === 'active' ? 'success' : 'error'); this.cdr.detectChanges(); }
    });
  }

  restartBot() {
    if (!this.selectedBot) return;
    this.terminalLogs.push({ time: new Date().toLocaleTimeString(), message: 'SYSTEM:: RESTART_SEQUENCE_INITIATED' });
    const payload = { bot_id: this.selectedBot._id, command: 'RESTART_NODE', status: 'pending', createdAt: new Date() };
    this.api.createDocument('studio_auth', 'commands', payload).subscribe({
      next: () => { this.showNotify('Restart Command Deployed', 'info'); if (this.selectedBot?.status !== 'active') this.toggleBotStatus(true); }
    });
  }

  runMacro(cmd: string) {
    this.commandInput = cmd;
    this.sendCommand();
  }

  startBroadcast() {
    if (!this.broadcastMessage || !this.selectedBot) return;
    this.isBroadcasting = true;
    this.broadcastProgress = 0;
    this.showNotify('Transmission Started', 'info');

    // Simulate transmission progress
    const interval = setInterval(() => {
      this.broadcastProgress += Math.floor(Math.random() * 20);
      if (this.broadcastProgress >= 100) {
        this.broadcastProgress = 100;
        clearInterval(interval);
        this.isBroadcasting = false;
        this.broadcastMessage = '';
        this.showNotify('Transmission Complete', 'success');
        
        // Save to command history as broadcast
        this.api.createDocument('studio_auth', 'commands', { 
          bot_id: this.selectedBot?._id, 
          command: `BROADCAST [${this.broadcastTarget.toUpperCase()}]: ${this.broadcastMessage.substring(0, 20)}...`,
          status: 'broadcast_success',
          createdAt: new Date()
        }).subscribe();
      }
      this.cdr.detectChanges();
    }, 600);
  }

  toggleModule(mod: any) { 
    mod.enabled = !mod.enabled; 
    this.api.updateDocument('studio_auth', 'bots', this.selectedBot!._id!, this.selectedBot).subscribe({
      next: () => this.showNotify(`Module ${mod.name} ${mod.enabled ? 'Enabled' : 'Disabled'}`, 'info')
    });
  }

  sendCommand() { 
    if (!this.commandInput.trim() || !this.selectedBot || this.terminalLoading) return; 
    
    const cmd = this.commandInput.trim();
    this.terminalLoading = true; // LOCK TERMINAL
    this.terminalLogs.push({ time: new Date().toLocaleTimeString(), message: `EXEC: ${cmd}` }); 
    
    const payload = { bot_id: this.selectedBot._id, command: cmd, status: 'pending', createdAt: new Date() };
    this.api.createDocument('studio_auth', 'commands', payload).subscribe({
      next: () => {
        // Cooldown 1.5 detik sebelum bisa kirim lagi
        setTimeout(() => {
          this.terminalLoading = false;
          this.cdr.detectChanges();
        }, 1500);
      },
      error: () => {
        this.terminalLoading = false;
        this.showNotify('Command Failed', 'error');
      }
    }); 
    
    this.commandInput = ''; 
    this.cdr.detectChanges();
  }
  
  openBotModal() { this.tempBot = { name: '', platform: 'Telegram', description: '', globalAccess: false }; this.showBotModal = true; }
  saveBot() { 
    const newBot = { 
      ...this.tempBot, 
      ownerEmail: this.userEmail, 
      status: 'active', 
      metrics: { messages_sent: 0, errors: 0 }, 
      modules: [{ name: 'Core', enabled: true }, { name: 'Auto_Reply', enabled: false }, { name: 'Broadcast', enabled: false }] 
    }; 
    this.api.createDocument('studio_auth', 'bots', newBot).subscribe((res: any) => { 
      this.showBotModal = false; 
      this.generatedBotKey = res.botKey || ''; 
      this.generatedBotUrl = `https://databse.freezeehost.my.id/tokens/${this.generatedBotKey}`;
      this.showKeyModal = true; 
      this.loadBots(); 
      this.showNotify('Node Provisioned', 'success'); 
    }); 
  }
  
  toggleDb(dbName: string) { if (this.expandedDbs.has(dbName)) { this.expandedDbs.delete(dbName); } else { this.expandedDbs.add(dbName); if (!this.collections[dbName]) { this.api.getCollections(dbName).subscribe(c => { this.collections[dbName] = c; this.cdr.detectChanges(); }); } } }
  selectCollection(db: string, coll: string) { this.selectedDb = db; this.selectedColl = coll; this.api.getDocuments(db, coll).subscribe(res => { this.documents = res.documents; this.showNotify(`Objects Loaded: ${res.documents.length}`, 'info'); this.cdr.detectChanges(); }); }
  
  logout() { if (this.botPolling) clearInterval(this.botPolling); this.showNotify('Connection Terminated', 'error'); setTimeout(() => { localStorage.clear(); this.router.navigate(['/login']); }, 800); }
  closeModals() { this.showModal = false; this.showBotModal = false; this.showKeyModal = false; }
  getViewTitle() { if (this.view === 'home') return 'HUB'; if (this.view === 'bots') return this.selectedBot ? this.selectedBot.name.toUpperCase() : 'BOTS'; return this.selectedColl ? this.selectedColl.toUpperCase() : 'EXPLORER'; }
  
  deleteDoc(id: string) { if(confirm('DROP PROTOCOL?')) this.api.deleteDocument(this.selectedDb || 'studio_auth', this.selectedColl || 'bots', id).subscribe(() => { this.showNotify('Protocol Executed', 'error'); if (this.view === 'bots') { this.selectedBot = null; this.loadBots(); } else { this.selectCollection(this.selectedDb, this.selectedColl); } }); }
  openAddModal() { this.editingDocId = null; this.docJson = '{}'; this.showModal = true; }
  editDoc(doc: any) { this.editingDocId = doc._id; const { _id, ...rest } = doc; this.docJson = JSON.stringify(rest, null, 2); }
  saveDoc() { try { const doc = JSON.parse(this.docJson); const obs = this.editingDocId ? this.api.updateDocument(this.selectedDb, this.selectedColl, this.editingDocId, doc) : this.api.createDocument(this.selectedDb, this.selectedColl, doc); obs.subscribe(() => { this.showModal = false; this.editingDocId = null; this.selectCollection(this.selectedDb, this.selectedColl); this.showNotify('Database Synced', 'success'); }); } catch(e) { this.showNotify('Invalid JSON Protocol', 'error'); } }
}
