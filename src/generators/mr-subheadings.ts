/**
 * WCA 2020 MR template sub-headings.
 *
 * Five of the fifteen MR sections gain named sub-headings to align the
 * Metadata Review structure with the official WCA 2020 MR template.  The
 * fifteen top-level sections, their titles, and their order are unchanged;
 * these sub-headings are an organising layer over each section's claims.
 *
 * Only sections 2, 3, 5, 6, and 7 have sub-headings.  The remaining ten
 * sections (1, 4, 8–15) are unstructured and have no entry here.
 *
 * The label strings are authoritative — they must match, verbatim, the
 * `subheading` value the model tags each claim with (see mr-prompts/) and
 * the labels rendered by the DOCX / Markdown exporters and the MrReview
 * screen.  Order within each array is the template display order.
 *
 * This module is pure data with no runtime dependencies, so it is safe to
 * import from both the Node generators/exporters and the Tauri webview
 * (React) code.
 */

/** Ordered sub-heading labels per section number (only 2, 3, 5, 6, 7). */
export const SECTION_SUBHEADINGS: Record<number, string[]> = {
  2: [
    "Legal framework",
    "Institutional framework and international collaboration",
    "Census staff",
  ],
  3: [
    "Reference day",
    "Reference periods",
  ],
  5: [
    "Census scope",
    "Statistical unit",
    "Community-level data",
  ],
  6: [
    "Geographic coverage",
    "Cut-off threshold and other exclusions",
  ],
  7: [
    "Methodological modality for conducting the census",
    "Relation to other censuses",
    "Frames",
    "Complete and/or sample enumeration methods",
    "Sample design",
    "Data collection methods",
    "Questionnaire(s) and items covered",
  ],
};

/** Standard WCA "not available" note used when a sub-heading has no claims. */
export const NOT_AVAILABLE_NOTE =
  "Information on this point was not available in the source documents provided.";

/**
 * The §7 sub-heading under which questionnaire content — including the derived
 * essential-items coverage sentence — belongs.  Exported as a named constant so
 * the exporters and the MrReview screen agree on the exact label without
 * repeating the magic string.
 */
export const QUESTIONNAIRE_ITEMS_SUBHEADING =
  "Questionnaire(s) and items covered";

/** Returns the ordered sub-heading labels for a section, or [] when it has none. */
export function subheadingsFor(sectionNumber: number): string[] {
  return SECTION_SUBHEADINGS[sectionNumber] ?? [];
}
