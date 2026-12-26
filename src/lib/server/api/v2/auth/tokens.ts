import { ApiError, TOKEN_NAME_MAX_LENGTH } from '#lib/api/index.js';
import { db } from '#lib/server/index.js';
import { checkStringParameter } from '#lib/utils/index.js';

/** Length of the token prefix that is exposed to the client as an identifier */
const TOKEN_ID_LENGTH = 8;

export type TokenInfo = {
  /** First characters of the token, enough to identify it */
  id: string;
  name: string | null;
  createdAt: string;
  /** Token is used by the current request */
  current: boolean;
};

export type ListTokensResponseData = { tokens: TokenInfo[] };

/** List active tokens of the member */
export async function listTokens(uuid: string, currentToken: string): Promise<ListTokensResponseData> {
  const tokens = await db.memberToken.findMany({
    where: { memberUuid: uuid, invalidated: false },
    orderBy: { createdAt: 'asc' },
  });
  return {
    tokens: tokens.map((token) => ({
      id: token.value.slice(0, TOKEN_ID_LENGTH),
      name: token.name,
      createdAt: token.createdAt.toISOString(),
      current: token.value === currentToken,
    })),
  };
}

export type CreateTokenRequestData = { name?: string | null };
export type CreateTokenResponseData = { token: string };

/** Create a new token, its full value is returned only once */
export async function createToken(uuid: string, data: CreateTokenRequestData = {}): Promise<CreateTokenResponseData> {
  const token = await db.memberToken.create({
    data: {
      value: crypto.randomUUID(),
      memberUuid: uuid,
      name: normalizeTokenName(data.name),
    },
  });
  return { token: token.value };
}

export type RenameTokenRequestData = { id: string; name: string | null };
export type RenameTokenResponseData = { name: string | null };

export async function renameToken(data: RenameTokenRequestData, uuid: string): Promise<RenameTokenResponseData> {
  const { id } = data;
  if (typeof id !== 'string' || id.length !== TOKEN_ID_LENGTH || !/^[0-9a-f]+$/.test(id)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid token identifier');
  }
  if (data.name === undefined) {
    throw new ApiError(400, 'BAD_REQUEST', "Parameter 'name' is required");
  }
  const name = normalizeTokenName(data.name);
  const activeToken = { memberUuid: uuid, invalidated: false };
  const matches = await db.memberToken.findMany({
    where: { ...activeToken, value: { startsWith: id } },
    select: { value: true },
    take: 2,
  });
  if (matches.length > 1) {
    throw new ApiError(409, 'CONFLICT', 'Token identifier matches multiple active tokens');
  }
  if (matches.length === 0) {
    throw new ApiError(404, 'NOT_FOUND', 'Token not found');
  }

  const updated = await db.memberToken.updateMany({
    where: { ...activeToken, value: matches[0].value },
    data: { name },
  });
  if (updated.count === 0) {
    throw new ApiError(404, 'NOT_FOUND', 'Token not found');
  }
  return { name };
}

function normalizeTokenName(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') {
    throw new ApiError(400, 'BAD_REQUEST', "Parameter 'name' must be a string");
  }
  const name = value.trim();
  if (name.length > TOKEN_NAME_MAX_LENGTH || name.includes('\0')) {
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid token name');
  }
  return name || null;
}

export type RevokeTokenRequestData = { id: string };

/** Invalidate a token by its identifier (prefix) */
export async function revokeToken(data: RevokeTokenRequestData, uuid: string, currentToken: string) {
  const id = checkStringParameter(data.id, 'id');

  if (currentToken.startsWith(id)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Token of the current session can not be revoked');
  }

  const result = await db.memberToken.updateMany({
    where: { memberUuid: uuid, invalidated: false, value: { startsWith: id } },
    data: { invalidated: true },
  });

  if (result.count === 0) {
    throw new ApiError(404, 'NOT_FOUND', `Token "${id}" not found`);
  }

  return { revoked: result.count };
}

export type RevokeTokenResponseData = Awaited<ReturnType<typeof revokeToken>>;
