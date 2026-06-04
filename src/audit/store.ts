import { appendFile, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SkillCategory } from '../skills/types.js';

export type AuditResult = 'success' | 'failure' | 'timeout' | 'unauthorized';

export interface AuditLogEntry {
  id: string;
  requestId: string;
  sessionId: string;
  userId: string;
  skillName: string;
  category: SkillCategory;
  action: string;
  target: string;
  input: unknown;
  output: unknown;
  result: AuditResult;
  startTime: string;
  endTime: string;
  duration: number;
  error?: string;
  metadata: Record<string, unknown>;
}

export interface AuditQueryFilter {
  userId?: string;
  skillName?: string;
  category?: SkillCategory;
  result?: AuditResult;
  startTime?: string;
  endTime?: string;
}

/**
 * JSONL-based append-only audit log store.
 */
export class AuditLogStore {
  private currentFile: string;

  constructor(
    private readonly logDir: string,
    maxFileSize: number = 10 * 1024 * 1024,
  ) {
    // maxFileSize reserved for future log rotation
    void maxFileSize;
    const date = new Date().toISOString().slice(0, 10);
    this.currentFile = join(logDir, `audit-${date}.jsonl`);
  }

  async append(entry: AuditLogEntry): Promise<void> {
    const line = JSON.stringify(entry) + '\n';
    await appendFile(this.currentFile, line, 'utf-8');
  }

  async listFiles(): Promise<string[]> {
    try {
      const files = await readdir(this.logDir);
      return files
        .filter(f => f.endsWith('.jsonl'))
        .sort()
        .map(f => join(this.logDir, f));
    } catch {
      return [];
    }
  }

  async query(filter: AuditQueryFilter): Promise<AuditLogEntry[]> {
    const files = await this.listFiles();
    const allEntries: AuditLogEntry[] = [];

    for (const file of files) {
      const content = await readFile(file, 'utf-8');
      const lines = content.trim().split('\n').filter(Boolean);
      for (const line of lines) {
        const entry: AuditLogEntry = JSON.parse(line);
        if (this.matchesFilter(entry, filter)) {
          allEntries.push(entry);
        }
      }
    }

    return allEntries;
  }

  async getById(id: string): Promise<AuditLogEntry | undefined> {
    const results = await this.query({});
    return results.find(e => e.id === id);
  }

  private matchesFilter(entry: AuditLogEntry, filter: AuditQueryFilter): boolean {
    if (filter.userId && entry.userId !== filter.userId) return false;
    if (filter.skillName && entry.skillName !== filter.skillName) return false;
    if (filter.category && entry.category !== filter.category) return false;
    if (filter.result && entry.result !== filter.result) return false;
    if (filter.startTime && entry.startTime < filter.startTime) return false;
    if (filter.endTime && entry.endTime > filter.endTime) return false;
    return true;
  }
}
