import { connection } from "next/server";
import type { MarketPriceEntry } from "@/lib/prices";

const DEFAULT_MARKET_PRICES_URL =
  "https://api.bappenas.go.id/api/service/data-pihps/2";

const PRICE_KEYS = ["price", "harga", "value", "nilai", "amount"] as const;
const NAME_KEYS = [
  "name",
  "nama",
  "ingredient",
  "bahan",
  "komoditas",
  "label",
  "title",
] as const;

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[^\d.,-]/g, "").replace(/\.(?=\d{3}\b)/g, "");
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function firstNumber(record: Record<string, unknown>): number | null {
  for (const key of PRICE_KEYS) {
    const value = toNumber(record[key]);
    if (value !== null) return value;
  }
  return null;
}

function firstString(
  record: Record<string, unknown>,
  keys: readonly string[],
): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function asEntries(value: unknown): MarketPriceEntry[] | null {
  if (!Array.isArray(value)) return null;
  const entries: MarketPriceEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const price = firstNumber(record);
    if (price === null || price <= 0) continue;
    entries.push({
      ingredientId:
        typeof record.ingredientId === "string"
          ? record.ingredientId
          : typeof record.id === "string"
            ? record.id
            : undefined,
      name: firstString(record, NAME_KEYS),
      price,
      unit: firstString(record, ["unit", "satuan"]),
    });
  }
  return entries.length > 0 ? entries : null;
}

function extractEntries(payload: unknown): MarketPriceEntry[] {
  const direct = asEntries(payload);
  if (direct) return direct;

  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;

  for (const key of ["prices", "data", "items", "results", "harga"]) {
    const nested = asEntries(record[key]);
    if (nested) return nested;
  }

  // Common wrapper: { data: { prices: [...] } }
  if (record.data && typeof record.data === "object") {
    const nested = extractEntries(record.data);
    if (nested.length > 0) return nested;
  }

  // Flat map: { "Telur Ayam Negeri": 28000, ... }
  const mapped: MarketPriceEntry[] = [];
  for (const [name, value] of Object.entries(record)) {
    const price = toNumber(value);
    if (price !== null && price > 0) mapped.push({ name, price });
  }
  if (mapped.length > 0) return mapped;

  // Last resort: first array of objects that contains a price-like field.
  for (const value of Object.values(record)) {
    if (!Array.isArray(value)) continue;
    const entries = asEntries(value);
    if (entries) return entries;
  }

  return [];
}

export async function GET() {
  await connection();

  const apiKey = process.env.MARKET_PRICES_API_KEY;
  const apiUrl =
    process.env.MARKET_PRICES_API_URL ||
    (apiKey ? DEFAULT_MARKET_PRICES_URL : undefined);

  if (!apiUrl) {
    return Response.json({
      configured: false,
      prices: [] as MarketPriceEntry[],
      message:
        "MARKET_PRICES_API_URL belum diatur. Aplikasi memakai simulasi harga harian.",
    });
  }

  const headerName =
    process.env.MARKET_PRICES_API_KEY_HEADER?.trim() || "X-API-KEY";
  const defaultPrefix =
    headerName.toLowerCase() === "authorization" ? "Bearer " : "";
  const configuredPrefix = process.env.MARKET_PRICES_API_KEY_PREFIX;
  const prefix =
    configuredPrefix === undefined
      ? defaultPrefix
      : configuredPrefix && !configuredPrefix.endsWith(" ")
        ? `${configuredPrefix} `
        : configuredPrefix;

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  };
  if (apiKey) headers[headerName] = `${prefix}${apiKey}`;

  try {
    const response = await fetch(apiUrl, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      return Response.json(
        {
          configured: true,
          prices: [] as MarketPriceEntry[],
          error: `Sumber harga membalas status ${response.status}.`,
        },
        { status: 502 },
      );
    }

    const payload: unknown = await response.json();
    return Response.json({
      configured: true,
      source: "api",
      updatedAt: new Date().toISOString(),
      prices: extractEntries(payload),
    });
  } catch (error) {
    return Response.json(
      {
        configured: true,
        prices: [] as MarketPriceEntry[],
        error:
          error instanceof Error
            ? `Gagal mengambil harga pasar: ${error.message}`
            : "Gagal mengambil harga pasar.",
      },
      { status: 502 },
    );
  }
}
