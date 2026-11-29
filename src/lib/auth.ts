import { betterAuth } from 'better-auth';
import { isAPIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from './db';
import { logger, type Logger } from './logger';

const AUTH_ROUTE = '/api/auth';

type Database = Parameters<typeof drizzleAdapter>[0];

// /update-user would let a signed-in User skip name validation and set `image` to an
// arbitrary string, so it is disabled.
export const authOptions = (database: Database, log: Logger = logger) => ({
  database: drizzleAdapter(database, { provider: 'pg' as const }),
  emailAndPassword: { enabled: true, disableSignUp: true },
  disabledPaths: ['/update-user'],
  // Better Auth's own logger writes free text (adapter errors include SQL), so only the fact of an error is kept.
  logger: {
    // Better Auth calls this with (level, message, ...args); only the level is read, so the text never leaves it.
    log: (...[level]: [level: string, ...rest: unknown[]]) => {
      if (level === 'error') log.event({ event: 'auth.internal_error', route: AUTH_ROUTE });
    },
  },
  // Replaces Better Auth's default console output, which prints the error message and can include query parameters.
  onAPIError: {
    onError: (error: unknown) => {
      // A wrong password or a missing session is the endpoint working; only a failure on our side is logged.
      if (isAPIError(error) && error.statusCode < 500) return;
      log.event({ event: 'auth.api_failed', route: AUTH_ROUTE, error });
    },
  },
});

export const auth = db ? betterAuth(authOptions(db)) : null;
