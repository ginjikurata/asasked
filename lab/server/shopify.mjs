// Search across Shopify stores through Shopify's Global Catalog (UCP catalog MCP). Read-only: no cart,
// no checkout, nothing is ordered. These stores take regular card payment on their own site.
// With SHOPIFY_CATALOG_CLIENT_ID / SHOPIFY_CATALOG_CLIENT_SECRET (Shopify Dev Dashboard → Catalogs → API
// key) we use our own rate limit; without them the keyless shared pool, which Shopify rate-limits per IP
// and does not mean for production. Keys live only in the server env, never in the repo.

const ENDPOINT = process.env.SHOPIFY_CATALOG_URL || "https://catalog.shopify.com/api/ucp/mcp";
const TOKEN_URL = "https://api.shopify.com/auth/access_token";
const PROFILE = "https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json";
const TIMEOUT_MS = 15_000;

export class ShopifyError extends Error {}

let token = null; // { value, until }

async function bearer() {
  const id = (process.env.SHOPIFY_CATALOG_CLIENT_ID ?? "").trim();
  const secret = (process.env.SHOPIFY_CATALOG_CLIENT_SECRET ?? "").trim();
  if (!id || !secret) return null;
  if (token && token.until > Date.now()) return token.value;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: id, client_secret: secret, grant_type: "client_credentials" }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body.access_token !== "string") {
    console.error("shopify token", res.status);
    return null; // fall back to keyless rather than fail the search
  }
  // Tokens live 60 minutes; renew 5 minutes early.
  const ttl = Number(body.expires_in) > 0 ? Number(body.expires_in) * 1000 : 3_600_000;
  token = { value: body.access_token, until: Date.now() + ttl - 300_000 };
  return token.value;
}

const cents = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) / 100 : null);
const clip = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
const httpUrl = (v) => {
  try {
    const u = new URL(String(v));
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
};

// Shopify's buy-now link (/buy/{variant}:{qty}): the store's own checkout with the item in it. Kept
// only as https on the store's site or its *.myshopify.com name, so a card can't point elsewhere.
function buyLink(v, hosts) {
  const u = httpUrl(v);
  if (!u) return undefined;
  const { protocol, hostname } = new URL(u);
  const host = hostname.replace(/^www\./, "");
  return protocol === "https:" && hosts.includes(host) ? u : undefined;
}

function shape(p) {
  const v = p.variants?.[0] ?? {};
  const price = v.price ?? p.price_range?.min ?? {};
  const list = v.list_price;
  const seller = v.seller ?? {};
  const url = httpUrl(v.url) ?? httpUrl(p.url);
  // seller.domain is the shop's *.myshopify.com name (what UCP cart calls want); people know the site
  // from the link, so the card shows that host.
  const site = url ? new URL(url).hostname.replace(/^www\./, "") : "";
  return {
    title: clip(p.title, 200),
    url,
    store: clip(seller.name, 80) || site,
    store_domain: site || clip(seller.domain, 120),
    shop_domain: clip(seller.domain, 120) || undefined,
    price: cents(price.amount),
    currency: clip(price.currency, 3) || null,
    list_price: list && Number(list.amount) > Number(price.amount) ? cents(list.amount) : undefined,
    price_is_from: (p.variants?.length ?? 0) > 1 && p.price_range?.min?.amount !== p.price_range?.max?.amount ? true : undefined,
    rating: Number.isFinite(Number(p.rating?.value)) ? Number(p.rating.value) : undefined,
    reviews: Number.isInteger(p.rating?.count) ? p.rating.count : undefined,
    in_stock: v.availability?.available ?? undefined,
    checkout_url: buyLink(v.checkout_url, [site, String(seller.domain ?? "").toLowerCase()].filter(Boolean)),
    image: httpUrl(p.media?.[0]?.url) ?? undefined,
  };
}

// query: the person's words. maxPrice in dollars. country: ISO 3166-1 alpha-2.
export async function searchStores(query, { maxPrice, country = "US", limit = 10 } = {}) {
  const filters = { available: true, ships_to: { country } };
  if (maxPrice > 0) filters.price = { max: Math.round(maxPrice * 100) };
  const body = {
    jsonrpc: "2.0",
    method: "tools/call",
    id: 1,
    params: {
      name: "search_catalog",
      arguments: {
        meta: { "ucp-agent": { profile: PROFILE } },
        catalog: { query, view: "compact", context: { address_country: country }, filters, pagination: { limit } },
      },
    },
  };
  const headers = { "content-type": "application/json", accept: "application/json" };
  const auth = await bearer();
  if (auth) headers.authorization = `Bearer ${auth}`;

  let res;
  try {
    res = await fetch(ENDPOINT, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    console.error("shopify search", e?.name ?? e);
    throw new ShopifyError("Shopify stores did not answer in time. Try again in a minute.");
  }
  if (res.status === 429) throw new ShopifyError("Too many searches in Shopify stores right now. Try again in a minute.");
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.error || data.result?.isError) {
    console.error("shopify search", res.status, data?.error?.message ?? "");
    throw new ShopifyError("Search in Shopify stores failed. Try again later.");
  }
  const sc = data.result?.structuredContent ?? {};
  const results = (sc.products ?? []).map(shape).filter((r) => r.url && r.title);
  return {
    total: Number.isInteger(sc.pagination?.total_count) ? sc.pagination.total_count : results.length,
    results,
    keyed: Boolean(auth),
  };
}
