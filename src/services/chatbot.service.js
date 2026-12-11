import { logger } from "../utils/index.js";
import { generateText } from "./gemini.service.js";
import database from "../database/connection.js";

// Intent code used for unrecognized messages and greetings
const FALLBACK_INTENT_CODE = "intent_tidak_dikenali";

// Default values for the fallback service record
const FALLBACK_SERVICE_DEFAULTS = {
  service_code: FALLBACK_INTENT_CODE,
  service_name: "Layanan Lainnya / Tidak Dikenali",
  requirements: "-",
  procedures: "-",
  is_active: 1,
  admin_id: 1,
};

/**
 * Retrieve the fallback service record for unrecognized intents.
 * Creates the record if it does not yet exist in the database.
 *
 * @returns {Promise<{ service_id: number, service_name: string, requirements: string, procedures: string }>}
 */
export const getOrCreateFallbackService = async () => {
  const rows = await database.query(
    "SELECT service_id, service_name, requirements, procedures FROM service WHERE service_code = ?",
    [FALLBACK_INTENT_CODE]
  );

  if (rows && rows.length > 0) {
    return rows[0];
  }

  const { service_code, service_name, requirements, procedures, is_active, admin_id } =
    FALLBACK_SERVICE_DEFAULTS;

  const result = await database.query(
    `INSERT INTO service (service_code, service_name, requirements, procedures, is_active, admin_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [service_code, service_name, requirements, procedures, is_active, admin_id]
  );

  return {
    service_id: result.insertId,
    service_name,
    requirements,
    procedures,
  };
};

/**
 * Retrieve a service record by its intent code.
 * Falls back to the unrecognized-intent service if no match is found.
 *
 * @param {string} intentCode
 * @returns {Promise<{ service_id: number, service_name: string, requirements: string, procedures: string }>}
 */
export const getServiceByIntentCode = async (intentCode) => {
  const rows = await database.query(
    "SELECT service_id, service_name, requirements, procedures FROM service WHERE service_code = ?",
    [intentCode]
  );

  if (rows && rows.length > 0) {
    return rows[0];
  }

  return getOrCreateFallbackService();
};

/**
 * Helper to get time-based Indonesian greeting based on current local hour.
 *
 * @param {Date} [date=new Date()]
 * @returns {string} - "Selamat Pagi", "Selamat Siang", "Selamat Sore", or "Selamat Malam"
 */
export const getTimeBasedGreeting = (date = new Date()) => {
  const hour = date.getHours();
  if (hour >= 3 && hour < 11) {
    return "Selamat Pagi";
  } else if (hour >= 11 && hour < 15) {
    return "Selamat Siang";
  } else if (hour >= 15 && hour < 19) {
    return "Selamat Sore";
  } else {
    return "Selamat Malam";
  }
};

/**
 * Build the AI prompt for responding to a greeting message.
 *
 * @param {string} message - The user's greeting message
 * @returns {string}
 */
export const buildGreetingPrompt = (message) => {
  const timeGreeting = getTimeBasedGreeting();
  const timeStr = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  return `Anda adalah Customer Service Layanan Kependudukan (Adminduk).
Waktu saat ini: Pukul ${timeStr} WIB (${timeGreeting}).
Pengguna mengirimkan pesan/sapaan berikut: "${message}".

Tugas anda:
1. Wajib menjawab seluruh respon dalam Bahasa Indonesia.
2. Balas sapaan tersebut dengan ramah, sopan, natural, dan tawarkan bantuan mengenai Layanan Kependudukan. Gunakan ucapan sapaan waktu yang tepat ("${timeGreeting}") jika menyapa waktu, atau sesuaikan dengan kondisi jam saat ini.
3. Gunakan Markdown WhatsApp: tebal (*), miring (_), ~coret~, dan daftar (-/•). Jangan gunakan tabel, #heading, atau format tidak didukung WhatsApp.
4. Langsung berikan jawaban balasan sapaan tanpa kalimat pengantar seperti "Berikut balasan sapaan:".`;
};

export const DEFAULT_UNRECOGNIZED_REPLY =
  "Maaf, SICAKEP hanya melayani informasi seputar administrasi kependudukan (KK, KTP-el, IKD, KIA, Akta Kelahiran/Kematian, dan Pindah Datang). Silakan sampaikan pertanyaan terkait dokumen kependudukan Anda atau hubungi instansi terkait sesuai keperluan Anda. 🙏🏻";

/**
 * Build the AI prompt for politely declining an out-of-scope message
 * while giving helpful redirection/suggestions.
 *
 * @param {string} message - The user's unrecognized / out-of-scope message
 * @returns {string}
 */
export const buildUnrecognizedPrompt = (message) => {
  const timeGreeting = getTimeBasedGreeting();
  const timeStr = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  return `Anda adalah Customer Service SICAKEP (Sistem Chatbot Layanan Administrasi Kependudukan / Dukcapil).
Waktu saat ini: Pukul ${timeStr} WIB (${timeGreeting}).
Pesan pengguna berikut berada di luar layanan administrasi kependudukan yang tersedia di SICAKEP:
"${message}"

Tugas Anda:
1. Wajib menjawab seluruh respon dalam Bahasa Indonesia yang ramah, sopan, dan natural (boleh awali dengan sapaan waktu "${timeGreeting}" bila cocok).
2. Sampaikan penolakan dengan sopan bahwa *SICAKEP hanya melayani informasi seputar administrasi kependudukan* (seperti KK, KTP-el, IKD, KIA, Akta Kelahiran/Kematian, dan Pindah Datang).
3. Berikan saran/arahan yang relevan dengan pertanyaan pengguna:
   - Jika menanyakan layanan instansi lain (misal: SIM/SKCK -> Satpas Polres/Polsek setempat, STNK/pajak kendaraan -> Samsat, BPJS Kesehatan -> layanan BPJS Kesehatan/Mobile JKN, Paspor -> Kantor Imigrasi, NPWP/pajak -> Kantor Pajak/DJP, dll.), arahkan dengan sopan ke layanan atau instansi terkait tersebut.
   - Jika pertanyaan masih terlalu umum atau tidak jelas keperluannya (misal: "mau tanya sesuatu"), silakan ajak pengguna menyebutkan dokumen kependudukan apa yang ingin ditanyakan.
   - Jika topik sama sekali di luar layanan publik (misal: resep masakan, hiburan, soal pelajaran), tolak secara halus tanpa menjawab topik di luar Adminduk dan tawarkan bantuan seputar dokumen kependudukan.
   - Jika topik masih berkaitan dengan kependudukan tetapi belum tersedia datanya, sarankan menghubungi petugas Dinas Dukcapil setempat atau Mal Pelayanan Publik (MPP).
4. JANGAN menjawab isi permintaan di luar administrasi kependudukan dan JANGAN mengarang persyaratan atau prosedur.
5. Buat jawaban ringkas (2–3 kalimat saja). Gunakan format Markdown WhatsApp (*tebal*, _miring_) seperlunya tanpa #heading, tabel, atau kalimat pengantar.`;
};

/**
 * Build the AI prompt for providing service information based on SOP data.
 *
 * @param {string} message - The user's original message
 * @param {string} requirements - Service requirements text
 * @param {string} procedures - Service procedures text
 * @returns {string}
 */
export const buildServiceInfoPrompt = (message, requirements, procedures) => {
  const sopContent = [requirements, procedures].filter(Boolean).join("\n\n");
  const timeGreeting = getTimeBasedGreeting();
  const timeStr = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  return `Anda adalah Customer Service Layanan Kependudukan (Adminduk).
Waktu saat ini: Pukul ${timeStr} WIB (${timeGreeting}).
Pesan Pengguna: "${message}"

Berdasarkan SOP berikut:
${sopContent}

Ubah SOP berikut menjadi jawaban customer service yang ramah, natural, sopan, jelas, dan mudah dipahami.
Wajib memberikan seluruh jawaban dalam Bahasa Indonesia.
Jika pengguna menyapa dalam pesannya atau jika anda memberikan sapaan awal, gunakan ucapan sapaan waktu yang sesuai dengan kondisi jam saat ini ("${timeGreeting}") secara natural.
Pertahankan seluruh informasi, persyaratan, urutan, dan ketentuan. Jangan menambah, mengurangi, atau mengarang. Gunakan bahasa sehari-hari yang ringkas dan tetap pertahankan istilah resmi yang diperlukan. Langsung jawab.
Gunakan Markdown WhatsApp: tebal (*), miring (_), ~coret~, dan daftar (-/•). Jangan gunakan tabel, #heading, (\\n), atau format lain yang tidak didukung WhatsApp.`;
};

/**
 * Generate a chatbot reply for a greeting message using the AI.
 * Returns a hardcoded fallback if the AI call fails.
 *
 * @param {string} message
 * @returns {Promise<string>}
 */
export const generateGreetingReply = async (message) => {
  const prompt = buildGreetingPrompt(message);
  const reply = await generateText(prompt);
  const timeGreeting = getTimeBasedGreeting();
  return reply || `Halo, ${timeGreeting}! Selamat datang di Layanan Kependudukan. Ada yang bisa saya bantu?`;
};

/**
 * Generate a polite refusal and redirection reply for unrecognized / out-of-scope intents.
 * Returns a polite default message if the AI call fails.
 *
 * @param {string} message
 * @returns {Promise<string>}
 */
export const generateUnrecognizedReply = async (message) => {
  const prompt = buildUnrecognizedPrompt(message);
  const reply = await generateText(prompt);
  return reply || DEFAULT_UNRECOGNIZED_REPLY;
};

/**
 * Generate a chatbot reply for a recognized service intent using the AI.
 * Returns a hardcoded fallback if the AI call fails.
 *
 * @param {string} message
 * @param {string} requirements
 * @param {string} procedures
 * @returns {Promise<string>}
 */
export const generateServiceReply = async (message, requirements, procedures) => {
  const prompt = buildServiceInfoPrompt(message, requirements, procedures);
  const reply = await generateText(prompt);
  return reply || "Mohon maaf, terjadi kesalahan dalam memproses permintaan anda.";
};

/**
 * Create a pending chat entry when a user message first arrives.
 *
 * @param {string} whatsappId - Masked WhatsApp ID
 * @param {string} userMessage - User message content
 * @returns {Promise<number|null>} - Returns the inserted history_id, or null on error
 */
export const createPendingChat = async (whatsappId, userMessage) => {
  try {
    const result = await database.query(
      `INSERT INTO chat_history (whatsapp_id, user_msg, system_msg, timestamp, service_id, status)
       VALUES (?, ?, NULL, NOW(), NULL, 'pending')`,
      [whatsappId, userMessage]
    );
    logger.info({ whatsappId, historyId: result.insertId }, "Pending chat recorded");
    return result.insertId;
  } catch (err) {
    logger.error(`Failed to record pending chat: ${err.message}`);
    return null;
  }
};

/**
 * Update a chat record as successfully replied.
 *
 * @param {number} historyId
 * @param {string} botReply
 * @param {number} serviceId
 */
export const markChatAsReplied = async (historyId, botReply, serviceId) => {
  if (!historyId) return;
  try {
    await database.query(
      `UPDATE chat_history
       SET system_msg = ?, service_id = ?, status = 'replied', error_msg = NULL
       WHERE history_id = ?`,
      [botReply, serviceId, historyId]
    );
    logger.info({ historyId, serviceId }, "Chat marked as replied successfully");
  } catch (err) {
    logger.error(`Failed to update chat as replied: ${err.message}`);
  }
};

/**
 * Update a chat record as failed when an error occurs during bot processing.
 *
 * @param {number} historyId
 * @param {string} errorMessage
 */
export const markChatAsFailed = async (historyId, errorMessage) => {
  if (!historyId) return;
  try {
    await database.query(
      `UPDATE chat_history
       SET status = 'failed', error_msg = ?
       WHERE history_id = ?`,
      [errorMessage, historyId]
    );
    logger.info({ historyId, errorMessage }, "Chat marked as failed");
  } catch (err) {
    logger.error(`Failed to update chat as failed: ${err.message}`);
  }
};

/**
 * Persist a chat exchange to the history table directly.
 * Errors are caught and logged without re-throwing so they don't interrupt
 * the main response flow.
 *
 * @param {string} whatsappId - Masked WhatsApp ID
 * @param {string} userMessage
 * @param {string} botReply
 * @param {number} serviceId
 * @param {string} [status='replied']
 */
export const saveChatHistory = async (whatsappId, userMessage, botReply, serviceId, status = 'replied') => {
  try {
    await database.query(
      `INSERT INTO chat_history (whatsapp_id, user_msg, system_msg, timestamp, service_id, status)
       VALUES (?, ?, ?, NOW(), ?, ?)`,
      [whatsappId, userMessage, botReply, serviceId, status]
    );
    logger.info({ whatsappId, serviceId, status }, "Chat history saved successfully");
  } catch (err) {
    logger.error(`Failed to save chat history: ${err.message}`);
  }
};
