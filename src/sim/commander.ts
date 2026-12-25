import type { CascadeNode, Commander } from '../types';

export function runCascade(
  commander: Commander,
  order: 'hold' | 'charge' | 'flank',
  battleWin: boolean,
  threshold = 30
): { updated: Commander; event: CascadeNode } {
  let approvalDelta = battleWin ? 4 : -8;

  if (commander.personality === 'reckless' && order === 'hold') approvalDelta -= 8;
  if (commander.personality === 'careful' && order === 'charge') approvalDelta -= 8;
  if (commander.personality === 'steady') approvalDelta += 2;

  const approval = Math.max(0, Math.min(100, commander.approval + approvalDelta));
  const obeysOrder = approval >= threshold;
  const resultingAction = obeysOrder ? order : commander.preferredAction;

  return {
    updated: { ...commander, approval, morale: Math.max(0, Math.min(100, commander.morale + (battleWin ? 3 : -6))) },
    event: {
      commanderId: commander.id,
      obeysOrder,
      resultingAction,
      approvalDelta,
      reasonIcon: obeysOrder ? (approvalDelta >= 0 ? '👍' : '⚠️') : '❌'
    }
  };
}
