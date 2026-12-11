import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { logger } from "../utils/index.js";
import { config } from "../config/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load valid intents from the data file at startup
const intentsFilePath = path.join(__dirname, "../database/intents.json");
let validIntents = [];
try {
  validIntents = JSON.parse(fs.readFileSync(intentsFilePath, "utf-8"));
} catch (err) {
  logger.error(`Failed to load intents.json: ${err.message}`);
  validIntents = ["intent_tidak_dikenali"];
}

/**
 * Generate text using the 9router API endpoint.
 * 9router manages model failover and routing automatically.
 *
 * Method: POST
 * URL: http://localhost:20128/v1/chat/completions
 * Headers: Authorization: Bearer <api_key>, Content-Type: application/json
 * Body: { model: "gemini-combo", messages: [{ role: "user", content: prompt }], stream: false }
 *
 * @param {string} prompt
 * @returns {Promise<string|null>} Generated text, or null if generation failed
 */
export const generateText = async (prompt) => {
  let url = config.ninerouter?.url;
  const apiKey = config.ninerouter?.apiKey;
  const model = config.ninerouter?.model;

  const headers = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        stream: false,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      logger.error(`9router API returned HTTP ${res.status}: ${errorText}`);
      return null;
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;

    if (!content) {
      logger.error("9router API response missing choices[0].message.content", data);
      return null;
    }

    logger.info(
      { requestedModel: model, actualModel: data?.model },
      "9router API generation succeeded"
    );
    return content;
  } catch (err) {
    logger.error(`9router API request failed: ${err.message}`);
    return null;
  }
};

/**
 * Analyze the user's message to extract the most relevant intent.
 *
 * @param {string} userMessage
 * @returns {Promise<{ intent: string, confidence: number, reason: string }>}
 */
export const analyzeIntent = async (userMessage) => {
  const prompt = `Analisis intent dari pesan kependudukan berikut.

Daftar Intent valid:
${validIntents.join(", ")}

Aturan:
1. Pilih intent paling relevan dari daftar di atas. Jika tidak ada yang cocok, gunakan "intent_tidak_dikenali".
2. HANYA kembalikan JSON valid sesuai format di bawah tanpa teks tambahan apapun.

Format JSON Output:
{
  "intent": "nama_intent"
}

Pesan: "${userMessage}"`;

  const responseText = await generateText(prompt);

  if (!responseText) {
    return {
      intent: "intent_tidak_dikenali",
      aiFailed: true,
    };
  }

  return parseIntentResponse(responseText);
};

/**
 * Parse and validate the JSON intent response from the AI model.
 *
 * @param {string} responseText
 * @returns {{ intent: string, confidence: number, reason: string }}
 */
const parseIntentResponse = (responseText) => {
  const defaults = {
    intent: "intent_tidak_dikenali",
  };

  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    const raw = jsonMatch ? jsonMatch[0] : responseText;
    const result = JSON.parse(raw);

    return {
      intent: result.intent || defaults.intent,
    };
  } catch (err) {
    logger.error(`Failed to parse intent response: ${err.message}`);
    logger.error(`Raw response: ${responseText}`);
    return defaults;
  }
};

