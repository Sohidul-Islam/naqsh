import { Pool, neon, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleHttp, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzlePool, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

if (typeof WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

type AppDatabase = NeonDatabase<typeof schema>;
type AppHttpDatabase = NeonHttpDatabase<typeof schema>;

let cachedPool: Pool | null = null;
let cachedDb: AppDatabase | null = null;
let cachedHttpDb: AppHttpDatabase | null = null;

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && /^postgres(ql)?:\/\//i.test(url));
}

/**
 * WebSocket-backed pooled client for transactional writes (`db.transaction()`).
 */
export function getDb(): AppDatabase {
  if (cachedDb) return cachedDb;
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Set it in your environment variables."
    );
  }
  cachedPool = new Pool({ connectionString: url });
  cachedDb = drizzlePool(cachedPool, { schema });
  return cachedDb;
}

/**
 * Fast HTTP single-round-trip Neon client for read-only storefront queries.
 * Avoids WebSocket handshake overhead for faster TTFB on serverless/cold starts.
 */
export function getHttpDb(): AppHttpDatabase {
  if (cachedHttpDb) return cachedHttpDb;
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Set it in your environment variables."
    );
  }
  const sql = neon(url);
  cachedHttpDb = drizzleHttp(sql, { schema });
  return cachedHttpDb;
}

export type DbClient = AppDatabase;
export type DbTransaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];
export { schema };
