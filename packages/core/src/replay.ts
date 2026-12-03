import type { Action, Failure } from './trace';
import type { Detector } from './detector';
import { dispatch, settle } from './dispatcher';

export interface ReplayResult {
  skipped: number[];
  failure: Failure | null;
}

export async function replay(actions: readonly Action[], doc: Document, detector: Detector): Promise<ReplayResult> {
  const skipped: number[] = [];
  const before = detector.failures.length;
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]!;
    detector.setStep(i);
    if (doc.querySelector(action.selector) === null) {
      skipped.push(i);
      continue;
    }
    await dispatch(action, doc);
    await settle(doc.defaultView ?? undefined);
    const inv = detector.checkInvariants(i);
    if (inv !== null) {
      return { skipped, failure: inv };
    }
    if (detector.failures.length > before) {
      return { skipped, failure: detector.failures[before]! };
    }
  }
  return { skipped, failure: null };
}