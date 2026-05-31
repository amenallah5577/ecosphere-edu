function sanitizeHttpUrl(url) {
  if (typeof url !== "string") return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function normalizeSources(results = []) {
  const seen = new Set();
  return results.reduce((sources, result) => {
    const url = sanitizeHttpUrl(result && result.url);
    if (!url || seen.has(url)) return sources;
    seen.add(url);
    sources.push({
      title: String(result.title || "Untitled source").slice(0, 180),
      url,
      snippet: String(result.content || "").replace(/\s+/g, " ").trim().slice(0, 600)
    });
    return sources;
  }, []).slice(0, 5);
}

function normalizeStringList(items, maximum) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, maximum);
}

function parseModelReport(rawContent) {
  const parsed = JSON.parse(rawContent);
  return {
    icon: String(parsed.icon || "✦").slice(0, 4),
    title: String(parsed.title || "Academic research brief").trim().slice(0, 120),
    summary: String(parsed.summary || "").trim().slice(0, 1600),
    keyFindings: normalizeStringList(parsed.keyFindings, 5),
    analysis: String(parsed.analysis || "").trim().slice(0, 5000),
    suggestedNextSteps: normalizeStringList(parsed.suggestedNextSteps, 4)
  };
}

function buildMarkdownReport(report) {
  const lines = [
    `# ${report.title}`,
    "",
    report.summary,
    "",
    "## Key findings",
    ...report.keyFindings.map((finding) => `- ${finding}`),
    "",
    "## Analysis",
    report.analysis,
    ""
  ];

  if (report.suggestedNextSteps.length) {
    lines.push("## Suggested next steps", ...report.suggestedNextSteps.map((step) => `- ${step}`), "");
  }

  lines.push(
    "## Sources",
    ...report.sources.map((source, index) => `${index + 1}. [${source.title}](${source.url})${source.snippet ? ` - ${source.snippet}` : ""}`),
    ""
  );

  if (report.documentMetadata) {
    lines.push(
      "## Analyzed document",
      `- File: ${report.documentMetadata.name}`,
      `- Size: ${report.documentMetadata.sizeLabel}`,
      ""
    );
  }

  return lines.join("\n");
}

module.exports = {
  buildMarkdownReport,
  normalizeSources,
  parseModelReport,
  sanitizeHttpUrl
};
