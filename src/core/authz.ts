import type { SkillCategory } from '../skills/types.js';

/**
 * A single authorization grant for a category.
 */
export interface AuthGrant {
  category: SkillCategory;
  allowed: boolean;
  constraints?: {
    maxAmount?: number;
    allowedDomains?: string[];
    allowedApis?: string[];
    timeRestriction?: {
      start: string;
      end: string;
      timezone: string;
    };
  };
}

/**
 * Full authorization policy for a user.
 */
export interface AuthPolicy {
  userId: string;
  grants: AuthGrant[];
  createdAt: string;
  updatedAt: string;
}

/**
 * In-memory store for authorization policies.
 * Can be replaced with file/db-backed stores.
 */
export class InMemoryPolicyStore {
  private readonly policies = new Map<string, AuthPolicy>();

  get(userId: string): AuthPolicy | undefined {
    return this.policies.get(userId);
  }

  set(policy: AuthPolicy): void {
    this.policies.set(policy.userId, policy);
  }

  delete(userId: string): boolean {
    return this.policies.delete(userId);
  }
}

/**
 * Authorization guard — checks category-based pre-authorization.
 */
export class AuthZGuard {
  constructor(private readonly policyStore: InMemoryPolicyStore) {}

  /**
   * Check if a user is authorized to use a skill category.
   * Returns true if authorized, false otherwise.
   */
  check(userId: string, category: SkillCategory): boolean {
    const policy = this.policyStore.get(userId);
    if (!policy) return false;

    const grant = policy.grants.find(g => g.category === category);
    if (!grant) return false;

    return grant.allowed;
  }

  /**
   * Get the specific grant for a user + category.
   * Returns undefined if no grant exists.
   */
  getGrant(userId: string, category: SkillCategory): AuthGrant | undefined {
    const policy = this.policyStore.get(userId);
    if (!policy) return undefined;
    return policy.grants.find(g => g.category === category);
  }
}
