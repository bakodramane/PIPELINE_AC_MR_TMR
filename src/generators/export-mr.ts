/**
 * MR Markdown export generator.
 *
 * Reads drafts/mr/_claims.json and manifest.json, then produces a Markdown
 * document with all 15 MR sections in order.  Each section shows its
 * evidence-backed claims with source references.  Sections with no claims
 * get the standard WCA "not available" boilerplate.
 *
 * Format per section:
 *
 *   ### <n>. <Title>
 *
 *   <claim text>
 *   > Source: <page_id>, p.<page_number>
 *
 *   ---
 *
 * Output: exports/<country_iso3>-mr-<YYYY-MM-DD>.md
 *
 * export async function exportMr(projectDir: string): Promise<string>
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { Manifest, ClaimsJson, Claim } from "../project/schema";
import { MR_SECTION_TITLES } from "../types/ui";
import {
  subheadingsFor,
  NOT_AVAILABLE_NOTE,
  QUESTIONNAIRE_ITEMS_SUBHEADING,
} from "./mr-subheadings";
import {
  essentialItemsSentence,
  type EssentialItemsSummaryLike,
} from "./essential-items-sentence";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await readFile(filePath, "utf-8")) as T;
}

/**
 * Extract page number from a page_id like "01-main-report-p014" → "14".
 * The page_id format is <doc-id>-p<zero-padded-number>.
 * Returns "?" when the pattern is not recognised.
 */
function extractPageNum(pageId: string): string {
  const match = pageId.match(/-p0*(\d+)$/);
  return match ? String(parseInt(match[1], 10)) : "?";
}

/** Render one claim's text plus (draft-only) source reference lines. */
function claimMarkdown(claim: Claim, clean: boolean): string {
  let md = `${claim.text}\n`;
  // Source citations are internal references — omit them in the clean version.
  if (!clean) {
    for (const src of claim.sources) {
      const pageNum = extractPageNum(src.page_id);
      md += `> Source: ${src.page_id}, p.${pageNum}\n`;
    }
  }
  return md + `\n`;
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

/**
 * Export the MR to Markdown.
 *
 * @param projectDir  Absolute path to the country project directory.
 * @param clean       When true, all sections that have generated claims are shown
 *                    (approval status is irrelevant — approval is a separate workflow
 *                    that does not gate the export).  The output filename has no
 *                    `-draft` suffix and is suitable for external distribution.
 *                    When false (default), the same content is included but the
 *                    filename carries a `-draft` suffix to flag it as internal.
 */
export async function exportMr(projectDir: string, clean = false): Promise<string> {
  // ── Read inputs ──────────────────────────────────────────────────────────
  const manifest = await readJson<Manifest>(path.join(projectDir, "manifest.json"));

  let claimsJson: ClaimsJson = {};
  try {
    claimsJson = await readJson<ClaimsJson>(
      path.join(projectDir, "drafts", "mr", "_claims.json"),
    );
  } catch {
    // _claims.json absent — all sections will show "not available" boilerplate
  }

  // Essential-items summary, if the assessment has been run.  Injected under
  // §7's "Questionnaire(s) and items covered" sub-heading (WCA 2020 template).
  let eiSummary: EssentialItemsSummaryLike | null = null;
  try {
    const assessment = await readJson<{ summary?: EssentialItemsSummaryLike }>(
      path.join(projectDir, "drafts", "essential-items", "_assessment.json"),
    );
    if (assessment.summary && typeof assessment.summary.collected === "number") {
      eiSummary = assessment.summary;
    }
  } catch {
    // _assessment.json absent or incomplete — omit the sentence entirely.
  }

  // ── Build Markdown document ──────────────────────────────────────────────
  const today = new Date().toISOString().slice(0, 10);

  let md = `# ${manifest.country} — ${manifest.census_name}\n\n`;
  md += `## Metadata Review\n\n`;
  md += `Generated: ${today}\n\n`;
  md += `---\n\n`;

  for (let n = 1; n <= 15; n++) {
    const title = MR_SECTION_TITLES[n] ?? `Section ${n}`;
    md += `### ${n}. ${title}\n\n`;

    const sectionData = claimsJson[`section_${n}`];
    const claims = sectionData?.claims ?? [];
    const subheadings = subheadingsFor(n);

    // §7 only: the derived essential-items sentence, injected under the
    // "Questionnaire(s) and items covered" sub-heading when an assessment exists.
    const eiText = n === 7 && eiSummary ? essentialItemsSentence(eiSummary) : null;

    if (claims.length === 0 && !eiText) {
      // No sourceable content for this section — single section-level note.
      // Approval status does not gate the export.
      md += `*${NOT_AVAILABLE_NOTE}*\n\n`;
    } else if (subheadings.length === 0) {
      // Unstructured section (§1, §4, §8–§15) — flat claim list, unchanged.
      for (const claim of claims) {
        md += claimMarkdown(claim, clean);
      }
    } else {
      // Structured section (§2, §3, §5, §6, §7) — group under WCA template
      // sub-headings (`#### `). Claims with an empty/missing subheading
      // (including all claims from pre-sub-heading drafts) render first.
      const ungrouped = claims.filter((c) => !subheadings.includes(c.subheading ?? ""));
      for (const claim of ungrouped) {
        md += claimMarkdown(claim, clean);
      }
      for (const label of subheadings) {
        md += `#### ${label}\n\n`;
        const group = claims.filter((c) => c.subheading === label);
        for (const claim of group) {
          md += claimMarkdown(claim, clean);
        }
        // Inject the essential-items sentence after this sub-heading's own
        // claims (§7 "Questionnaire(s) and items covered" only).
        const injectEi = eiText && label === QUESTIONNAIRE_ITEMS_SUBHEADING;
        if (injectEi) {
          md += `*${eiText}*\n\n`;
        }
        // Empty sub-heading with no injected content → standard "not available".
        if (group.length === 0 && !injectEi) {
          md += `*${NOT_AVAILABLE_NOTE}*\n\n`;
        }
      }
    }

    if (n < 15) {
      md += `---\n\n`;
    }
  }

  // ── Write output file ─────────────────────────────────────────────────────
  const outputDir = path.join(projectDir, "exports");
  await mkdir(outputDir, { recursive: true });
  // Draft files get a -draft suffix; clean (final) files do not.
  const suffix   = clean ? "" : "-draft";
  const filename = `${manifest.country_iso3.toLowerCase()}-mr-${today}${suffix}.md`;
  const outputPath = path.join(outputDir, filename);

  await writeFile(outputPath, md, "utf-8");
  return outputPath;
}
