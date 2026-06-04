import { chromium, type Browser, type Page } from 'playwright';
import type { ISkill, SkillResult, ExecutionContext, ValidationResult, SkillCategory, JsonSchema } from '../types.js';
import type { BrowserAction, BrowserActionResult, BrowserSkillParams, BrowserActionType } from './actions.js';

const VALID_ACTION_TYPES = new Set<BrowserActionType>([
  'navigate', 'click', 'type', 'select', 'submit', 'screenshot', 'waitFor', 'extract',
]);

const PARAM_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['navigate', 'click', 'type', 'select', 'submit', 'screenshot', 'waitFor', 'extract'] },
          target: { type: 'string' },
          value: { type: 'string' },
          attribute: { type: 'string' },
        },
        required: ['type', 'target'],
      },
      minItems: 1,
    },
  },
  required: ['actions'],
};

const RESULT_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    data: { type: 'object' },
  },
};

export interface BrowserSkillOptions {
  headless: boolean;
  defaultTimeout: number;
}

/**
 * BrowserSkill — executes browser automation actions via Playwright.
 */
export class BrowserSkill implements ISkill {
  readonly name = 'browser';
  readonly category: SkillCategory = 'browser';
  readonly description = 'Browser automation via Playwright: navigate, click, type, extract, and more.';
  readonly paramSchema = PARAM_SCHEMA;
  readonly resultSchema = RESULT_SCHEMA;

  private browser: Browser | null = null;
  private readonly options: BrowserSkillOptions;

  constructor(options?: Partial<BrowserSkillOptions>) {
    this.options = {
      headless: options?.headless ?? true,
      defaultTimeout: options?.defaultTimeout ?? 30000,
    };
  }

  validate(params: unknown): ValidationResult {
    if (typeof params !== 'object' || params === null) {
      return { valid: false, errors: [{ path: '/', message: 'Params must be an object' }] };
    }

    const p = params as Record<string, unknown>;

    if (!Array.isArray(p.actions)) {
      return { valid: false, errors: [{ path: '/actions', message: 'Missing or invalid "actions" array' }] };
    }

    if (p.actions.length === 0) {
      return { valid: false, errors: [{ path: '/actions', message: 'Actions array must not be empty' }] };
    }

    for (let i = 0; i < p.actions.length; i++) {
      const action = p.actions[i] as Record<string, unknown>;
      if (!action.type || !VALID_ACTION_TYPES.has(action.type as BrowserActionType)) {
        return {
          valid: false,
          errors: [{ path: `/actions/${i}/type`, message: `Invalid action type: "${action.type}"` }],
        };
      }
      if (!action.target || typeof action.target !== 'string') {
        return {
          valid: false,
          errors: [{ path: `/actions/${i}/target`, message: 'Missing or invalid "target" string' }],
        };
      }
    }

    return { valid: true };
  }

  async execute(params: unknown, context: ExecutionContext): Promise<SkillResult> {
    const { actions } = params as BrowserSkillParams;
    const startTime = new Date().toISOString();
    const actionResults: BrowserActionResult[] = [];

    try {
      const browser = await this.getBrowser();
      const page = await browser.newPage();
      page.setDefaultTimeout(context.timeout || this.options.defaultTimeout);

      for (const action of actions) {
        const result = await this.executeAction(page, action);
        actionResults.push(result);
        if (!result.success) {
          await page.close();
          return {
            success: false,
            data: { actionResults },
            error: {
              code: 'ACTION_FAILED',
              message: result.error ?? `Action "${action.type}" failed`,
              retryable: true,
            },
            audit: {
              skillName: this.name,
              startTime,
              endTime: new Date().toISOString(),
              actions: actionResults.map((r, i) => ({
                type: actions[i].type,
                target: actions[i].target,
                input: actions[i].value,
                output: r.data,
                timestamp: startTime,
              })),
            },
          };
        }
      }

      await page.close();

      return {
        success: true,
        data: { actionResults },
        audit: {
          skillName: this.name,
          startTime,
          endTime: new Date().toISOString(),
          actions: actionResults.map((r, i) => ({
            type: actions[i].type,
            target: actions[i].target,
            input: actions[i].value,
            output: r.data,
            timestamp: startTime,
          })),
        },
      };
    } catch (err: unknown) {
      return {
        success: false,
        data: { actionResults },
        error: {
          code: 'EXECUTION_ERROR',
          message: err instanceof Error ? err.message : String(err),
          retryable: true,
        },
        audit: {
          skillName: this.name,
          startTime,
          endTime: new Date().toISOString(),
          actions: actionResults.map((r, i) => ({
            type: actions[i].type,
            target: actions[i].target,
            input: actions[i].value,
            output: r.data,
            timestamp: startTime,
          })),
        },
      };
    }
  }

  private async executeAction(page: Page, action: BrowserAction): Promise<BrowserActionResult> {
    try {
      switch (action.type) {
        case 'navigate':
          await page.goto(action.target, { waitUntil: 'domcontentloaded' });
          return { action: action.type, success: true, data: { url: page.url(), title: await page.title() } };

        case 'click':
          await page.click(action.target);
          return { action: action.type, success: true };

        case 'type':
          await page.fill(action.target, action.value ?? '');
          return { action: action.type, success: true };

        case 'select':
          await page.selectOption(action.target, action.value ?? '');
          return { action: action.type, success: true };

        case 'submit':
          await page.locator(action.target).press('Enter');
          return { action: action.type, success: true };

        case 'screenshot': {
          const buffer = await page.screenshot({ type: 'png' });
          return { action: action.type, success: true, data: { size: buffer.length } };
        }

        case 'waitFor':
          await page.waitForSelector(action.target, { timeout: parseInt(action.value ?? '5000', 10) });
          return { action: action.type, success: true };

        case 'extract': {
          const locator = page.locator(action.target).first();
          const data = action.attribute
            ? await locator.getAttribute(action.attribute)
            : await locator.textContent();
          return { action: action.type, success: true, data };
        }

        default:
          return { action: action.type, success: false, error: `Unknown action type: ${action.type}` };
      }
    } catch (err: unknown) {
      return {
        action: action.type,
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      this.browser = await chromium.launch({ headless: this.options.headless });
    }
    return this.browser;
  }

  /**
   * Clean up browser resources. Call when shutting down.
   */
  async dispose(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}
