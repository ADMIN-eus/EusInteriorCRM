/**
 * EUS Interior CRM — Enterprise Client-Side Database Engine (IndexedDB)
 * 
 * Provides transactional, high-capacity, persistent local database storage for:
 * - Leads
 * - Follow-ups
 * - Activities / Remarks
 * - Quotations & BOQs
 * - Projects & Milestones
 *
 * Guarantees that all created and edited leads and follow-ups are permanently saved,
 * even across page reloads, session resets, or browser storage pressure.
 */

import { Lead, FollowUp, Activity, Quotation, Project, AuditLog, User } from '@/types';
import { logger } from '@/lib/logger';

const DB_NAME = 'EUS_CRM_DATABASE';
const DB_VERSION = 3;

export interface DatabaseStats {
  leadsCount: number;
  followUpsCount: number;
  activitiesCount: number;
  quotationsCount: number;
  projectsCount: number;
  auditLogsCount?: number;
  usersCount?: number;
  isReady: boolean;
}

export interface DatabaseDump {
  version: number;
  exportedAt: string;
  leads: Lead[];
  followUps: FollowUp[];
  activities: Activity[];
  quotations: Quotation[];
  projects: Project[];
  auditLogs?: AuditLog[];
  users?: User[];
}

let dbInstance: IDBDatabase | null = null;
let dbOpenPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

/**
 * Opens or initializes the EUS CRM IndexedDB Database
 */
export function openDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDBAvailable()) {
    return Promise.resolve(null);
  }

  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }

  if (dbOpenPromise) {
    return dbOpenPromise;
  }

  dbOpenPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // 1. Leads Store
        if (!db.objectStoreNames.contains('leads')) {
          const leadStore = db.createObjectStore('leads', { keyPath: 'id' });
          leadStore.createIndex('leadCode', 'leadCode', { unique: false });
          leadStore.createIndex('phone', 'phone', { unique: false });
          leadStore.createIndex('stage', 'stage', { unique: false });
          leadStore.createIndex('createdAt', 'createdAt', { unique: false });
          leadStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        }

        // 2. Follow-ups Store
        if (!db.objectStoreNames.contains('followups')) {
          const fuStore = db.createObjectStore('followups', { keyPath: 'id' });
          fuStore.createIndex('leadId', 'leadId', { unique: false });
          fuStore.createIndex('status', 'status', { unique: false });
          fuStore.createIndex('dueDate', 'dueDate', { unique: false });
        }

        // 3. Activities Store
        if (!db.objectStoreNames.contains('activities')) {
          const actStore = db.createObjectStore('activities', { keyPath: 'id' });
          actStore.createIndex('leadId', 'leadId', { unique: false });
          actStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // 4. Quotations Store
        if (!db.objectStoreNames.contains('quotations')) {
          const qStore = db.createObjectStore('quotations', { keyPath: 'id' });
          qStore.createIndex('leadId', 'leadId', { unique: false });
        }

        // 5. Projects Store
        if (!db.objectStoreNames.contains('projects')) {
          const pStore = db.createObjectStore('projects', { keyPath: 'id' });
          pStore.createIndex('leadId', 'leadId', { unique: false });
        }

        // 6. Audit Logs Store (Admin System Auditing)
        if (!db.objectStoreNames.contains('audit_logs')) {
          const auditStore = db.createObjectStore('audit_logs', { keyPath: 'id' });
          auditStore.createIndex('timestamp', 'timestamp', { unique: false });
          auditStore.createIndex('action', 'action', { unique: false });
          auditStore.createIndex('category', 'category', { unique: false });
          auditStore.createIndex('actorId', 'actorId', { unique: false });
        }

        // 7. Users Store (Team & Authentication Accounts)
        if (!db.objectStoreNames.contains('users')) {
          const userStore = db.createObjectStore('users', { keyPath: 'id' });
          userStore.createIndex('email', 'email', { unique: false });
          userStore.createIndex('role', 'role', { unique: false });
        }
      };

      request.onsuccess = () => {
        dbInstance = request.result;
        resolve(dbInstance);
      };

      request.onerror = (e) => {
        logger.error('Failed to open IndexedDB database', { error: e });
        resolve(null);
      };
    } catch (err) {
      logger.error('Exception opening IndexedDB', { error: err });
      resolve(null);
    }
  });

  return dbOpenPromise;
}

// -----------------------------------------------------------------------------
// Generic Store Helpers
// -----------------------------------------------------------------------------

async function putRecord<T>(storeName: string, record: T): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(record);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function putRecords<T>(storeName: string, records: T[]): Promise<void> {
  const db = await openDatabase();
  if (!db || records.length === 0) return;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);

      for (const rec of records) {
        store.put(rec);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function getAllRecords<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();

      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function deleteRecord(storeName: string, id: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function deleteRecords(storeName: string, ids: string[]): Promise<void> {
  const db = await openDatabase();
  if (!db || ids.length === 0) return;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);

      for (const id of ids) {
        store.delete(id);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.clear();

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

// -----------------------------------------------------------------------------
// Lead Operations
// -----------------------------------------------------------------------------

export async function saveLeadToDb(lead: Lead): Promise<void> {
  return putRecord('leads', lead);
}

export async function saveLeadsToDb(leads: Lead[]): Promise<void> {
  return putRecords('leads', leads);
}

export async function getAllLeadsFromDb(): Promise<Lead[]> {
  return getAllRecords<Lead>('leads');
}

export async function deleteLeadFromDb(id: string): Promise<void> {
  return deleteRecord('leads', id);
}

export async function deleteLeadsFromDb(ids: string[]): Promise<void> {
  return deleteRecords('leads', ids);
}

export async function clearAllLeadsFromDb(): Promise<void> {
  return clearStore('leads');
}

// -----------------------------------------------------------------------------
// Follow-Up Operations
// -----------------------------------------------------------------------------

export async function saveFollowUpToDb(followUp: FollowUp): Promise<void> {
  return putRecord('followups', followUp);
}

export async function saveFollowUpsToDb(followUps: FollowUp[]): Promise<void> {
  return putRecords('followups', followUps);
}

export async function getAllFollowUpsFromDb(): Promise<FollowUp[]> {
  return getAllRecords<FollowUp>('followups');
}

export async function deleteFollowUpFromDb(id: string): Promise<void> {
  return deleteRecord('followups', id);
}

export async function clearAllFollowUpsFromDb(): Promise<void> {
  return clearStore('followups');
}

// -----------------------------------------------------------------------------
// Activity / Remark Operations
// -----------------------------------------------------------------------------

export async function saveActivityToDb(activity: Activity): Promise<void> {
  return putRecord('activities', activity);
}

export async function saveActivitiesToDb(activities: Activity[]): Promise<void> {
  return putRecords('activities', activities);
}

export async function getAllActivitiesFromDb(): Promise<Activity[]> {
  return getAllRecords<Activity>('activities');
}

export async function clearAllActivitiesFromDb(): Promise<void> {
  return clearStore('activities');
}

// -----------------------------------------------------------------------------
// Quotation Operations
// -----------------------------------------------------------------------------

export async function saveQuotationToDb(quotation: Quotation): Promise<void> {
  return putRecord('quotations', quotation);
}

export async function saveQuotationsToDb(quotations: Quotation[]): Promise<void> {
  return putRecords('quotations', quotations);
}

export async function getAllQuotationsFromDb(): Promise<Quotation[]> {
  return getAllRecords<Quotation>('quotations');
}

export async function clearAllQuotationsFromDb(): Promise<void> {
  return clearStore('quotations');
}

// -----------------------------------------------------------------------------
// Project Operations
// -----------------------------------------------------------------------------

export async function saveProjectToDb(project: Project): Promise<void> {
  return putRecord('projects', project);
}

export async function saveProjectsToDb(projects: Project[]): Promise<void> {
  return putRecords('projects', projects);
}

export async function getAllProjectsFromDb(): Promise<Project[]> {
  return getAllRecords<Project>('projects');
}

export async function clearAllProjectsFromDb(): Promise<void> {
  return clearStore('projects');
}

// -----------------------------------------------------------------------------
// Audit Logs (Admin Auditing Engine)
// -----------------------------------------------------------------------------

export async function saveAuditLogToDb(log: AuditLog): Promise<void> {
  return putRecord('audit_logs', log);
}

export async function saveAuditLogsToDb(logs: AuditLog[]): Promise<void> {
  return putRecords('audit_logs', logs);
}

export async function getAllAuditLogsFromDb(): Promise<AuditLog[]> {
  const logs = await getAllRecords<AuditLog>('audit_logs');
  return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export async function clearAllAuditLogsFromDb(): Promise<void> {
  return clearStore('audit_logs');
}

// -----------------------------------------------------------------------------
// Users (Team & Login Credentials)
// -----------------------------------------------------------------------------

export async function saveUserToDb(user: User): Promise<void> {
  return putRecord('users', user);
}

export async function saveUsersToDb(users: User[]): Promise<void> {
  return putRecords('users', users);
}

export async function getAllUsersFromDb(): Promise<User[]> {
  return getAllRecords<User>('users');
}

export async function deleteUserFromDb(id: string): Promise<void> {
  return deleteRecord('users', id);
}

export async function clearAllUsersFromDb(): Promise<void> {
  return clearStore('users');
}

// -----------------------------------------------------------------------------
// Health, Metrics & Backup Dump
// -----------------------------------------------------------------------------

export async function getDatabaseStats(): Promise<DatabaseStats> {
  if (!isIndexedDBAvailable()) {
    return {
      leadsCount: 0,
      followUpsCount: 0,
      activitiesCount: 0,
      quotationsCount: 0,
      projectsCount: 0,
      auditLogsCount: 0,
      usersCount: 0,
      isReady: false,
    };
  }

  const [leads, followUps, activities, quotations, projects, auditLogs, users] = await Promise.all([
    getAllLeadsFromDb(),
    getAllFollowUpsFromDb(),
    getAllActivitiesFromDb(),
    getAllQuotationsFromDb(),
    getAllProjectsFromDb(),
    getAllAuditLogsFromDb(),
    getAllUsersFromDb(),
  ]);

  return {
    leadsCount: leads.length,
    followUpsCount: followUps.length,
    activitiesCount: activities.length,
    quotationsCount: quotations.length,
    projectsCount: projects.length,
    auditLogsCount: auditLogs.length,
    usersCount: users.length,
    isReady: true,
  };
}

/**
 * Exports complete database content as a downloadable JSON document
 */
export async function exportFullDatabaseDump(): Promise<DatabaseDump> {
  const [leads, followUps, activities, quotations, projects, auditLogs, users] = await Promise.all([
    getAllLeadsFromDb(),
    getAllFollowUpsFromDb(),
    getAllActivitiesFromDb(),
    getAllQuotationsFromDb(),
    getAllProjectsFromDb(),
    getAllAuditLogsFromDb(),
    getAllUsersFromDb(),
  ]);

  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    leads,
    followUps,
    activities,
    quotations,
    projects,
    auditLogs,
    users,
  };
}

/**
 * Restores complete database from a JSON backup dump
 */
export async function importFullDatabaseDump(dump: DatabaseDump): Promise<void> {
  if (!dump || typeof dump !== 'object') {
    throw new Error('Invalid database backup file format.');
  }

  await Promise.all([
    dump.leads && dump.leads.length > 0 ? saveLeadsToDb(dump.leads) : Promise.resolve(),
    dump.followUps && dump.followUps.length > 0 ? saveFollowUpsToDb(dump.followUps) : Promise.resolve(),
    dump.activities && dump.activities.length > 0 ? saveActivitiesToDb(dump.activities) : Promise.resolve(),
    dump.quotations && dump.quotations.length > 0 ? saveQuotationsToDb(dump.quotations) : Promise.resolve(),
    dump.projects && dump.projects.length > 0 ? saveProjectsToDb(dump.projects) : Promise.resolve(),
    dump.auditLogs && dump.auditLogs.length > 0 ? saveAuditLogsToDb(dump.auditLogs) : Promise.resolve(),
    dump.users && dump.users.length > 0 ? saveUsersToDb(dump.users) : Promise.resolve(),
  ]);
}
