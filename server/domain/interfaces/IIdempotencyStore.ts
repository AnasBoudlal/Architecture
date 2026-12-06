export interface IdempotencyRecord {
  key: string;
  orgId: string | null;
  userId: string | null;
  requestPath: string;
  requestHash: string;
  responseStatus: number;
  responseBody: string;
  createdAt: string;
  expiresAt: string;
}

export interface IIdempotencyStore {
  get(key: string): Promise<IdempotencyRecord | null>;
  upsert(record: IdempotencyRecord): Promise<void>;
}
