import { logger, maskWhatsAppId, isGreetingMessage } from "../utils/index.js";
import { analyzeIntent, generateText } from "./gemini.service.js";
import {
  DEFAULT_UNRECOGNIZED_REPLY,
  DEFAULT_SERVICE_ERROR_REPLY,
  buildGreetingFallbackReply,
  buildGreetingPrompt,
  buildUnrecognizedPrompt,
  buildServiceInfoPrompt,
} from "../prompts/index.js";
import {
  FALLBACK_INTENT_CODE,
  findServiceByCode,
  insertService,
  insertPendingChat,
  updateChatAsReplied,
  updateChatAsFailed,
  insertChatHistory,
} from "../repositories/index.js";

export { DEFAULT_UNRECOGNIZED_REPLY };

const INTENT_GREETING = "SAPAAN";

const FALLBACK_SERVICE_DEFAULTS = {
  service_code: FALLBACK_INTENT_CODE,
  service_name: "Layanan Lainnya / Tidak Dikenali",
  requirements: "-",
  procedures: "-",
  is_active: 1,
  admin_id: 1,
};

export const getOrCreateFallbackService = async () => {
  const existing = await findServiceByCode(FALLBACK_INTENT_CODE);
  if (existing) return existing;

  const serviceId = await insertService(FALLBACK_SERVICE_DEFAULTS);
  return {
    service_id: serviceId,
    service_name: FALLBACK_SERVICE_DEFAULTS.service_name,
    requirements: FALLBACK_SERVICE_DEFAULTS.requirements,
    procedures: FALLBACK_SERVICE_DEFAULTS.procedures,
  };
};

export const getServiceByIntentCode = async (intentCode) => {
  const existing = await findServiceByCode(intentCode);
  if (existing) return existing;

  return getOrCreateFallbackService();
};

export const generateGreetingReply = async (message) => {
  const reply = await generateText(buildGreetingPrompt(message));
  return reply || buildGreetingFallbackReply();
};

export const generateUnrecognizedReply = async (message) => {
  const reply = await generateText(buildUnrecognizedPrompt(message));
  return reply || DEFAULT_UNRECOGNIZED_REPLY;
};

export const generateServiceReply = async (message, requirements, procedures) => {
  const reply = await generateText(buildServiceInfoPrompt(message, requirements, procedures));
  return reply || DEFAULT_SERVICE_ERROR_REPLY;
};

async function tryCreatePendingChat(whatsappId, userMessage) {
  try {
    const historyId = await insertPendingChat(whatsappId, userMessage);
    logger.info({ whatsappId, historyId }, "Pending chat recorded");
    return historyId;
  } catch (err) {
    logger.error(`Failed to record pending chat: ${err.message}`);
    return null;
  }
}

async function tryMarkChatAsReplied(historyId, botReply, serviceId) {
  if (!historyId) return;
  try {
    await updateChatAsReplied(historyId, botReply, serviceId);
    logger.info({ historyId, serviceId }, "Chat marked as replied successfully");
  } catch (err) {
    logger.error(`Failed to update chat as replied: ${err.message}`);
  }
}

async function tryMarkChatAsFailed(historyId, errorMessage) {
  if (!historyId) return;
  try {
    await updateChatAsFailed(historyId, errorMessage);
    logger.info({ historyId, errorMessage }, "Chat marked as failed");
  } catch (err) {
    logger.error(`Failed to update chat as failed: ${err.message}`);
  }
}

async function trySaveChatHistory(whatsappId, userMessage, botReply, serviceId) {
  try {
    await insertChatHistory(whatsappId, userMessage, botReply, serviceId, "replied");
    logger.info({ whatsappId, serviceId, status: "replied" }, "Chat history saved successfully");
  } catch (err) {
    logger.error(`Failed to save chat history: ${err.message}`);
  }
}

export const processIncomingMessage = async ({ message, metadata }) => {
  logger.info({ message, metadata: metadata ?? null }, "Incoming chatbot message");

  const whatsappId = maskWhatsAppId(metadata?.whatsappId);
  const historyId = await tryCreatePendingChat(whatsappId, message);

  try {
    const intentAnalysis = isGreetingMessage(message)
      ? { intent: INTENT_GREETING }
      : await analyzeIntent(message);

    const { intent: intentName, aiFailed = false } = intentAnalysis;
    const isGreeting = intentName === INTENT_GREETING;
    const isUnrecognized = !intentName || intentName === FALLBACK_INTENT_CODE;

    let replyMessage;
    let serviceId;

    if (isGreeting) {
      replyMessage = await generateGreetingReply(message);
      const fallbackService = await getOrCreateFallbackService();
      serviceId = fallbackService.service_id;
    } else if (isUnrecognized) {
      replyMessage = aiFailed
        ? DEFAULT_UNRECOGNIZED_REPLY
        : await generateUnrecognizedReply(message);
      const fallbackService = await getOrCreateFallbackService();
      serviceId = fallbackService.service_id;
    } else {
      const serviceDetails = await getServiceByIntentCode(intentName);
      serviceId = serviceDetails.service_id;
      replyMessage = await generateServiceReply(
        message,
        serviceDetails.requirements,
        serviceDetails.procedures
      );
    }

    if (historyId) {
      await tryMarkChatAsReplied(historyId, replyMessage, serviceId);
    } else {
      await trySaveChatHistory(whatsappId, message, replyMessage, serviceId);
    }

    return {
      message,
      metadata: metadata ?? null,
      intent_analysis: { intent: intentName || FALLBACK_INTENT_CODE },
      reply: replyMessage,
    };
  } catch (error) {
    await tryMarkChatAsFailed(historyId, error.message);
    throw error;
  }
};
