
import seed from "../data/seed.json";
import { byKey } from "../modules";
import type { Page, Row } from "../types";

// ------------------------------------------------------
// TYPES
// ------------------------------------------------------

export type ListQuery = {
  page: number;
  size: number;
  q?: string;
  filter?: Record<string, string>;
};

export interface Session {
  token: string;
  expiresAt: number;
  user: {
    email: string;
    name: string;
    role: string;
  };
}

type ApiOptions = {
  auth?: boolean;
  unauthorizedEvent?: boolean;
};

type ApiError = {
  detail?: string;
  message?: string;
  error?: string;
};

// ------------------------------------------------------
// CONFIGURATION
// ------------------------------------------------------

const BASE = (import.meta.env.VITE_API_URL as string | undefined)
  ?.trim()
  .replace(/\/+$/, "");

const SKEY = "hdp:session";
const DATA_PREFIX = "hdp:data:";

const wait = (ms = 150) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const createId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

// ------------------------------------------------------
// SESSION MANAGEMENT
// ------------------------------------------------------

export const readSession = (): Session | null => {
  try {
    const raw = localStorage.getItem(SKEY);

    if (!raw) return null;

    const session = JSON.parse(raw) as Session;

    if (
      !session ||
      typeof session.token !== "string" ||
      typeof session.expiresAt !== "number" ||
      session.expiresAt <= Date.now()
    ) {
      localStorage.removeItem(SKEY);
      return null;
    }

    return session;
  } catch {
    localStorage.removeItem(SKEY);
    return null;
  }
};

export const writeSession = (session: Session | null): void => {
  if (!session) {
    localStorage.removeItem(SKEY);
    return;
  }

  localStorage.setItem(SKEY, JSON.stringify(session));
};

// ------------------------------------------------------
// API HELPERS
// ------------------------------------------------------

const buildQuery = (query?: ListQuery): string => {
  if (!query) return "";

  const params = new URLSearchParams();

  params.set("page", String(query.page));
  params.set("size", String(query.size));

  if (query.q?.trim()) {
    params.set("q", query.q.trim());
  }

  if (query.filter) {
    Object.entries(query.filter).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, value);
      }
    });
  }

  return `?${params.toString()}`;
};

const getErrorMessage = (data: unknown, fallback: string): string => {
  if (typeof data === "string" && data.trim()) {
    return data;
  }

  if (data && typeof data === "object") {
    const error = data as ApiError;

    if (typeof error.detail === "string") return error.detail;
    if (typeof error.message === "string") return error.message;
    if (typeof error.error === "string") return error.error;
  }

  return fallback;
};

const readResponse = async <T>(response: Response): Promise<T> => {
  const contentType = response.headers.get("content-type") || "";

  let data: unknown = null;

  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    try {
      data = await response.text();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new Error(
      getErrorMessage(data, `Request failed (${response.status}).`),
    );
  }

  return data as T;
};

const http = async <T>(
  endpoint: string,
  options: RequestInit = {},
  config: ApiOptions = {},
): Promise<T> => {
  if (!BASE) {
    throw new Error("API URL is not configured.");
  }

  const headers = new Headers(options.headers);

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (config.auth !== false) {
    const session = readSession();

    if (session?.token) {
      headers.set("Authorization", `Bearer ${session.token}`);
    }
  }

  let response: Response;

  try {
    response = await fetch(`${BASE}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Unable to connect to the server. Check your internet connection or API URL.",
    );
  }

  if (
    response.status === 401 &&
    config.unauthorizedEvent !== false
  ) {
    window.dispatchEvent(new Event("hdp:unauthorized"));
  }

  return readResponse<T>(response);
};

const requireBaseUrl = (): string => {
  if (!BASE) {
    throw new Error("Backend API is not configured.");
  }

  return BASE;
};

// ------------------------------------------------------
// LOCAL STORAGE DATA HELPERS
// ------------------------------------------------------

const getSeedRows = (moduleKey: string): Row[] => {
  const data = seed as Record<string, unknown>;
  const value = data[moduleKey];

  return Array.isArray(value) ? (value as Row[]) : [];
};

const load = (moduleKey: string): Row[] => {
  try {
    const raw = localStorage.getItem(`${DATA_PREFIX}${moduleKey}`);

    if (raw === null) {
      return getSeedRows(moduleKey);
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      console.warn(
        `Invalid local data for "${moduleKey}". Using seed data.`,
      );

      return getSeedRows(moduleKey);
    }

    return parsed as Row[];
  } catch (error) {
    console.error(`Could not load "${moduleKey}" data:`, error);
    return getSeedRows(moduleKey);
  }
};

const persist = (moduleKey: string, rows: Row[]): void => {
  try {
    localStorage.setItem(
      `${DATA_PREFIX}${moduleKey}`,
      JSON.stringify(rows),
    );
  } catch {
    throw new Error(
      "Could not save data. Browser storage may be full.",
    );
  }
};

const prepareRecord = (
  moduleKey: string,
  data: Partial<Row>,
): Row => {
  const module = byKey(moduleKey);

  const record = {
    ...data,
  } as Row;

  if (module.derive) {
    return module.derive(record);
  }

  return record;
};

const getModulePath = (moduleKey: string): string => {
  const module = byKey(moduleKey);
  return `/api/${module.path}`;
};

// ------------------------------------------------------
// DUPLICATE RECORD VALIDATION
// ------------------------------------------------------

const UNIQUE_RULES: Record<string, string[][]> = {
  "data-setup": [["type", "name"]],
  countries: [["countryCode"], ["countryName"]],
  portfolios: [["portfolioName"]],
  brands: [["brandName"]],
  categories: [["categoryName"]],
  subcategories: [["category", "subCategoryName"]],
  users: [["userCode"], ["email"]],
  "brand-category": [["brand", "category"]],
  products: [["barCode"]],
  stores: [["storeName", "country"]],
  notifications: [["title", "dateFrom", "dateTo"]],
  messages: [["title", "brandCategory", "startDate", "endDate"]],
  planograms: [
    ["brandCategory", "country", "planogramType"],
  ],
};

const normalizeValue = (value: unknown): string => {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\W_]/g, "");
};

const validateUniqueRecord = (
  moduleKey: string,
  data: Partial<Row>,
  rows: Row[],
  ignoreId?: string,
): void => {
  const rules = UNIQUE_RULES[moduleKey];

  if (!rules) return;

  const module = byKey(moduleKey);

  // Find the existing record being edited.
  const currentRecord = ignoreId
    ? rows.find(
        (row) => String(row.id) === String(ignoreId),
      )
    : undefined;

  for (const fields of rules) {
    const values = fields.map((field) =>
      normalizeValue(data[field]),
    );

    // Skip empty values.
    if (values.some((value) => !value)) continue;

    // Allow unchanged unique values on the current record.
    if (
      currentRecord &&
      fields.every(
        (field, index) =>
          normalizeValue(currentRecord[field]) === values[index],
      )
    ) {
      continue;
    }

    // Search for the same value in other records.
    const duplicate = rows.find((row) => {
      // Never compare the record currently being edited.
      if (
        ignoreId &&
        String(row.id) === String(ignoreId)
      ) {
        return false;
      }

      return fields.every(
        (field, index) =>
          normalizeValue(row[field]) === values[index],
      );
    });

    if (duplicate) {
      const labels = fields.map(
        (field) =>
          module.fields.find(
            (item) => item.name === field,
          )?.label || field,
      );

      throw new Error(
        `${labels.join(" + ")} already exists. Please enter a different value.`,
      );
    }
  }
};

// ------------------------------------------------------
// LOCAL API
// ------------------------------------------------------

const localApi = {
  async list(
    moduleKey: string,
    query: ListQuery,
  ): Promise<Page> {
    await wait();

    let rows = load(moduleKey);

    // Search
    const search = query.q?.trim().toLowerCase();

    if (search) {
      rows = rows.filter((row) =>
        Object.values(row).some((value) => {
          if (
            value === null ||
            value === undefined ||
            typeof value === "object"
          ) {
            return false;
          }

          return String(value).toLowerCase().includes(search);
        }),
      );
    }

    // Filters
    if (query.filter) {
      Object.entries(query.filter).forEach(([key, value]) => {
        if (!value) return;

        rows = rows.filter(
          (row) => String(row[key] ?? "") === value,
        );
      });
    }

    const total = rows.length;
    const page = Math.max(1, query.page || 1);
    const size = Math.max(1, query.size || 10);

    const start = (page - 1) * size;

    return {
      rows: rows.slice(start, start + size),
      total,
    };
  },

  async all(moduleKey: string): Promise<Row[]> {
    await wait();
    return load(moduleKey);
  },

  async get(moduleKey: string, id: string): Promise<Row> {
    await wait();

    const row = load(moduleKey).find(
      (item) => String(item.id) === String(id),
    );

    if (!row) {
      throw new Error("Record not found.");
    }

    return row;
  },

  async create(
    moduleKey: string,
    data: Partial<Row>,
  ): Promise<Row> {
    await wait();

    const rows = load(moduleKey);

    // Prevent duplicate records before saving.
    validateUniqueRecord(moduleKey, data, rows);

    const prepared = prepareRecord(moduleKey, data);

    const row: Row = {
      status: "Active",
      ...prepared,
      id: createId(),
    };

    persist(moduleKey, [...rows, row]);

    return row;
  },

  async update(
    moduleKey: string,
    id: string,
    data: Partial<Row>,
  ): Promise<Row> {
    await wait();

    const rows = load(moduleKey);

    // Find the existing record using its ID.
    const index = rows.findIndex(
      (row) => String(row.id) === String(id),
    );

    if (index === -1) {
      throw new Error("Record not found.");
    }

    const existingRecord = rows[index];

    // Merge existing data with edited form data.
    const mergedData = {
      ...existingRecord,
      ...data,
      id: existingRecord.id,
    };

    // Validate duplicates while ignoring the current record.
    validateUniqueRecord(
      moduleKey,
      mergedData,
      rows,
      String(existingRecord.id),
    );

    const updated = prepareRecord(moduleKey, mergedData);

    const row: Row = {
      ...updated,
      id: existingRecord.id,
    };

    const nextRows = [...rows];
    nextRows[index] = row;

    persist(moduleKey, nextRows);

    return row;
  },

  async remove(moduleKey: string, id: string): Promise<void> {
    await wait();

    const rows = load(moduleKey);

    const nextRows = rows.filter(
      (row) => String(row.id) !== String(id),
    );

    if (nextRows.length === rows.length) {
      throw new Error("Record not found.");
    }

    persist(moduleKey, nextRows);
  },

  async analytics(): Promise<unknown> {
    await wait();

    return (seed as Record<string, unknown>).analytics ?? {};
  },
};

// ------------------------------------------------------
// REMOTE API
// ------------------------------------------------------

const remoteApi = {
  async list(
    moduleKey: string,
    query: ListQuery,
  ): Promise<Page> {
    const path = getModulePath(moduleKey);

    const result = await http<Page>(
      `${path}${buildQuery(query)}`,
    );

    return {
      rows: Array.isArray(result?.rows) ? result.rows : [],
      total: Number(result?.total ?? 0),
    };
  },

  async all(moduleKey: string): Promise<Row[]> {
    const path = getModulePath(moduleKey);

    const result = await http<Page | Row[]>(`${path}?all=true`);

    if (Array.isArray(result)) {
      return result;
    }

    return Array.isArray(result?.rows) ? result.rows : [];
  },

  async get(moduleKey: string, id: string): Promise<Row> {
    const path = getModulePath(moduleKey);

    return http<Row>(`${path}/${encodeURIComponent(id)}`);
  },

  async create(
    moduleKey: string,
    data: Partial<Row>,
  ): Promise<Row> {
    const path = getModulePath(moduleKey);

    return http<Row>(path, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async update(
    moduleKey: string,
    id: string,
    data: Partial<Row>,
  ): Promise<Row> {
    const path = getModulePath(moduleKey);

    return http<Row>(`${path}/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async remove(moduleKey: string, id: string): Promise<void> {
    const path = getModulePath(moduleKey);

    await http<void>(
      `${path}/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
  },

  async analytics(): Promise<unknown> {
    return http<unknown>("/api/analytics");
  },
};

// ------------------------------------------------------
// AUTHENTICATION API
// ------------------------------------------------------

const remoteAuth = {
  async login(email: string, password: string): Promise<Session> {
    const result = await http<{
      access_token?: string;
      token?: string;
      expires_in?: number;
      user?: {
        email?: string;
        name?: string;
        fullName?: string;
        role?: string;
      };
    }>(
      "/auth/login",
      {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
        }),
      },
      {
        auth: false,
        unauthorizedEvent: false,
      },
    );

    const token = result.access_token || result.token;

    if (!token) {
      throw new Error(
        "Login response did not contain an access token.",
      );
    }

    const expiresIn = Number(result.expires_in || 28800);
    const user = result.user || {};

    const session: Session = {
      token,
      expiresAt: Date.now() + expiresIn * 1000,
      user: {
        email: user.email || email,
        name: user.name || user.fullName || "Admin",
        role: user.role || "Admin",
      },
    };

    writeSession(session);

    return session;
  },

  async logout(): Promise<void> {
    try {
      await http<void>(
        "/auth/logout",
        { method: "POST" },
      );
    } finally {
      writeSession(null);
    }
  },
};

// ------------------------------------------------------
// DEMO AUTHENTICATION
// ------------------------------------------------------

// Demo-only login. These credentials are not secure.
// Replace this with real backend authentication before production.

const localAuth = {
  async login(email: string, password: string): Promise<Session> {
    await wait();

    if (
      email.trim().toLowerCase() !== "admin@hdp-me.com" ||
      password !== "Admin@123"
    ) {
      throw new Error("Incorrect e-mail or password.");
    }

    const session: Session = {
      token: `demo-${createId()}`,
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
      user: {
        email: email.trim(),
        name: "Admin hdp-me",
        role: "Admin Head",
      },
    };

    writeSession(session);

    return session;
  },

  async logout(): Promise<void> {
    writeSession(null);
  },
};

// ------------------------------------------------------
// EXPORTS
// ------------------------------------------------------

export const api = BASE ? remoteApi : localApi;

export const authApi = BASE ? remoteAuth : localAuth;

export const isDemo = !BASE;

export { requireBaseUrl };
