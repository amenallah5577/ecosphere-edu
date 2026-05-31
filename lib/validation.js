const MAX_PDF_BYTES = 5 * 1024 * 1024;

function validateTask(task) {
  if (typeof task !== "string") return "Enter a research question.";
  const normalized = task.trim();
  if (normalized.length < 3) return "Your research question must contain at least 3 characters.";
  if (normalized.length > 1000) return "Your research question must stay under 1000 characters.";
  return null;
}

function validatePdf(file) {
  if (!file) return null;
  if (file.mimetype !== "application/pdf") return "Only PDF documents can be analyzed.";
  if (file.size > MAX_PDF_BYTES) return "PDF files must be 5 MB or smaller.";
  return null;
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

module.exports = {
  MAX_PDF_BYTES,
  formatFileSize,
  validatePdf,
  validateTask
};
