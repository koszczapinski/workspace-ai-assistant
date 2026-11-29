import type { Instrumentation } from 'next';
import { logger } from '@/lib/logger';
import { createRequestErrorHandler } from '@/lib/request-error';

// Awaiting is unnecessary: the logger writes synchronously.
export const onRequestError: Instrumentation.onRequestError = createRequestErrorHandler(logger);
