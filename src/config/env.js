import "dotenv/config";

const missingKeys = [];

function requireEnv(key, { allowEmpty = false } = {}) {
  const value = process.env[key];
  if (value === undefined) {
    missingKeys.push(key);
    return "";
  }

  const trimmed = String(value).trim();
  if (!allowEmpty && trimmed === "") {
    missingKeys.push(key);
    return "";
  }

  return trimmed;
}

function parseRequiredPort(key) {
  const raw = requireEnv(key);
  if (!raw) return 0;

  if (!/^\d+$/.test(raw)) {
    throw new Error(`[config] Environment variable ${key} must be a valid integer port (got "${raw}").`);
  }

  const port = Number(raw);
  if (port < 1 || port > 65535) {
    throw new Error(`[config] Environment variable ${key} must be between 1 and 65535 (got "${raw}").`);
  }

  return port;
}

function deepFreeze(obj) {
  if (obj && typeof obj === "object" && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const value of Object.values(obj)) {
      deepFreeze(value);
    }
  }
  return obj;
}

const nodeEnv = requireEnv("NODE_ENV");
const serverPort = parseRequiredPort("PORT");
const dbPort = parseRequiredPort("DB_PORT");

const dbHost = requireEnv("DB_HOST");
const dbUser = requireEnv("DB_USER");
const dbPassword = requireEnv("DB_PASSWORD", { allowEmpty: true });
const dbName = requireEnv("DB_NAME");
const jwtSecret = requireEnv("JWT_SECRET");
const ninerouterUrl = requireEnv("NINEROUTER_URL");
const ninerouterApiKey = requireEnv("NINEROUTER_API_KEY");
const ninerouterModel = requireEnv("NINEROUTER_MODEL");

if (missingKeys.length > 0) {
  throw new Error(
    `[config] Missing required environment variable(s): ${missingKeys.join(", ")}. Check your .env file.`
  );
}

export const env = deepFreeze({
  server: {
    nodeEnv,
    isProduction: nodeEnv === "production",
    port: serverPort,
  },
  logger: {
    level: "info",
  },
  database: {
    host: dbHost,
    user: dbUser,
    password: dbPassword,
    port: dbPort,
    database: dbName,
    connectionLimit: 10,
    waitForConnections: true,
    queueLimit: 0,
    timezone: "Z",
  },
  rateLimit: {
    windowMs: 60 * 1000,
    max: 100,
    message: "Too Many Requests! :(",
    standardHeaders: true,
    legacyHeaders: false,
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: "1d",
    cookieMaxAgeMs: 24 * 60 * 60 * 1000,
  },
  ninerouter: {
    url: ninerouterUrl,
    apiKey: ninerouterApiKey,
    model: ninerouterModel,
  },
});

export const config = env;
