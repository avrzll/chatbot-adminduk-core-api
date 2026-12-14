import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { logger } from "../utils/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const intentsFilePath = path.join(__dirname, "../database/intents.json");

function loadValidIntents() {
  try {
    return JSON.parse(fs.readFileSync(intentsFilePath, "utf-8"));
  } catch (err) {
    logger.error(`Failed to load intents.json: ${err.message}`);
    return ["intent_tidak_dikenali"];
  }
}

export const VALID_INTENTS = loadValidIntents();

export const DEFAULT_UNRECOGNIZED_REPLY =
  "Maaf, SICAKEP hanya melayani informasi seputar administrasi kependudukan (KK, KTP-el, IKD, KIA, Akta Kelahiran/Kematian, dan Pindah Datang). Silakan sampaikan pertanyaan terkait dokumen kependudukan Anda atau hubungi instansi terkait sesuai keperluan Anda. 🙏🏻";

export const DEFAULT_SERVICE_ERROR_REPLY =
  "Mohon maaf, terjadi kesalahan dalam memproses permintaan anda.";

export const getTimeBasedGreeting = (date = new Date()) => {
  const hour = date.getHours();
  if (hour >= 3 && hour < 11) return "Selamat Pagi";
  if (hour >= 11 && hour < 15) return "Selamat Siang";
  if (hour >= 15 && hour < 19) return "Selamat Sore";
  return "Selamat Malam";
};

function getLocalTimeContext(date = new Date()) {
  return {
    timeGreeting: getTimeBasedGreeting(date),
    timeStr: date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
  };
}

export const buildGreetingFallbackReply = () =>
  `Halo, ${getTimeBasedGreeting()}! Selamat datang di Layanan Kependudukan. Ada yang bisa saya bantu?`;

export const buildIntentAnalysisPrompt = (userMessage) => `Analisis intent dari pesan kependudukan berikut.

Daftar Intent valid:
${VALID_INTENTS.join(", ")}

Aturan:
1. Pilih intent paling relevan dari daftar di atas. Jika tidak ada yang cocok, gunakan "intent_tidak_dikenali".
2. HANYA kembalikan JSON valid sesuai format di bawah tanpa teks tambahan apapun.

Format JSON Output:
{
  "intent": "nama_intent"
}

Pesan: "${userMessage}"`;

export const buildGreetingPrompt = (message) => {
  const { timeGreeting, timeStr } = getLocalTimeContext();

  return `Anda adalah Customer Service SICAKEP (Sistem Chatbot Layanan Administrasi Kependudukan / Dukcapil).
Waktu saat ini: Pukul ${timeStr} WIB (${timeGreeting}).
Pengguna mengirimkan pesan/sapaan berikut: "${message}".

Tugas anda:
1. Wajib menjawab seluruh respon dalam Bahasa Indonesia.
2. Balas sapaan tersebut dengan ramah, sopan, natural, dan tawarkan bantuan mengenai Layanan Kependudukan. Gunakan ucapan sapaan waktu yang tepat ("${timeGreeting}") jika menyapa waktu, atau sesuaikan dengan kondisi jam saat ini.
3. Gunakan Markdown WhatsApp: tebal (*), miring (_), ~coret~, dan daftar (-/•). Jangan gunakan tabel, #heading, atau format tidak didukung WhatsApp.
4. Langsung berikan jawaban balasan sapaan tanpa kalimat pengantar seperti "Berikut balasan sapaan:".`;
};

export const buildUnrecognizedPrompt = (message) => {
  const { timeGreeting, timeStr } = getLocalTimeContext();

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

export const buildServiceInfoPrompt = (message, requirements, procedures) => {
  const sopContent = [requirements, procedures].filter(Boolean).join("\n\n");
  const { timeGreeting, timeStr } = getLocalTimeContext();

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
