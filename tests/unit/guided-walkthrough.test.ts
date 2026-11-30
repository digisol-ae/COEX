import { describe, expect, it } from 'vitest';
import {
  automaticWalkthroughs,
  WALKTHROUGH_DEFAULTS,
  WALKTHROUGH_TARGETS,
  payrollAudiences,
  walkthroughPosition,
  walkthroughSteps,
} from '@/modules/tutorials/walkthrough-definitions';
describe('walkthrough definitions and placement', () => {
  it('offers only role-appropriate Payroll workflows', () => {
    expect(payrollAudiences(['payroll.read.own'])).toEqual([]);
    expect(payrollAudiences(['payroll.read.all', 'payroll.approve', 'payroll.pay'])).toEqual([
      'approver',
      'accounts',
    ]);
  });
  it('uses stable predefined targets and never waits for a consequential button click', () => {
    for (const content of Object.values(WALKTHROUGH_DEFAULTS))
      for (const step of content.steps) {
        expect(WALKTHROUGH_TARGETS[step.target]).toBeDefined();
        if (['calculate', 'approve', 'payment', 'createRun', 'payslip'].includes(step.target))
          expect(WALKTHROUGH_TARGETS[step.target].mode).toBe('info');
      }
    expect(
      walkthroughSteps(WALKTHROUGH_DEFAULTS['payroll-hr'], []).some(
        (s) => s.target === 'calculate',
      ),
    ).toBe(false);
  });
  it('places the bubble beside the target when there is room', () => {
    const rect = { left: 100, right: 220, top: 100, bottom: 140 };
    const p = walkthroughPosition(rect, 1200, 800, 340, 280);
    expect(p.left).toBeGreaterThan(rect.right);
    expect(p.top).toBe(rect.top);
  });
  it('uses the left side at the right screen edge and keeps bottom-edge bubbles visible', () => {
    const p = walkthroughPosition(
      { left: 900, right: 1100, top: 100, bottom: 140 },
      1200,
      800,
      340,
      280,
    );
    expect(p.left + p.width).toBeLessThan(900);
    const bottom = walkthroughPosition(
      { left: 900, right: 1100, top: 720, bottom: 760 },
      1200,
      800,
      340,
      280,
    );
    expect(bottom.top + 280).toBeLessThanOrEqual(788);
  });
  it('keeps the guidance within narrow viewports', () => {
    const p = walkthroughPosition(
      { left: 10, right: 365, top: 90, bottom: 130 },
      390,
      844,
      340,
      300,
    );
    expect(p.left).toBeGreaterThanOrEqual(12);
    expect(p.left + p.width).toBeLessThanOrEqual(378);
    expect(p.top).toBeGreaterThanOrEqual(12);
    expect(p.top + 300).toBeLessThanOrEqual(832);
  });
});

describe('module first-visit acknowledgement', () => {
  it('prompts for untouched paths and resumes an unfinished path', () => {
    expect(automaticWalkthroughs([{ progress: null }, { progress: null }])).toHaveLength(2);
    expect(
      automaticWalkthroughs([{ progress: { status: 'active' } }, { progress: null }]),
    ).toHaveLength(1);
  });
  it('does not automatically prompt again after finishing or skipping another role path', () => {
    for (const status of ['completed', 'skipped'])
      expect(automaticWalkthroughs([{ progress: { status } }, { progress: null }])).toEqual([]);
  });
});
