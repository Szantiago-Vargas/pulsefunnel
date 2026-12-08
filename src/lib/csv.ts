export type CsvCell = string | number | boolean | null | undefined | Date;

const FORMULA_PREFIXES = new Set(["=", "+", "-", "@"]);

export function escapeCsvCell(value: CsvCell): string {
  let text: string;
  if (value === null || value === undefined) {
    text = "";
  } else if (value instanceof Date) {
    text = value.toISOString();
  } else if (typeof value === "number") {
    text = Number.isFinite(value) ? String(value) : "";
  } else {
    text = String(value);
  }

  if (typeof value === "string") {
    // Spreadsheet formula injection starts after optional whitespace or
    // control characters, so the check runs on the trimmed leading char and
    // prefixes an apostrophe to force plain-text interpretation.
    const firstSignificantChar = text.replace(/^[\s\u0000-\u001f]+/, "")[0];
    if (firstSignificantChar && FORMULA_PREFIXES.has(firstSignificantChar)) {
      text = `'${text}`;
    }
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsv(headers: string[], rows: CsvCell[][]): string {
  if (headers.length === 0) {
    return "";
  }
  const lines = [
    headers.map((header) => escapeCsvCell(header)).join(","),
    ...rows.map((row) =>
      headers
        .map((_, index) => escapeCsvCell(row[index] ?? ""))
        .join(","),
    ),
  ];
  return `${lines.join("\r\n")}\r\n`;
}
