import { AsyncLocalStorage } from "node:async_hooks";

export const CODE_MINUTES = 10;

/**
 * Better Auth hides a failed send, which would leave someone waiting for an
 * email that isn't coming. So it only hands us the code here, and the login
 * action sends it and reports back.
 */
export const madeCode = new AsyncLocalStorage<{ code?: string }>();
