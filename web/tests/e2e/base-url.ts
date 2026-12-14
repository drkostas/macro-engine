// The one place the end-to-end tests learn where the app is.
// E2E_PORT picks the port the test server starts on, so two runs on one
// machine do not collide. BASE_URL points the tests at a server that is
// already running instead.
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3457);
export const BASE_URL = process.env.BASE_URL ?? `http://localhost:${E2E_PORT}`;
