import type { ISkill } from '../skills/types.js';

export class SkillRegistry {
  private readonly skills = new Map<string, ISkill>();

  /**
   * Register a skill plugin.
   * @throws If a skill with the same name is already registered.
   */
  register(skill: ISkill): void {
    if (this.skills.has(skill.name)) {
      throw new Error(`Skill "${skill.name}" is already registered`);
    }
    this.skills.set(skill.name, skill);
  }

  /**
   * Retrieve a skill by name.
   */
  get(name: string): ISkill | undefined {
    return this.skills.get(name);
  }

  /**
   * Check if a skill is registered.
   */
  has(name: string): boolean {
    return this.skills.has(name);
  }

  /**
   * List all registered skills.
   */
  list(): ISkill[] {
    return Array.from(this.skills.values());
  }

  /**
   * Unregister a skill by name.
   * @throws If the skill is not registered.
   */
  unregister(name: string): void {
    if (!this.skills.has(name)) {
      throw new Error(`Skill "${name}" is not registered`);
    }
    this.skills.delete(name);
  }
}
