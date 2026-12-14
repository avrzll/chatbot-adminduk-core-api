import { env } from "../config/index.js";
import { buildIntentAnalysisPrompt } from "../prompts/index.js";
import { logger } from "../utils/index.js";

const DEFAULT_INTENT = "intent_tidak_dikenali";

export const generateText = async (prompt) => {
  const { url, apiKey, model } = env.ninerouter;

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
        messages: [{ role: "user", content: prompt }],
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

export const analyzeIntent = async (userMessage) => {
  const prompt = buildIntentAnalysisPrompt(userMessage);
  const responseText = await generateText(prompt);

  if (!responseText) {
    return {
      intent: DEFAULT_INTENT,
      aiFailed: true,
    };
  }

  return parseIntentResponse(responseText);
};

function parseIntentResponse(responseText) {
  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    const raw = jsonMatch ? jsonMatch[0] : responseText;
    const result = JSON.parse(raw);

    return {
      intent: result.intent || DEFAULT_INTENT,
    };
  } catch (err) {
    logger.error(`Failed to parse intent response: ${err.message}`);
    logger.error(`Raw response: ${responseText}`);
    return { intent: DEFAULT_INTENT };
  }
}
