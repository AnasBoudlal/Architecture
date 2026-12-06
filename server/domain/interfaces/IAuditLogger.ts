export type AuditLogger = (
  event: string,
  actorId: string,
  details?: Record<string, unknown>
) => void;
