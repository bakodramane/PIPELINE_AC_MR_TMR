/**
 * MR Word (.docx) export generator.
 *
 * Reads drafts/mr/_claims.json and manifest.json, then produces a Word document
 * with all 15 MR sections.  Evidence-backed claims are listed with source refs;
 * empty sections show the standard WCA "not available" boilerplate.
 *
 * Output: exports/<country_iso3>-mr-<YYYY-MM-DD>.docx
 *
 * export async function exportMrDocx(projectDir: string): Promise<string>
 */

import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from "docx";
import type { Manifest, ClaimsJson, Claim } from "../project/schema";
import { MR_SECTION_TITLES } from "../types/ui";
import {
  subheadingsFor,
  NOT_AVAILABLE_NOTE,
  QUESTIONNAIRE_ITEMS_SUBHEADING,
} from "./mr-subheadings";
import { essentialItemsSentence } from "./essential-items-sentence";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await readFile(filePath, "utf-8")) as T;
}

const FAO_GREEN = "1B4F23";
const GREY = "808080";
const RULE_COLOUR = "CCCCCC";

function hRule(): Paragraph {
  return new Paragraph({
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: RULE_COLOUR },
    },
    spacing: { before: 120, after: 120 },
    children: [],
  });
}

/**
 * A WCA template sub-heading — Heading 2, visually subordinate to the section's
 * Heading 1: smaller (12pt), still bold, FAO green.
 */
function subheadingParagraph(label: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 120, after: 60 },
    children: [
      new TextRun({ text: label, bold: true, color: FAO_GREEN, size: 24 }),
    ],
  });
}

/** The derived essential-items sentence, rendered as an italic paragraph. */
function essentialItemsParagraph(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, italics: true })],
    spacing: { before: 80, after: 80 },
  });
}

/** The standard italic grey "not available" note for an empty (sub-)section. */
function notAvailableParagraph(): Paragraph {
  return new Paragraph({
    children: [
      new TextRun({ text: NOT_AVAILABLE_NOTE, italics: true, color: GREY }),
    ],
    spacing: { after: 160 },
  });
}

/** Render one claim as its text paragraph plus (draft-only) a source line. */
function claimParagraphs(claim: Claim, clean: boolean): Paragraph[] {
  const out: Paragraph[] = [
    new Paragraph({
      children: [new TextRun({ text: claim.text })],
      spacing: { after: 80 },
    }),
  ];
  // Source citations are internal references — omit them in the clean
  // (external distribution) version.  Draft mode keeps them for review.
  if (!clean && claim.sources.length > 0) {
    const sourceText = claim.sources.map((s) => s.page_id).join(", ");
    out.push(
      new Paragraph({
        children: [
          new TextRun({ text: `Source: ${sourceText}`, color: GREY, size: 18 }),
        ],
        spacing: { after: 120 },
      }),
    );
  }
  return out;
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

/**
 * Export the MR to Word (.docx).
 *
 * @param projectDir  Absolute path to the country project directory.
 * @param clean       When true, all sections that have generated claims are shown
 *                    (approval status is irrelevant — approval is a separate workflow
 *                    that does not gate the export).  The output filename has no
 *                    `-draft` suffix and is suitable for external distribution.
 *                    When false (default), the same content is included but the
 *                    filename carries a `-draft` suffix to flag it as internal.
 */
interface EiSummary {
  collected: number;
  partial: number;
  total_assessed: number;
  questionnaire_indexed?: boolean;
}

export async function exportMrDocx(projectDir: string, clean = false): Promise<string> {
  const manifest = await readJson<Manifest>(
    path.join(projectDir, "manifest.json"),
  );

  let claimsJson: ClaimsJson = {};
  try {
    claimsJson = await readJson<ClaimsJson>(
      path.join(projectDir, "drafts", "mr", "_claims.json"),
    );
  } catch {
    // _claims.json absent — all sections show "not available" boilerplate
  }

  // Read essential items summary if available — injected under §7's
  // "Questionnaire(s) and items covered" sub-heading (WCA 2020 template home).
  let eiSummary: EiSummary | null = null;
  try {
    const assessmentPath = path.join(projectDir, "drafts", "essential-items", "_assessment.json");
    await access(assessmentPath);
    const assessment = await readJson<{ summary?: EiSummary }>(assessmentPath);
    if (assessment.summary && typeof assessment.summary.collected === "number") {
      eiSummary = assessment.summary;
    }
  } catch {
    // Assessment absent or incomplete — skip injection
  }

  const today = new Date().toISOString().slice(0, 10);
  const children: Paragraph[] = [];

  // Title — country name, bold, 28pt
  children.push(
    new Paragraph({
      children: [
        new TextRun({ text: manifest.country, bold: true, size: 56 }),
      ],
      spacing: { after: 80 },
    }),
  );

  // Subtitle — census name + reference year, 14pt
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `${manifest.census_name} · ${manifest.reference_year}`,
          size: 28,
        }),
      ],
      spacing: { after: 200 },
    }),
  );

  // "Metadata Review" heading
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: "Metadata Review", bold: true })],
    }),
  );

  // Compiled-by line — small grey text
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Compiled by Ag Census MR TMR Compiler · ${today}`,
          color: GREY,
          size: 18,
        }),
      ],
      spacing: { after: 200 },
    }),
  );

  // Horizontal rule below header
  children.push(hRule());

  // Sections 1–15
  for (let n = 1; n <= 15; n++) {
    const title = MR_SECTION_TITLES[n] ?? `Section ${n}`;

    // Section heading — FAO green
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        children: [
          new TextRun({ text: `${n}. ${title}`, bold: true, color: FAO_GREEN }),
        ],
      }),
    );

    const sectionData = claimsJson[`section_${n}`];
    const claims = sectionData?.claims ?? [];
    const subheadings = subheadingsFor(n);

    // §7 only: the derived essential-items sentence, injected under the
    // "Questionnaire(s) and items covered" sub-heading when an assessment exists.
    const eiText = n === 7 && eiSummary ? essentialItemsSentence(eiSummary) : null;

    if (claims.length === 0 && !eiText) {
      // No sourceable content for this section — single section-level note.
      // Approval status does not gate the export.
      children.push(notAvailableParagraph());
    } else if (subheadings.length === 0) {
      // Unstructured section (§1, §4, §8–§15) — flat claim list, unchanged.
      for (const claim of claims) {
        children.push(...claimParagraphs(claim, clean));
      }
    } else {
      // Structured section (§2, §3, §5, §6, §7) — group claims under the WCA
      // template sub-headings, in template order.  Claims whose `subheading`
      // is empty/missing (including all claims from pre-sub-heading drafts)
      // render first, before the first sub-heading.
      const ungrouped = claims.filter((c) => !subheadings.includes(c.subheading ?? ""));
      for (const claim of ungrouped) {
        children.push(...claimParagraphs(claim, clean));
      }
      for (const label of subheadings) {
        children.push(subheadingParagraph(label));
        const group = claims.filter((c) => c.subheading === label);
        for (const claim of group) {
          children.push(...claimParagraphs(claim, clean));
        }
        // Inject the essential-items sentence after this sub-heading's own
        // claims (§7 "Questionnaire(s) and items covered" only).
        const injectEi = eiText && label === QUESTIONNAIRE_ITEMS_SUBHEADING;
        if (injectEi) {
          children.push(essentialItemsParagraph(eiText));
        }
        // Empty sub-heading with no injected content → standard "not available".
        if (group.length === 0 && !injectEi) {
          children.push(notAvailableParagraph());
        }
      }
    }

    // Thin rule between sections (not after the last)
    if (n < 15) {
      children.push(hRule());
    }
  }

  // Footer with page numbers
  const footer = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ children: [PageNumber.CURRENT] }),
          new TextRun({ text: " / " }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES] }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {},
        footers: { default: footer },
        children,
      },
    ],
  });

  const outputDir = path.join(projectDir, "exports");
  await mkdir(outputDir, { recursive: true });
  // Draft files get a -draft suffix; clean (final) files do not.
  const suffix   = clean ? "" : "-draft";
  const filename = `${manifest.country_iso3.toLowerCase()}-mr-${today}${suffix}.docx`;
  const outputPath = path.join(outputDir, filename);

  const buffer = await Packer.toBuffer(doc);
  await writeFile(outputPath, buffer);
  return outputPath;
}
