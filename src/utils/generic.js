/**
 * Serialize an object or value to a JSON string (pretty-printed, 4 spaces).
 * Used for logging structured objects in a readable format.
 *
 * @param {*} obj
 * @returns {string}
 */
export const stringify = (obj) => {
  return JSON.stringify(obj, null, 4);
};

/**
 * Mask a WhatsApp phone number for privacy preservation.
 * Keeps the country code (e.g., '62') and the last 4 digits,
 * replacing middle digits with '*'.
 *
 * Example: '6281234567890' => '62*******7890'
 *
 * @param {string} rawPhone
 * @returns {string} Masked phone number
 */
export const maskWhatsAppId = (rawPhone) => {
  if (!rawPhone) return "62*****9999";

  let str = String(rawPhone).trim();

  // If already masked, return as-is
  if (str.includes("*")) return str;

  // Remove non-digit characters
  let clean = str.replace(/\D/g, "");

  // Convert leading 0 to country code 62 (Indonesian format: 0812... -> 62812...)
  if (clean.startsWith("0")) {
    clean = "62" + clean.slice(1);
  }

  if (!clean) return "62*****9999";

  const countryCodeLength = clean.startsWith("62")
    ? 2
    : Math.min(3, Math.floor(clean.length / 2));
  const countryCode = clean.slice(0, countryCodeLength);

  // Short numbers: mask middle section simply
  if (clean.length <= 6) {
    const lastDigits = clean.slice(-2);
    const maskedLength = Math.max(1, clean.length - countryCodeLength - 2);
    return `${countryCode}${"*".repeat(maskedLength)}${lastDigits}`;
  }

  // Standard: keep country code + last 4 digits, mask middle
  const last4 = clean.slice(-4);
  const middleLength = clean.length - countryCodeLength - 4;
  const maskedMiddle = "*".repeat(Math.max(1, middleLength));

  return `${countryCode}${maskedMiddle}${last4}`;
};

/**
 * Detect whether a message consists entirely of greeting words.
 * Used as a fallback alongside intent analysis to recognize pure greetings.
 *
 * @param {string} message
 * @returns {boolean}
 */
export const isGreetingMessage = (message) => {
  if (!message || typeof message !== "string") return false;

  const normalized = message
    .toLowerCase()
    .replace(/[^\w\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return false;

  const GREETING_WORDS = new Set([
    "halo", "hello", "hi", "hai", "helo",
    "pagi", "siang", "sore", "malam", "selamat",
    "assalamualaikum", "assalaamualaikum", "assalamu", "alaikum",
    "warahmatullahi", "wabarakatuh", "wr", "wb", "askum", "mikum",
    "permisi", "sampurasun", "kulonuwun", "kula", "nuwun",
    "ping", "p", "min", "admin", "bot", "kak", "gan", "sis",
    "pak", "bu", "bro", "mas", "mbak",
  ]);

  return normalized.split(" ").every((word) => GREETING_WORDS.has(word));
};
