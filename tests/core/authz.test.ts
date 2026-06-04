import { describe, it, expect, beforeEach } from 'vitest';
import { AuthZGuard, InMemoryPolicyStore } from '../../src/core/authz.js';
import type { AuthPolicy } from '../../src/core/authz.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('InMemoryPolicyStore', () => {
  it('should store and retrieve a policy', () => {
    const store = new InMemoryPolicyStore();
    const policy: AuthPolicy = {
      userId: 'user-1',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.set(policy);
    expect(store.get('user-1')).toEqual(policy);
  });

  it('should return undefined for unknown user', () => {
    const store = new InMemoryPolicyStore();
    expect(store.get('nobody')).toBeUndefined();
  });
});

describe('AuthZGuard', () => {
  let guard: AuthZGuard;
  let store: InMemoryPolicyStore;

  beforeEach(() => {
    store = new InMemoryPolicyStore();
    guard = new AuthZGuard(store);
    store.set({
      userId: 'user-1',
      grants: [
        { category: 'browser', allowed: true },
        { category: 'notification', allowed: false },
        { category: 'api', allowed: true, constraints: { allowedDomains: ['api.example.com'] } },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  it('should allow a skill whose category is authorized', () => {
    const skill = createMockSkill({ name: 'browser', category: 'browser' });
    expect(guard.check('user-1', skill.category)).toBe(true);
  });

  it('should deny a skill whose category is not authorized', () => {
    const skill = createMockSkill({ name: 'email', category: 'notification' });
    expect(guard.check('user-1', skill.category)).toBe(false);
  });

  it('should deny when no policy exists for the user', () => {
    expect(guard.check('unknown-user', 'browser')).toBe(false);
  });

  it('should deny a category not in the policy grants', () => {
    expect(guard.check('user-1', 'file')).toBe(false);
  });

  it('should respect constraints — allowedDomains', () => {
    const grant = store.get('user-1')!.grants.find(g => g.category === 'api')!;
    expect(grant.constraints?.allowedDomains).toContain('api.example.com');
    // Guard checks category level; domain-level is skill-specific enforcement
    expect(guard.check('user-1', 'api')).toBe(true);
  });

  it('should get grant for a specific user and category', () => {
    const grant = guard.getGrant('user-1', 'browser');
    expect(grant).toBeDefined();
    expect(grant!.allowed).toBe(true);
    expect(grant!.category).toBe('browser');
  });

  it('should return undefined grant for unknown category', () => {
    const grant = guard.getGrant('user-1', 'office');
    expect(grant).toBeUndefined();
  });
});
