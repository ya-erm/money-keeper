import { ApiError } from '#lib/api/index.js';
import { withRequestHandlerMiddleware } from '#lib/server/index.js';
import { createToken, listTokens, renameToken, revokeToken } from '#lib/server/api/v2/auth/index.js';
import { checkAuth } from '#lib/server/utils/index.js';

import type { RequestHandler } from './$types';

async function readTokenPayload<T>(request: Request): Promise<T> {
  const body = await request.text();
  try {
    const data = body ? JSON.parse(body) : {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new ApiError(400, 'BAD_REQUEST', 'Expected a JSON object');
    }
    return data;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ApiError(400, 'BAD_REQUEST', 'Invalid JSON');
    }
    throw error;
  }
}

/** List active tokens */
export const GET = withRequestHandlerMiddleware<RequestHandler>(async ({ cookies, request }) => {
  const { uuid, token } = await checkAuth(cookies, request);
  const result = await listTokens(uuid, token);
  return Response.json(result);
});

/** Create a new token for scripts and external tools */
export const POST = withRequestHandlerMiddleware<RequestHandler>(async ({ cookies, request }) => {
  const { uuid } = await checkAuth(cookies, request);
  const result = await createToken(uuid, await readTokenPayload(request));
  return Response.json(result);
});

/** Rename an active token */
export const PATCH = withRequestHandlerMiddleware<RequestHandler>(async ({ cookies, request }) => {
  const { uuid } = await checkAuth(cookies, request);
  const result = await renameToken(await readTokenPayload(request), uuid);
  return Response.json(result);
});

/** Revoke a token */
export const DELETE = withRequestHandlerMiddleware<RequestHandler>(async ({ cookies, request }) => {
  const { uuid, token } = await checkAuth(cookies, request);
  const data = await request.json();
  const result = await revokeToken(data, uuid, token);
  return Response.json(result);
});
