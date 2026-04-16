const express = require("express");

const app = express();

const PORT = Number(process.env.PORT || 3000);
const SOURCE_URL =
  process.env.DUBAI_MALL_SOURCE_URL ||
  "https://thedubaimall.com/en/data/get-all-stores";
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS || 5 * 60 * 1000);
const DEFAULT_LIMIT = Number(process.env.DEFAULT_LIMIT || 5);
const CATEGORY_LIMIT = Number(process.env.CATEGORY_LIMIT || 10);
const CUISINE_LIMIT = Number(process.env.CUISINE_LIMIT || 10);

let cache = {
  data: null,
  expiresAt: 0,
};

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function arrayOfNames(items) {
  if (!Array.isArray(items)) {
    return [];
  }
  return items
    .map((item) => (item && typeof item.name === "string" ? item.name : null))
    .filter(Boolean);
}

function simplifyStore(store) {
  return {
    name: store?.name || null,
    slug: store?.slug || null,
    phone: store?.phone || null,
    email: store?.email || null,
    level: store?.level || null,
    unitNumber: store?.unitNumber || null,
    closestParkingEntrance: store?.closestParkingEntrance
      ? {
          name: store.closestParkingEntrance.name || null,
          description: store.closestParkingEntrance.description || null,
        }
      : null,
    categories: arrayOfNames(store?.categories),
    tags: arrayOfNames(store?.tags),
  };
}

function compareByStoreName(query, store) {
  const storeName = normalize(store?.name);
  if (!query || !storeName) {
    return 0;
  }
  if (storeName === query) {
    return 100;
  }
  if (storeName.startsWith(query)) {
    return 75;
  }
  if (storeName.includes(query)) {
    return 50;
  }
  return 0;
}

async function fetchStores() {
  const response = await fetch(SOURCE_URL, {
    headers: {
      Accept: "application/json",
      "User-Agent": "dubai-mall-middleware/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Source endpoint returned ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("Source endpoint did not return an array");
  }

  return data;
}

async function fetchStoresCached() {
  const now = Date.now();
  if (cache.data && cache.expiresAt > now) {
    return cache.data;
  }

  const data = await fetchStores();
  cache = {
    data,
    expiresAt: now + CACHE_TTL_MS,
  };
  return data;
}

function sendError(res, status, message) {
  res.status(status).json({
    error: message,
  });
}

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    sourceUrl: SOURCE_URL,
    cacheTtlMs: CACHE_TTL_MS,
  });
});

app.get("/dubai-mall/stores/search", async (req, res) => {
  try {
    const query = normalize(req.query.query);
    const limit = Number(req.query.limit || DEFAULT_LIMIT);
    if (!query) {
      return sendError(res, 400, "Missing required query parameter: query");
    }

    const stores = await fetchStoresCached();
    const items = stores
      .map((store) => ({ store, score: compareByStoreName(query, store) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((entry) => simplifyStore(entry.store));

    res.json({
      count: items.length,
      items,
    });
  } catch (error) {
    sendError(res, 500, `Failed to search stores: ${error.message}`);
  }
});

app.get("/dubai-mall/stores/location", async (req, res) => {
  try {
    const query = normalize(req.query.query);
    if (!query) {
      return sendError(res, 400, "Missing required query parameter: query");
    }

    const stores = await fetchStoresCached();
    const items = stores
      .map((store) => ({ store, score: compareByStoreName(query, store) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 1)
      .map((entry) => simplifyStore(entry.store));

    res.json({
      count: items.length,
      items,
    });
  } catch (error) {
    sendError(res, 500, `Failed to lookup store location: ${error.message}`);
  }
});

app.get("/dubai-mall/stores/by-category", async (req, res) => {
  try {
    const category = normalize(req.query.category);
    const limit = Number(req.query.limit || CATEGORY_LIMIT);
    if (!category) {
      return sendError(res, 400, "Missing required query parameter: category");
    }

    const stores = await fetchStoresCached();
    const items = stores
      .filter((store) =>
        arrayOfNames(store.categories).some((name) =>
          normalize(name).includes(category)
        )
      )
      .slice(0, limit)
      .map(simplifyStore);

    res.json({
      count: items.length,
      items,
    });
  } catch (error) {
    sendError(res, 500, `Failed to search categories: ${error.message}`);
  }
});

app.get("/dubai-mall/restaurants/by-cuisine", async (req, res) => {
  try {
    const cuisine = normalize(req.query.cuisine);
    const limit = Number(req.query.limit || CUISINE_LIMIT);
    if (!cuisine) {
      return sendError(res, 400, "Missing required query parameter: cuisine");
    }

    const stores = await fetchStoresCached();
    const items = stores
      .filter((store) => {
        const categories = arrayOfNames(store.categories).map(normalize);
        const tags = arrayOfNames(store.tags).map(normalize);

        const isDining =
          categories.includes("restaurant") ||
          categories.includes("cafe") ||
          categories.includes("café") ||
          categories.includes("dining") ||
          categories.includes("fast food");

        const matchesCuisine = tags.some((tag) => tag.includes(cuisine));
        return isDining && matchesCuisine;
      })
      .slice(0, limit)
      .map(simplifyStore);

    res.json({
      count: items.length,
      items,
    });
  } catch (error) {
    sendError(res, 500, `Failed to search cuisine: ${error.message}`);
  }
});

app.get("/dubai-mall/parking/live", (_req, res) => {
  res.status(501).json({
    error:
      "Live parking is not implemented in this middleware yet. Use the static parking knowledge or add a parking wrapper source.",
  });
});

app.listen(PORT, () => {
  console.log(`Dubai Mall middleware listening on port ${PORT}`);
});
