export const stringify = (obj) => JSON.stringify(obj, null, 4);

/**
 * Mask middle digits of a phone number while keeping country code and trailing digits.
 * Example: '6281234567890' => '62*******7890'
 */
export const maskWhatsAppId = (rawPhone) => {
  if (!rawPhone) return "62*****9999";

  const str = String(rawPhone).trim();
  if (str.includes("*")) return str;

  let clean = str.replace(/\D/g, "");
  if (clean.startsWith("0")) {
    clean = "62" + clean.slice(1);
  }

  if (!clean) return "62*****9999";

  const countryCodeLength = clean.startsWith("62")
    ? 2
    : Math.min(3, Math.floor(clean.length / 2));
  const countryCode = clean.slice(0, countryCodeLength);

  if (clean.length <= 6) {
    const lastDigits = clean.slice(-2);
    const maskedLength = Math.max(1, clean.length - countryCodeLength - 2);
    return `${countryCode}${"*".repeat(maskedLength)}${lastDigits}`;
  }

  const last4 = clean.slice(-4);
  const middleLength = clean.length - countryCodeLength - 4;
  return `${countryCode}${"*".repeat(Math.max(1, middleLength))}${last4}`;
};

const GREETING_WORDS = new Set([
  "halo", "hello", "hi", "hai", "helo",
  "pagi", "siang", "sore", "malam", "selamat",
  "assalamualaikum", "assalaamualaikum", "assalamu", "alaikum",
  "warahmatullahi", "wabarakatuh", "wr", "wb", "askum", "mikum",
  "permisi", "sampurasun", "kulonuwun", "kula", "nuwun",
  "ping", "p", "min", "admin", "bot", "kak", "gan", "sis",
  "pak", "bu", "bro", "mas", "mbak",
]);

export const isGreetingMessage = (message) => {
  if (!message || typeof message !== "string") return false;

  const normalized = message
    .toLowerCase()
    .replace(/[^\w\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return false;

  return normalized.split(" ").every((word) => GREETING_WORDS.has(word));
};
