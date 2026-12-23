import net from "node:net";
import { Pool } from "pg";

// Node gives each address of a host 250ms to answer, which a far-away database
// or a slow network misses now and then, failing the whole page.
net.setDefaultAutoSelectFamilyAttemptTimeout(3000);

/**
 * Single shared Postgres connection pool for the whole app.
 *
 * The same pool backs both Better Auth (authentication tables) and the
 * tournament data layer, so we get one place to manage connections.
 *
 * We cache the pool on `globalThis` so Next.js hot-reloading in development
 * doesn't open a new pool (and leak connections) on every change.
 */
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Add your Neon (pooled) Postgres connection string to .env.local"
  );
}

function createPool(): Pool {
  const created = new Pool({
    connectionString,
    // The Neon pooler requires TLS.
    ssl: { rejectUnauthorized: false },
    max: 10,
    // Connecting from a laptop takes seconds, so keep connections between taps.
    // Live, a paused server would wake up holding dead ones, so let them go.
    idleTimeoutMillis: process.env.NODE_ENV === "production" ? 10_000 : 240_000,
  });
  // The database drops idle connections. Unheard, that error would end the
  // process; the pool replaces the connection by itself.
  created.on("error", (e) => console.warn("Idle database connection dropped:", e.message));
  return created;
}

const globalForDb = globalThis as unknown as { __pgPool?: Pool };

export const pool: Pool = globalForDb.__pgPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__pgPool = pool;
}
