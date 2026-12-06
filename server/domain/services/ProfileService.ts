import { IUserRepository } from '../interfaces/IUserRepository';
import { ITokenStore } from '../interfaces/ITenant';
import { IComplianceRepository } from '../interfaces/IComplianceRepository';
import { IJobQueue } from '../interfaces/IJobQueue';
import { User } from '../entities/User';
import { NotFoundException } from '../exceptions/NotFoundException';
import { BusinessException } from '../exceptions/BusinessException';

export interface UpdateProfileInput {
  name?: string;
  email?: string;
}

export interface GdprExportData {
  user: Record<string, unknown>;
  org: Record<string, unknown> | null;
  subs: Record<string, unknown> | null;
  keys: Record<string, unknown>[];
  audit: Record<string, unknown>[];
}

export class ProfileService {
  private static defaultComplianceRepository: IComplianceRepository | null = null;

  static setDefaultComplianceRepository(repo: IComplianceRepository): void {
    ProfileService.defaultComplianceRepository = repo;
  }

  // `tokenStore`, `jobQueue`, and `complianceRepository` are optional for backward compatibility
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly tokenStore?: ITokenStore,
    private readonly jobQueue?: IJobQueue,
    private readonly complianceRepository?: IComplianceRepository
  ) {}

  private get activeComplianceRepository(): IComplianceRepository | null {
    return this.complianceRepository ?? ProfileService.defaultComplianceRepository;
  }

  async getProfile(userId: string): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateProfile(userId: string, updates: UpdateProfileInput): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (updates.email && updates.email !== user.email) {
      const existingUser = await this.userRepository.findByEmail(updates.email);
      if (existingUser && existingUser.id !== userId) {
        throw new BusinessException('Email already in use');
      }
      user.email = updates.email;
      user.emailVerifiedAt = null; // Email changed -> requires re-verification
    }

    if (updates.name) {
      user.name = updates.name;
    }

    await this.userRepository.save(user);
    return user;
  }

  async deleteAccount(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === 'admin') {
      const orgUsers = await this.userRepository.findAllByOrg(user.orgId);
      const otherMembers = orgUsers.filter((u) => u.id !== userId);
      const otherAdmins = otherMembers.filter((u) => u.role === 'admin' && u.isActive);
      if (otherMembers.length > 0 && otherAdmins.length === 0) {
        throw new BusinessException('Cannot delete account: you are the sole admin of this workspace. Promote another member first.');
      }
    }

    await this.userRepository.delete(userId);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isValid = await user.comparePassword(currentPassword);
    if (!isValid) {
      throw new BusinessException('Current password is incorrect');
    }

    user.password = await User.hashPassword(newPassword);
    await this.userRepository.save(user);
    // Credential change = session kill: every OTHER device/session dies with
    // the old password (the caller's session is refreshed by the controller
    // issuing a new pair — see ProfileController.changePassword).
    if (this.tokenStore) {
      await this.tokenStore.revokeAllForUser(userId);
    }
  }

  async exportUserData(userId: string): Promise<GdprExportData> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const compliance = this.activeComplianceRepository;
    const snapshot = compliance
      ? await compliance.collectUserExport(userId, user.orgId)
      : { org: null, subs: null, keys: [], audit: [] };

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt.toISOString(),
        emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      },
      org: snapshot.org,
      subs: snapshot.subs,
      keys: snapshot.keys,
      audit: snapshot.audit,
    };
  }

  async purgeAccount(userId: string): Promise<{ purgeDueAt: string }> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === 'admin') {
      const orgUsers = await this.userRepository.findAllByOrg(user.orgId);
      const otherMembers = orgUsers.filter((u) => u.id !== userId);
      const otherAdmins = otherMembers.filter((u) => u.role === 'admin' && u.isActive);
      if (otherMembers.length > 0 && otherAdmins.length === 0) {
        throw new BusinessException('Cannot purge account: you are the sole admin of this workspace. Promote another member first.');
      }
    }

    const now = new Date();
    const purgeDueAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const compliance = this.activeComplianceRepository;

    // 1. Soft-delete user
    const softDeleted = compliance
      ? await compliance.softDeleteUser(userId, now, purgeDueAt)
      : false;

    if (!softDeleted) {
      user.isActive = false;
      await this.userRepository.save(user);
    }

    // 2. Kill all active sessions & tokens
    if (compliance) {
      await compliance.revokeUserTokens(userId);
    }
    if (this.tokenStore) {
      await this.tokenStore.revokeAllForUser(userId);
    }

    // 3. Anonymize audit logs (scrub actor_id and PII in details)
    if (compliance) {
      await compliance.anonymizeUserAuditLogs(userId, user.email);
    }

    // 4. Enqueue hard purge background job
    if (this.jobQueue) {
      await this.jobQueue.enqueue('user.purge', { userId }, { runAt: purgeDueAt });
    }

    return { purgeDueAt: purgeDueAt.toISOString() };
  }
}
