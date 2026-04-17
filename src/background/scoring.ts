/**
 * Background-side scoring entry point. Thin wrapper that asks the risk
 * engine for a {@link ScanResult} given the inputs we've collected.
 * Kept separate from riskEngine so we can later compose multiple sources
 * (local + async external reputation) here without touching pure engine code.
 */

import { buildScanResult } from '@shared/riskEngine';
import type { PageSignals, ScanResult, UserSettings } from '@shared/types';
import { analyzeUrl } from '@shared/urlAnalysis';

export interface ScoringInputs {
  url: string;
  title?: string;
  pageSignals?: PageSignals;
  settings: UserSettings;
}

export function runScoring(inputs: ScoringInputs): ScanResult {
  const urlAnalysis = analyzeUrl(inputs.url);
  return buildScanResult(inputs.url, inputs.title ?? '', {
    urlAnalysis,
    pageSignals: inputs.pageSignals,
    settings: inputs.settings,
  });
}
