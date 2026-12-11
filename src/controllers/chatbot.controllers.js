import { logger, response, maskWhatsAppId, isGreetingMessage } from "../utils/index.js";
import { analyzeIntent } from "../services/gemini.service.js";
import {
  DEFAULT_UNRECOGNIZED_REPLY,
  getOrCreateFallbackService,
  getServiceByIntentCode,
  generateGreetingReply,
  generateUnrecognizedReply,
  generateServiceReply,
  createPendingChat,
  markChatAsReplied,
  markChatAsFailed,
  saveChatHistory,
} from "../services/chatbot.service.js";

const INTENT_GREETING = "SAPAAN";
const INTENT_UNRECOGNIZED = "intent_tidak_dikenali";

/**
 * Handle an incoming chatbot message:
 * 1. Record pending chat in database immediately
 * 2. Analyze intent via AI
 * 3. Generate an appropriate reply based on the intent
 * 4. Update the chat record with the reply and status 'replied'
 * 5. Return the reply to the caller
 */
export const receiveChatMessage = async (req, res) => {
  if (!req.body) {
    return response(res, 400, false, "Body cannot be empty!");
  }

  const { message, metadata } = req.body;

  if (!message) {
    return response(res, 400, false, "message field is required!");
  }

  let historyId = null;
  let whatsappId = null;

  try {
    logger.info({ message, metadata: metadata ?? null }, "Incoming chatbot message");

    const rawWhatsappId = metadata?.whatsappId;
    whatsappId = maskWhatsAppId(rawWhatsappId);

    // 1. Immediately create a pending chat record
    historyId = await createPendingChat(whatsappId, message);

    const intentAnalysis = isGreetingMessage(message)
      ? { intent: INTENT_GREETING }
      : await analyzeIntent(message);

    const { intent: intentName, aiFailed = false } = intentAnalysis;

    const isGreeting = intentName === INTENT_GREETING;
    const isUnrecognized = !intentName || intentName === INTENT_UNRECOGNIZED;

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

    // 2. Mark chat as replied
    if (historyId) {
      await markChatAsReplied(historyId, replyMessage, serviceId);
    } else {
      await saveChatHistory(whatsappId, message, replyMessage, serviceId);
    }

    return response(res, 200, true, "Message analyzed successfully!", {
      message,
      metadata: metadata ?? null,
      intent_analysis: { intent: intentName || INTENT_UNRECOGNIZED },
      reply: replyMessage,
    });
  } catch (error) {
    logger.error(`Failed to handle chatbot message: ${error.message}`);
    logger.error(error.stack);

    // Mark chat as failed so it appears in unreplied/failed chats
    if (historyId) {
      await markChatAsFailed(historyId, error.message);
    }

    return response(res, 500, false, "Internal Server Error");
  }
};
