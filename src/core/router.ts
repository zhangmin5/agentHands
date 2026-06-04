import type { ISkill } from '../skills/types.js';
import type { SkillRegistry } from './registry.js';

export interface RouterResult {
  skill: ISkill;
  params: unknown;
}

export class RouterError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'RouterError';
  }
}

export class Router {
  constructor(private readonly registry: SkillRegistry) {}

  /**
   * Resolve a skill name and params to a skill instance.
   * @throws RouterError with code UNKNOWN_SKILL if skill not found.
   */
  resolve(skillName: string, params: unknown): RouterResult {
    const skill = this.registry.get(skillName);
    if (!skill) {
      throw new RouterError(
        `Unknown skill: "${skillName}". Available: [${this.availableSkills().join(', ')}]`,
        'UNKNOWN_SKILL',
      );
    }
    return { skill, params };
  }

  /**
   * List names of all available skills.
   */
  availableSkills(): string[] {
    return this.registry.list().map(s => s.name);
  }
}
