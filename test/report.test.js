const test = require("node:test");
const assert = require("node:assert/strict");

const { buildMarkdownReport, normalizeSources, parseModelReport } = require("../lib/report");
const { formatFileSize, validatePdf, validateTask } = require("../lib/validation");

test("normalizes and deduplicates verified HTTP sources", () => {
  const sources = normalizeSources([
    { title: "Paper A", url: "https://example.com/paper", content: "Useful excerpt" },
    { title: "Duplicate", url: "https://example.com/paper", content: "Repeated" },
    { title: "Unsafe", url: "javascript:alert(1)", content: "No" }
  ]);
  assert.deepEqual(sources, [{
    title: "Paper A",
    url: "https://example.com/paper",
    snippet: "Useful excerpt"
  }]);
});

test("parses a bounded academic report and exports citations", () => {
  const report = parseModelReport(JSON.stringify({
    icon: "✦",
    title: "Learning Analytics Review",
    summary: "A short source-grounded summary [1].",
    keyFindings: ["Finding one [1]"],
    analysis: "A careful analysis [1].",
    suggestedNextSteps: ["Compare another dataset."]
  }));
  report.sources = [{ title: "Source", url: "https://example.com/", snippet: "Excerpt" }];
  report.documentMetadata = { name: "lecture.pdf", sizeLabel: "12 KB" };
  const markdown = buildMarkdownReport(report);
  assert.match(markdown, /## Sources/);
  assert.match(markdown, /\[Source\]\(https:\/\/example.com\/\)/);
  assert.match(markdown, /lecture\.pdf/);
});

test("validates academic questions and PDF limits", () => {
  assert.equal(validateTask("AI"), "Your research question must contain at least 3 characters.");
  assert.equal(validateTask("Compare two academic sources"), null);
  assert.equal(validatePdf({ mimetype: "text/plain", size: 12 }), "Only PDF documents can be analyzed.");
  assert.equal(validatePdf({ mimetype: "application/pdf", size: 6 * 1024 * 1024 }), "PDF files must be 5 MB or smaller.");
  assert.equal(formatFileSize(1536), "2 KB");
});
