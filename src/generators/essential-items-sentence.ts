/**
 * Derived essential-items sentence for the MR §7 "Questionnaire(s) and items
 * covered" sub-heading.
 *
 * The same one-line summary is rendered in three places — the DOCX export, the
 * Markdown export, and the MrReview screen — so the wording lives here once.
 *
 * This module is pure (no I/O, no Node built-ins) and therefore safe to import
 * from both the Node exporters and the Tauri webview (React) code.
 */

/** The subset of the essential-items assessment summary this sentence needs. */
export interface EssentialItemsSummaryLike {
  collected: number;
  partial: number;
  /**
   * False when the assessment was made from the report narrative only (no
   * questionnaire document was indexed).  Older assessments may omit it; a
   * missing value is treated as "indexed" (no qualifier) for backward
   * compatibility.
   */
  questionnaire_indexed?: boolean;
}

/**
 * Build the derived essential-items sentence.
 *
 * Example: "The census questionnaire collected 18 of the 23 WCA 2020 essential
 * items (3 partially)."  When `questionnaire_indexed` is explicitly false a
 * qualifier is appended noting the evidentiary basis.
 */
export function essentialItemsSentence(
  summary: EssentialItemsSummaryLike,
): string {
  const partialNote = summary.partial > 0 ? ` (${summary.partial} partially)` : "";
  const qualifier =
    summary.questionnaire_indexed === false
      ? " (assessment based on report narrative; no questionnaire indexed)"
      : "";
  return `The census questionnaire collected ${summary.collected} of the 23 WCA 2020 essential items${partialNote}.${qualifier}`;
}
