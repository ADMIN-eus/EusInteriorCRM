import type { IncomingMessage, ServerResponse } from 'http';
import { MongoClient, Db } from 'mongodb';

const ALLOWED_COLLECTIONS = new Set([
  'users',
  'leads',
  'activities',
  'follow_ups',
  'quotations',
  'projects',
  'audit_logs',
  'login_events',
  'app_settings',
]);

declare global {
  // eslint-disable-next-line no-var
  var __eusMongoClientPromise: Promise<MongoClient> | undefined;
}

function getMongoConfig() {
  const uri = (process.env.MONGODB_URI || '').trim();
  const dbName = (process.env.MONGODB_DB_NAME || 'eus_interior_crm').trim();
  return { uri, dbName };
}

async function getDatabase(): Promise<Db> {
  const { uri, dbName } = getMongoConfig();
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in server environment variables.');
  }

  if (!globalThis.__eusMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    globalThis.__eusMongoClientPromise = client.connect().catch((err) => {
      globalThis.__eusMongoClientPromise = undefined;
      throw err;
    });
  }

  const connectedClient = await globalThis.__eusMongoClientPromise;
  return connectedClient.db(dbName);
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readBody(req: IncomingMessage & { body?: any }): Promise<any> {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function sanitizeDoc(doc: Record<string, any>): Record<string, any> {
  const copy: Record<string, any> = {};
  for (const [k, v] of Object.entries(doc || {})) {
    if (k === '_id' || v === undefined) continue;
    copy[k] = v;
  }
  copy._syncedAt = new Date().toISOString();
  return copy;
}

export default async function handler(req: IncomingMessage & { body?: any; query?: any }, res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const { uri, dbName } = getMongoConfig();
  if (!uri) {
    return sendJson(res, 200, {
      ok: false,
      connected: false,
      missingEnv: true,
      message: 'MONGODB_URI is not set in environment variables.',
    });
  }

  try {
    const db = await getDatabase();
    const urlObj = new URL(req.url || '/api/mongo', 'http://localhost');
    const queryAction = urlObj.searchParams.get('action') || (req.query?.action as string) || '';

    if (req.method === 'GET' || queryAction === 'health') {
      const start = Date.now();
      await db.command({ ping: 1 });
      const latencyMs = Date.now() - start;

      const [users, leads, activities, followUps, quotations, projects, auditLogs, loginEvents] =
        await Promise.all([
          db.collection('users').countDocuments(),
          db.collection('leads').countDocuments(),
          db.collection('activities').countDocuments(),
          db.collection('follow_ups').countDocuments(),
          db.collection('quotations').countDocuments(),
          db.collection('projects').countDocuments(),
          db.collection('audit_logs').countDocuments(),
          db.collection('login_events').countDocuments(),
        ]);

      return sendJson(res, 200, {
        ok: true,
        connected: true,
        dbName,
        latencyMs,
        counts: {
          users,
          leads,
          activities,
          follow_ups: followUps,
          quotations,
          projects,
          audit_logs: auditLogs,
          login_events: loginEvents,
        },
      });
    }

    const body = await readBody(req);
    const action = String(body?.action || '');

    if (action === 'health') {
      const start = Date.now();
      await db.command({ ping: 1 });
      return sendJson(res, 200, { ok: true, connected: true, dbName, latencyMs: Date.now() - start });
    }

    if (action === 'pull_all') {
      const [users, leads, activities, followUps, quotations, projects, auditLogs, loginEvents, settings] =
        await Promise.all([
          db.collection('users').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('leads').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('activities').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('follow_ups').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('quotations').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('projects').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('audit_logs').find({}, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(1000).toArray(),
          db.collection('login_events').find({}, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(500).toArray(),
          db.collection('app_settings').find({}, { projection: { _id: 0 } }).toArray(),
        ]);

      return sendJson(res, 200, {
        ok: true,
        data: {
          users,
          leads,
          activities,
          follow_ups: followUps,
          quotations,
          projects,
          audit_logs: auditLogs,
          login_events: loginEvents,
          app_settings: settings,
        },
      });
    }

    if (action === 'push_all') {
      const data = body?.data || {};
      const summary: Record<string, number> = {};

      for (const colName of ALLOWED_COLLECTIONS) {
        const docs = Array.isArray(data[colName]) ? data[colName] : [];
        if (docs.length === 0) {
          summary[colName] = 0;
          continue;
        }
        const ops = docs
          .filter((d: any) => d && d.id)
          .map((d: any) => ({
            updateOne: {
              filter: { id: String(d.id) },
              update: { $set: sanitizeDoc(d) },
              upsert: true,
            },
          }));
        if (ops.length > 0) {
          await db.collection(colName).bulkWrite(ops, { ordered: false });
        }
        summary[colName] = ops.length;
      }

      return sendJson(res, 200, { ok: true, summary });
    }

    const collectionName = String(body?.collection || '');
    if (!ALLOWED_COLLECTIONS.has(collectionName)) {
      return sendJson(res, 400, { ok: false, error: `Invalid or missing collection: "${collectionName}"` });
    }

    const col = db.collection(collectionName);

    if (action === 'list') {
      const docs = await col.find({}, { projection: { _id: 0 } }).toArray();
      return sendJson(res, 200, { ok: true, docs });
    }

    if (action === 'upsert_one') {
      const doc = body?.doc;
      if (!doc || !doc.id) {
        return sendJson(res, 400, { ok: false, error: 'Document with valid id is required.' });
      }
      await col.updateOne(
        { id: String(doc.id) },
        { $set: sanitizeDoc(doc) },
        { upsert: true }
      );
      return sendJson(res, 200, { ok: true, id: doc.id });
    }

    if (action === 'upsert_many') {
      const docs = Array.isArray(body?.docs) ? body.docs.filter((d: any) => d && d.id) : [];
      if (docs.length > 0) {
        const ops = docs.map((d: any) => ({
          updateOne: {
            filter: { id: String(d.id) },
            update: { $set: sanitizeDoc(d) },
            upsert: true,
          },
        }));
        await col.bulkWrite(ops, { ordered: false });
      }
      return sendJson(res, 200, { ok: true, count: docs.length });
    }

    if (action === 'delete_one') {
      const id = String(body?.id || '');
      if (!id) {
        return sendJson(res, 400, { ok: false, error: 'id is required for delete_one.' });
      }
      await col.deleteOne({ id });
      return sendJson(res, 200, { ok: true, deletedId: id });
    }

    if (action === 'delete_many') {
      const ids = Array.isArray(body?.ids) ? body.ids.map(String) : [];
      if (ids.length > 0) {
        await col.deleteMany({ id: { $in: ids } });
      }
      return sendJson(res, 200, { ok: true, deletedCount: ids.length });
    }

    if (action === 'clear_collection') {
      await col.deleteMany({});
      return sendJson(res, 200, { ok: true, cleared: collectionName });
    }

    return sendJson(res, 400, { ok: false, error: `Unknown action: "${action}"` });
  } catch (err: any) {
    console.error('[MongoDB API Error]', err);
    const rawMsg = err?.message || 'MongoDB server error';
    const isIpBlock =
      rawMsg.includes('tlsv1 alert internal error') ||
      rawMsg.includes('SSL alert number 80') ||
      rawMsg.includes('Server selection timed out');
    return sendJson(res, 500, {
      ok: false,
      connected: false,
      error: isIpBlock
        ? 'MongoDB Atlas blocked connection. In MongoDB Atlas -> Security -> Network Access, add 0.0.0.0/0 (Allow Access from Anywhere) so Vercel & your devices can connect.'
        : rawMsg,
    });
  }
}
