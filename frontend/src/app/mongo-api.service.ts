import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MongoApiService {
  // Gunakan domain publik untuk deploy, atau localhost jika di development
  private base = location.hostname === 'localhost' 
    ? 'http://localhost:3000/api' 
    : 'https://databse.freezeehost.my.id/api';

  constructor(public http: HttpClient) {}

  // Auth Methods expected by LoginComponent
  registerOtp(email: string): Observable<any> { return this.http.post(`${this.base}/auth/register-otp`, { email }); }
  register(data: any): Observable<any> { return this.http.post(`${this.base}/auth/register`, data); }
  
  authLogin(data: any): Observable<any> { return this.http.post(`${this.base}/auth/login`, data); }
  loginAuth(data: any): Observable<any> { return this.authLogin(data); } // Alias for safety

  verifyOtp(email: string, otp: string): Observable<any> { return this.http.post(`${this.base}/auth/verify-otp`, { email, otp }); }
  verify2fa(email: string, otp: string): Observable<any> { return this.http.post(`${this.base}/auth/verify-2fa`, { email, otp }); }
  
  changePassword(email: string, oldPassword: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.base}/auth/change-password`, { email, oldPassword, newPassword });
  }

  toggle2fa(email: string, enabled: boolean): Observable<any> {
    return this.http.post(`${this.base}/auth/toggle-2fa`, { email, enabled });
  }
  
  sendOtp(email: string): Observable<any> { return this.http.post(`${this.base}/auth/login`, { email, password: 'OTP_REQUEST_ONLY' }); }
  googleAuth(token: string): Observable<any> { return this.http.post(`${this.base}/auth/google`, { token }); }
  
  logout(): Observable<any> { return this.http.post(`${this.base}/auth/logout`, {}); }

  // System Auth
  userLogin(email: string, password?: string): Observable<any> {
    return this.http.post(`${this.base}/auth/login`, { email, password });
  }

  // Profile
  updateProfile(email: string, name: string, profilePic: string = ''): Observable<any> {
    return this.http.post(`${this.base}/user/update-profile`, { email, name, profilePic });
  }

  uploadToCatbox(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post(`${this.base}/user/upload-catbox`, formData);
  }

  // Cluster CRUD
  login(uri: string, email: string): Observable<any> { return this.http.post(`${this.base}/cluster/login`, { uri, email }); }
  getDatabases(): Observable<any[]> { return this.http.get<any[]>(`${this.base}/cluster/databases`); }
  getCollections(db: string): Observable<any[]> { return this.http.get<any[]>(`${this.base}/cluster/${db}/collections`); }
  getDocuments(db: string, coll: string): Observable<any> { return this.http.get<any>(`${this.base}/cluster/${db}/${coll}`); }
  createDocument(db: string, coll: string, data: any): Observable<any> { return this.http.post(`${this.base}/cluster/${db}/${coll}`, data); }
  updateDocument(db: string, coll: string, id: string, data: any): Observable<any> { return this.http.put(`${this.base}/cluster/${db}/${coll}/${id}`, data); }
  deleteDocument(db: string, coll: string, id: string): Observable<any> { return this.http.delete(`${this.base}/cluster/${db}/${coll}/${id}`); }

  // Admin Panel
  getAdminUsers(): Observable<any[]> { return this.http.get<any[]>(`${this.base}/admin/users`); }
  deleteAdminUser(id: string): Observable<any> { return this.http.delete(`${this.base}/admin/users/${id}`); }
  getAdminBlocklist(): Observable<any[]> { return this.http.get<any[]>(`${this.base}/admin/blocklist`); }
  blockIp(ip: string): Observable<any> { return this.http.post(`${this.base}/admin/block`, { ip }); }
  unblockIp(ip: string): Observable<any> { return this.http.post(`${this.base}/admin/unblock`, { ip }); }
  getAdminLogs(): Observable<any[]> { return this.http.get<any[]>(`${this.base}/admin/logs`); }
  toggleBlacklist(email: string, status: boolean): Observable<any> { return this.http.post(`${this.base}/admin/toggle-blacklist`, { email, status }); }
}
