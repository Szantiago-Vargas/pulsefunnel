import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "@/lib/csv";

describe("escapeCsvCell", () => {
  it("returns plain text unchanged", () => {
    expect(escapeCsvCell("hola mundo")).toBe("hola mundo");
  });

  it("quotes values containing commas", () => {
    expect(escapeCsvCell("uno, dos")).toBe('"uno, dos"');
  });

  it("doubles embedded double quotes", () => {
    expect(escapeCsvCell('dijo "hola"')).toBe('"dijo ""hola"""');
  });

  it("quotes values containing newlines", () => {
    expect(escapeCsvCell("línea uno\nlínea dos")).toBe(
      '"línea uno\nlínea dos"',
    );
  });

  it("neutralizes spreadsheet formulas", () => {
    expect(escapeCsvCell("=2+5")).toBe("'=2+5");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-2+5")).toBe("'-2+5");
    expect(escapeCsvCell("@INFORMULA")).toBe("'@INFORMULA");
    expect(escapeCsvCell("  =2+5")).toBe("'  =2+5");
  });

  it("converts null and undefined to empty strings", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
  });

  it("serializes numbers, booleans, and dates", () => {
    expect(escapeCsvCell(42)).toBe("42");
    expect(escapeCsvCell(-7)).toBe("-7");
    expect(escapeCsvCell(true)).toBe("true");
    expect(escapeCsvCell(new Date("2026-07-01T12:00:00.000Z"))).toBe(
      "2026-07-01T12:00:00.000Z",
    );
  });

  it("maps non-finite numbers to empty strings", () => {
    expect(escapeCsvCell(Number.NaN)).toBe("");
    expect(escapeCsvCell(Number.POSITIVE_INFINITY)).toBe("");
  });
});

describe("buildCsv", () => {
  it("builds a CRLF document with a header row", () => {
    const csv = buildCsv(
      ["Correo", "Variante"],
      [
        ["persona@ejemplo.com", "A"],
        ["otra@ejemplo.com", "B"],
      ],
    );

    expect(csv).toBe(
      "Correo,Variante\r\npersona@ejemplo.com,A\r\notra@ejemplo.com,B\r\n",
    );
  });

  it("pads missing cells and ignores extra cells", () => {
    const csv = buildCsv(["A", "B"], [["solo"], ["uno", "dos", "extra"]]);

    expect(csv).toBe("A,B\r\nsolo,\r\nuno,dos\r\n");
  });

  it("returns an empty string when there are no headers", () => {
    expect(buildCsv([], [["x"]])).toBe("");
  });
});
