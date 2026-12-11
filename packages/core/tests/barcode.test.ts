import { describe, expect, it, vi } from "vitest";
import { cleanBarcode, lookupBarcode } from "../src/ingredient-research";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const fetchOf = (res: Response) => vi.fn(async () => res) as unknown as typeof fetch;

const oats = {
  code: "5201234567890",
  product_name: "Rolled oats",
  brands: "Example Mills",
  nutriments: { "energy-kcal_100g": 372, proteins_100g: 13.5, carbohydrates_100g: 58.7, fat_100g: 7, fiber_100g: 10 },
};

describe("cleanBarcode", () => {
  it("keeps the digits of an EAN-13, an EAN-8, a UPC-A and a GTIN-14, leading zeros included", () => {
    expect(cleanBarcode("5201234567890")).toBe("5201234567890");
    expect(cleanBarcode("96385074")).toBe("96385074");
    expect(cleanBarcode("034000470693")).toBe("034000470693");
    expect(cleanBarcode("05201234567890")).toBe("05201234567890");
  });

  it("drops spaces and hyphens", () => {
    expect(cleanBarcode(" 520 1234-567890 ")).toBe("5201234567890");
  });

  it("refuses anything that cannot be a barcode", () => {
    for (const bad of ["", "123456", "123456789012345", "52012345678ab", "oats"]) expect(cleanBarcode(bad), bad).toBeNull();
  });
});

describe("lookupBarcode", () => {
  it("returns the product as a proposal, asking for the code as given", async () => {
    const fetchImpl = fetchOf(json({ status: 1, code: oats.code, product: oats }));
    const r = await lookupBarcode("520 1234 567890", { fetchImpl });
    expect(r.status).toBe("found");
    if (r.status !== "found") return;
    expect(r.proposal).toMatchObject({ name: "Rolled oats", brand: "Example Mills", calories_per_100g: 372, protein_per_100g: 13.5, source: "off", source_id: oats.code });
    const [url, init] = (fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).toBe("https://world.openfoodfacts.org/api/v2/product/5201234567890.json?fields=code,product_name,brands,nutriments");
    expect((init.headers as Record<string, string>)["User-Agent"]).toContain("macro-engine-core");
  });

  it("says not found for status 0 and for a 404", async () => {
    expect(await lookupBarcode("5201234567890", { fetchImpl: fetchOf(json({ status: 0, status_verbose: "product not found" })) })).toEqual({ status: "not_found", code: "5201234567890" });
    expect(await lookupBarcode("5201234567890", { fetchImpl: fetchOf(json({ status: 0 }, 404)) })).toEqual({ status: "not_found", code: "5201234567890" });
  });

  it("tells a product without calories apart from one that is missing", async () => {
    const bare = { code: oats.code, product_name: "Rolled oats", nutriments: {} };
    expect(await lookupBarcode(oats.code, { fetchImpl: fetchOf(json({ status: 1, product: bare })) })).toEqual({
      status: "no_nutrition",
      code: oats.code,
      name: "Rolled oats",
      source_url: `https://world.openfoodfacts.org/product/${oats.code}`,
    });
  });

  it("throws on a server error and on a code that is not a barcode, never answering not found", async () => {
    await expect(lookupBarcode(oats.code, { fetchImpl: fetchOf(json({}, 503)) })).rejects.toThrow("Open Food Facts HTTP 503");
    await expect(lookupBarcode("oats", { fetchImpl: fetchOf(json({ status: 1, product: oats })) })).rejects.toThrow(RangeError);
  });
});
