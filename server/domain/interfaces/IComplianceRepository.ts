export interface ComplianceExportSnapshot {
  org: Record<string, unknown> | null;
  subs: Record<string, unknown> | null;
  keys: Record<string, unknown>[];
  audit: Record<string, unknown>[];
}

export interface IComplianceRepository {
  collectUserExport(userId: string, orgId: string): Promise<ComplianceExportSnapshot>;
  softDeleteUser(userId: string, deletedAt: Date, purgeDueAt: Date): Promise<boolean>;
  revokeUserTokens(userId: string): Promise<void>;
  anonymizeUserAuditLogs(userId: string, userEmail: string): Promise<void>;
}
