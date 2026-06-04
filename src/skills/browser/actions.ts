/**
 * All supported browser action types.
 */
export type BrowserActionType =
  | 'navigate'
  | 'click'
  | 'type'
  | 'select'
  | 'submit'
  | 'screenshot'
  | 'waitFor'
  | 'extract';

/**
 * A single browser action to execute.
 */
export interface BrowserAction {
  type: BrowserActionType;
  target: string;
  value?: string;
  attribute?: string;
}

/**
 * Parameters for BrowserSkill.execute().
 */
export interface BrowserSkillParams {
  actions: BrowserAction[];
}

/**
 * Result of a single browser action.
 */
export interface BrowserActionResult {
  action: BrowserActionType;
  success: boolean;
  data?: unknown;
  error?: string;
}
