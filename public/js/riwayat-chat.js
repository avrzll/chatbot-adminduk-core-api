const API_CHATS = "/api/dashboard/chats";
const API_STATS = "/api/dashboard/stats";
const API_SERVICES = "/api/dashboard/services";
const API_EXPORT_CHATS = "/api/dashboard/export/chats";

let currentPage = 1;
const LIMIT = 10;
let activeSessionId = null;
let searchTimeout = null;
let currentStatusFilter = "";
let currentStartDate = "";
let currentEndDate = "";
let currentServiceId = "";
let viewingFullHistory = false;
let activeSessionMessages = [];
let modalTargetHistoryId = null;
let modalTargetWhatsappId = null;

const els = {
  statTotalUsers: document.getElementById("statTotalUsers"),
  statChatsToday: document.getElementById("statChatsToday"),
  sessionSearch: document.getElementById("sessionSearch"),
  filterStatusAll: document.getElementById("filterStatusAll"),
  filterStatusUnreplied: document.getElementById("filterStatusUnreplied"),
  filterDatePreset: document.getElementById("filterDatePreset"),
  filterStartDate: document.getElementById("filterStartDate"),
  filterEndDate: document.getElementById("filterEndDate"),
  filterService: document.getElementById("filterService"),
  activeFilterCountBadge: document.getElementById("activeFilterCountBadge"),
  btnResetFilters: document.getElementById("btnResetFilters"),
  btnExportChats: document.getElementById("btnExportChats"),
  chatFilterInfoBar: document.getElementById("chatFilterInfoBar"),
  chatFilterInfoText: document.getElementById("chatFilterInfoText"),
  btnToggleFullHistory: document.getElementById("btnToggleFullHistory"),
  unrepliedBadge: document.getElementById("unrepliedBadge"),
  unrepliedCountText: document.getElementById("unrepliedCountText"),
  sessionList: document.getElementById("sessionList"),
  sessionCountBadge: document.getElementById("sessionCountBadge"),
  sessionPageInfo: document.getElementById("sessionPageInfo"),
  btnPrevSession: document.getElementById("btnPrevSession"),
  btnNextSession: document.getElementById("btnNextSession"),
  chatEmptyState: document.getElementById("chatEmptyState"),
  chatActiveContainer: document.getElementById("chatActiveContainer"),
  chatHeaderAvatar: document.getElementById("chatHeaderAvatar"),
  activePhone: document.getElementById("activePhone"),
  activeIntentBadge: document.getElementById("activeIntentBadge"),
  btnRefreshChat: document.getElementById("btnRefreshChat"),
  unrepliedBanner: document.getElementById("unrepliedBanner"),
  btnBannerMarkReplied: document.getElementById("btnBannerMarkReplied"),
  chatMessagesArea: document.getElementById("chatMessagesArea"),
  modalManualReply: document.getElementById("modalManualReply"),
  btnCloseReplyModal: document.getElementById("btnCloseReplyModal"),
  btnCancelReplyModal: document.getElementById("btnCancelReplyModal"),
  btnSubmitReplyModal: document.getElementById("btnSubmitReplyModal"),
  modalTargetPhone: document.getElementById("modalTargetPhone"),
  modalUserMsgPreview: document.getElementById("modalUserMsgPreview"),
  manualReplyText: document.getElementById("manualReplyText"),
  replyValidationMsg: document.getElementById("replyValidationMsg"),
  replyCharCount: document.getElementById("replyCharCount"),
  toastAlert: document.getElementById("toastAlert"),
  toastMsg: document.getElementById("toastMsg"),
  toastIcon: document.getElementById("toastIcon"),
};

/**
 * Update the unreplied badge count and blinking red dot in the status filter tab
 * and synchronize with the sidebar navigation badge.
 */
function updateUnrepliedBadge(count) {
  const total = Number(count) || 0;
  if (els.unrepliedBadge && els.unrepliedCountText) {
    if (total > 0) {
      els.unrepliedCountText.textContent = total;
      els.unrepliedBadge.classList.remove("hidden");
      els.unrepliedBadge.classList.add("inline-flex");
    } else {
      els.unrepliedBadge.classList.add("hidden");
      els.unrepliedBadge.classList.remove("inline-flex");
    }
  }

  // Synchronize immediately to the sidebar badge
  if (typeof window.updateSidebarUnrepliedCount === "function") {
    window.updateSidebarUnrepliedCount(total);
  }
}

/**
 * Fetch top summary stats for chat dashboard
 */
async function fetchStats() {
  try {
    const res = await fetch(API_STATS);
    const json = await res.json();
    if (json.status && json.data) {
      if (els.statTotalUsers) els.statTotalUsers.textContent = json.data.totalUsers.toLocaleString("id-ID");
      if (els.statChatsToday) els.statChatsToday.textContent = json.data.chatsToday.toLocaleString("id-ID");
      if (json.data.unrepliedContacts !== undefined) {
        updateUnrepliedBadge(json.data.unrepliedContacts);
      }
    }
  } catch (err) {
    console.error("Gagal memuat statistik chat:", err);
  }
}

/**
 * Format a Date object as local YYYY-MM-DD for date input values.
 */
function toLocalYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Format YYYY-MM-DD as DD/MM/YYYY for UI display.
 */
function formatDisplayDate(ymd) {
  if (!ymd || !ymd.includes("-")) return ymd;
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Build URLSearchParams for active search/status/date/service filters.
 */
function buildFilterQueryParams({ includePagination = false } = {}) {
  const params = new URLSearchParams();
  if (includePagination) {
    params.set("page", currentPage);
    params.set("limit", LIMIT);
  }
  const search = els.sessionSearch ? els.sessionSearch.value.trim() : "";
  if (search) params.set("search", search);
  if (currentStatusFilter) params.set("status", currentStatusFilter);
  if (currentStartDate) params.set("startDate", currentStartDate);
  if (currentEndDate) params.set("endDate", currentEndDate);
  if (currentServiceId) params.set("serviceId", currentServiceId);
  return params;
}

/**
 * Synchronize filter badge, reset button visibility, and CSV export link.
 */
function updateFilterUiState() {
  const search = els.sessionSearch ? els.sessionSearch.value.trim() : "";
  let activeCount = 0;
  if (search) activeCount++;
  if (currentStatusFilter) activeCount++;
  if (currentStartDate || currentEndDate) activeCount++;
  if (currentServiceId) activeCount++;

  if (els.activeFilterCountBadge) {
    if (activeCount > 0) {
      els.activeFilterCountBadge.textContent = `${activeCount} Filter Aktif`;
      els.activeFilterCountBadge.classList.remove("hidden");
    } else {
      els.activeFilterCountBadge.classList.add("hidden");
    }
  }

  if (els.btnResetFilters) {
    els.btnResetFilters.style.display = activeCount > 0 ? "inline-flex" : "none";
  }

  if (els.btnExportChats) {
    const exportParams = buildFilterQueryParams();
    const qs = exportParams.toString();
    els.btnExportChats.href = qs ? `${API_EXPORT_CHATS}?${qs}` : API_EXPORT_CHATS;
    els.btnExportChats.title = qs
      ? "Unduh riwayat chat sesuai filter aktif dalam format CSV"
      : "Unduh seluruh riwayat chat dalam format CSV";
  }
}

/**
 * Fetch available services to populate the service filter dropdown.
 */
async function fetchFilterServices() {
  if (!els.filterService) return;
  try {
    const res = await fetch(API_SERVICES);
    const json = await res.json();
    if (!json.status || !Array.isArray(json.data)) return;

    const optionsHtml = [
      '<option value="">Semua Layanan</option>',
      ...json.data.map((s) => {
        const suffix = s.is_active === 0 ? " (Nonaktif)" : "";
        return `<option value="${escapeHtml(String(s.service_id))}">${escapeHtml(s.service_name)}${suffix}</option>`;
      }),
      '<option value="unclassified">Belum Terklasifikasi (Pending / Gagal)</option>',
    ];
    els.filterService.innerHTML = optionsHtml.join("");
  } catch (err) {
    console.error("Gagal memuat daftar layanan untuk filter:", err);
  }
}

/**
 * Fetch list of chat sessions (grouped by WhatsApp ID)
 * @param {boolean} [preserveActive=false] If true, keep current active session without auto-switching
 */
async function fetchSessions(preserveActive = false) {
  const params = buildFilterQueryParams({ includePagination: true });

  els.sessionList.innerHTML = `
    <div class="flex flex-col items-center justify-center py-12 text-gray-400 gap-3">
      <div class="spinner"></div>
      <span class="text-sm">Memuat obrolan...</span>
    </div>`;

  try {
    const res = await fetch(`${API_CHATS}?${params}`);
    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    const { sessions, pagination, unrepliedContacts } = json.data;
    if (els.sessionCountBadge) {
      els.sessionCountBadge.textContent = `${pagination.total} Sesi`;
    }
    const unrepliedTotal = unrepliedContacts !== undefined ? unrepliedContacts : pagination?.unrepliedContacts;
    if (unrepliedTotal !== undefined) {
      updateUnrepliedBadge(unrepliedTotal);
    }

    renderSessions(sessions);
    renderPagination(pagination);

    // If preserveActive is true and we already have an active conversation open, keep it!
    if (preserveActive && activeSessionId) {
      return;
    }

    // Auto-select first session if none is selected or previous active is not in the list
    if (sessions.length > 0) {
      const isCurrentActiveVisible = sessions.some((s) => s.whatsapp_id === activeSessionId);
      if (!activeSessionId || !isCurrentActiveVisible) {
        selectSession(sessions[0].whatsapp_id);
      }
    } else {
      activeSessionId = null;
      if (els.chatActiveContainer) els.chatActiveContainer.style.display = "none";
      if (els.chatEmptyState) els.chatEmptyState.style.display = "flex";
      if (els.unrepliedBanner) els.unrepliedBanner.style.display = "none";
      if (els.chatFilterInfoBar) els.chatFilterInfoBar.style.display = "none";
    }
  } catch (err) {
    els.sessionList.innerHTML = `<div class="text-center py-10 text-red-400 text-sm px-4">Gagal memuat: ${escapeHtml(err.message)}</div>`;
  }
}

/**
 * Render the session list cards in the left pane
 */
function renderSessions(sessions) {
  if (!sessions.length) {
    els.sessionList.innerHTML = '<div class="text-center py-10 text-slate-400 text-xs font-medium">Tidak ada obrolan ditemukan</div>';
    return;
  }

  els.sessionList.innerHTML = sessions
    .map((s) => {
      const isSelected = activeSessionId === s.whatsapp_id;
      const intentClass = getIntentBadgeClass(s.last_intent);
      const avatarLetters = getAvatarLetters(s.whatsapp_id);
      const isUnreplied = s.last_status === "failed" || s.last_status === "pending";

      const statusBadge = isUnreplied
        ? `<span class="inline-flex items-center text-[0.65rem] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 ml-1.5">
             <span class="w-1.5 h-1.5 rounded-full bg-red-600 mr-1 animate-pulse"></span> Belum Dibalas
           </span>`
        : "";

      return `
      <div class="session-card rounded-2xl border cursor-pointer transition-all duration-200 p-3.5 ${isSelected ? 'border-[#227D53] bg-emerald-50/80 shadow-xs' : 'border-slate-200/80 bg-white hover:border-emerald-300 hover:-translate-y-px hover:shadow-xs'}" data-id="${escapeHtml(s.whatsapp_id)}">
        <div class="flex gap-3 items-start mb-2">
          <div class="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-white text-xs shrink-0 shadow-xs" style="background:${isUnreplied ? 'linear-gradient(135deg,#991b1b,#dc2626)' : 'linear-gradient(135deg,#13452D,#227D53)'};">${avatarLetters}</div>
          <div class="flex-1 min-w-0">
            <div class="flex justify-between items-center mb-0.5">
              <span class="font-bold text-xs sm:text-sm text-slate-800 truncate">${escapeHtml(s.whatsapp_id)}</span>
              <span class="text-[0.7rem] text-slate-400 ml-2 shrink-0 font-medium">${formatTime(s.last_message_at)}</span>
            </div>
            <div class="text-xs text-slate-500 truncate font-normal">${escapeHtml(s.last_message || '—')}</div>
          </div>
        </div>
        <div class="flex items-center flex-wrap gap-1">
          <span class="inline-flex items-center text-[0.68rem] font-bold px-2 py-0.5 rounded-md ${intentClass}">${escapeHtml(s.last_intent)}</span>
          ${statusBadge}
        </div>
      </div>`;
    })
    .join("");
}

/**
 * Render pagination controls for session list
 */
function renderPagination({ page, totalPages }) {
  els.sessionPageInfo.textContent = `Halaman ${page} dari ${totalPages || 1}`;
  els.btnPrevSession.disabled = page <= 1;
  els.btnNextSession.disabled = page >= totalPages || totalPages === 0;
}

/**
 * Select and load message history for a specific WhatsApp ID.
 * When date/service filters are active, only matching messages are shown unless ignoreFilters=true.
 */
async function selectSession(whatsappId, ignoreFilters = false) {
  activeSessionId = whatsappId;
  viewingFullHistory = ignoreFilters;

  // Highlight active session card in the left list
  document.querySelectorAll(".session-card").forEach((card) => {
    if (card.dataset.id === whatsappId) {
      card.classList.add("border-[#227D53]", "bg-emerald-50/80", "shadow-xs");
      card.classList.remove("border-slate-200/80", "bg-white");
    } else {
      card.classList.remove("border-[#227D53]", "bg-emerald-50/80", "shadow-xs");
      card.classList.add("border-slate-200/80", "bg-white");
    }
  });

  els.chatEmptyState.style.display = "none";
  els.chatActiveContainer.style.display = "flex";
  els.activePhone.textContent = whatsappId;
  els.chatHeaderAvatar.textContent = getAvatarLetters(whatsappId);
  els.chatMessagesArea.innerHTML = `
    <div class="flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
      <div class="spinner"></div>
      <span class="text-xs font-medium text-slate-500">Memuat riwayat percakapan...</span>
    </div>`;

  const hasDetailFilter = Boolean(currentStartDate || currentEndDate || currentServiceId);
  const msgParams = new URLSearchParams();
  if (hasDetailFilter && !ignoreFilters) {
    if (currentStartDate) msgParams.set("startDate", currentStartDate);
    if (currentEndDate) msgParams.set("endDate", currentEndDate);
    if (currentServiceId) msgParams.set("serviceId", currentServiceId);
  }
  const msgQuery = msgParams.toString();
  const msgUrl = msgQuery
    ? `${API_CHATS}/${encodeURIComponent(whatsappId)}?${msgQuery}`
    : `${API_CHATS}/${encodeURIComponent(whatsappId)}`;

  // Update the filter info banner above messages
  if (els.chatFilterInfoBar) {
    if (hasDetailFilter) {
      els.chatFilterInfoBar.style.display = "flex";
      if (!ignoreFilters) {
        const parts = [];
        if (currentStartDate && currentEndDate) {
          parts.push(
            currentStartDate === currentEndDate
              ? `Tanggal ${formatDisplayDate(currentStartDate)}`
              : `${formatDisplayDate(currentStartDate)} – ${formatDisplayDate(currentEndDate)}`
          );
        } else if (currentStartDate) {
          parts.push(`Mulai ${formatDisplayDate(currentStartDate)}`);
        } else if (currentEndDate) {
          parts.push(`Sampai ${formatDisplayDate(currentEndDate)}`);
        }
        if (currentServiceId && els.filterService) {
          const selectedOpt = els.filterService.options[els.filterService.selectedIndex];
          if (selectedOpt) parts.push(`Layanan: ${selectedOpt.textContent}`);
        }
        if (els.chatFilterInfoText) {
          els.chatFilterInfoText.textContent = `Menampilkan pesan sesuai filter (${parts.join(" • ")})`;
        }
        if (els.btnToggleFullHistory) {
          els.btnToggleFullHistory.textContent = "Tampilkan semua riwayat";
        }
      } else {
        if (els.chatFilterInfoText) {
          els.chatFilterInfoText.textContent = "Menampilkan seluruh riwayat percakapan kontak ini";
        }
        if (els.btnToggleFullHistory) {
          els.btnToggleFullHistory.textContent = "Kembali ke pesan terfilter";
        }
      }
    } else {
      els.chatFilterInfoBar.style.display = "none";
    }
  }

  try {
    const res = await fetch(msgUrl);
    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    const messages = json.data || [];
    activeSessionMessages = messages;

    // Check if conversation has any unreplied messages
    const unrepliedList = activeSessionMessages.filter(
      (m) => m.status === "failed" || m.status === "pending" || !m.system_msg || String(m.system_msg).trim() === ""
    );
    const hasUnreplied = unrepliedList.length > 0;

    // Toggle the single warning banner at the bottom
    if (hasUnreplied) {
      if (els.unrepliedBanner) els.unrepliedBanner.style.display = "flex";
    } else {
      if (els.unrepliedBanner) els.unrepliedBanner.style.display = "none";
    }

    // Set last active intent info in header
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      const intentName = lastMsg.service_name || lastMsg.service_code || "Tidak Dikenali";
      els.activeIntentBadge.innerHTML = `Layanan Terakhir: <strong class="font-semibold" style="color:#227D53;">${escapeHtml(intentName)}</strong> &bull; Total ${messages.length} Pesan`;
    } else {
      els.activeIntentBadge.textContent = "Belum ada riwayat pesan";
    }

    renderMessages(messages);
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    els.chatMessagesArea.innerHTML = `<div class="flex flex-col items-center justify-center py-16 text-red-400 text-sm gap-2"><span>Gagal memuat riwayat chat: ${escapeHtml(err.message)}</span></div>`;
  }
}

/**
 * Render stream of user & bot message bubbles with date dividers
 */
function renderMessages(messages) {
  if (!messages || !messages.length) {
    els.chatMessagesArea.innerHTML = '<div class="text-center py-16 text-slate-400 text-sm">Belum ada obrolan dalam sesi ini</div>';
    return;
  }

  let html = "";
  let lastDateStr = "";

  messages.forEach((msg) => {
    const msgDate = new Date(msg.timestamp);
    const dateDividerStr = formatDateDivider(msgDate);

    // Insert date divider pill if starting a new day
    if (dateDividerStr && dateDividerStr !== lastDateStr) {
      html += `
        <div class="flex items-center justify-center my-3">
          <span class="text-xs font-semibold px-3.5 py-1 rounded-full" style="background:#e2e8f0;color:#475569;">${dateDividerStr}</span>
        </div>`;
      lastDateStr = dateDividerStr;
    }

    const timeStr = formatClockTime(msgDate);

    // 1. User message bubble
    if (msg.user_msg) {
      html += `
        <div class="flex justify-end w-full">
          <div class="message-bubble user-bubble max-w-[72%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm">
            <div class="bubble-text break-words whitespace-pre-wrap">${escapeHtml(msg.user_msg)}</div>
            <div class="flex items-center justify-end gap-1 mt-1.5">
              <span class="bubble-time text-[0.68rem] opacity-75">${timeStr}</span>
              <svg class="w-3.5 h-3.5 opacity-80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
          </div>
        </div>`;
    }

    // 2. Bot system message bubble or failed/pending notices
    const hasSystemMsg = msg.system_msg && String(msg.system_msg).trim() !== "";
    const msgStatus = msg.status || (hasSystemMsg ? "replied" : "pending");

    if (hasSystemMsg) {
      const intentTagText = msg.service_name || msg.service_code || 'Tidak Dikenali';
      const intentClass = getIntentBadgeClass(intentTagText);
      const formattedBotText = parseWhatsAppMarkdown(msg.system_msg);
      const isManual = msg.reply_type === 'manual';

      const headerTitle = isManual ? "Balasan Manual" : "Balasan Chatbot";
      const avatarHtml = isManual
        ? `<div class="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5 shadow-sm" style="background: linear-gradient(135deg, #13452D 0%, #227D53 100%);" title="Balasan Manual oleh Admin">AD</div>`
        : `<div class="w-8 h-8 rounded-full flex items-center justify-center text-base shrink-0 mt-0.5 bg-emerald-100 text-emerald-800" title="Balasan Otomatis Chatbot">🤖</div>`;

      const iconSvg = isManual
        ? `<svg class="w-3.5 h-3.5 text-[#227D53]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`
        : `<svg class="w-3.5 h-3.5 text-[#227D53]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="16" x2="8" y2="16"/><line x1="16" y1="16" x2="16" y2="16"/></svg>`;

      html += `
        <div class="flex items-start gap-2.5 w-full">
          ${avatarHtml}
          <div class="message-bubble bot-bubble max-w-[72%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm">
            <div class="flex items-center justify-between gap-3 mb-2 pb-1.5" style="border-bottom:1px solid #f1f5f9;">
              <span class="text-xs font-bold flex items-center gap-1.5" style="color:#227D53;">
                ${iconSvg}
                ${headerTitle}
              </span>
              <span class="inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded-md ${intentClass}">${escapeHtml(intentTagText)}</span>
            </div>
            <div class="bubble-text break-words">${formattedBotText}</div>
            <div class="flex items-center justify-end mt-1.5">
              <span class="bubble-time text-[0.68rem] opacity-75">${timeStr}</span>
            </div>
          </div>
        </div>`;
    } else if (msgStatus === "failed") {
      html += `
        <div class="flex items-start gap-2.5 w-full">
          <div class="w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 mt-0.5 bg-red-100 text-red-600 font-bold">⚠️</div>
          <div class="message-bubble max-w-[72%] px-4 py-3 rounded-2xl text-sm leading-relaxed border border-red-200 bg-red-50 text-red-900 shadow-sm">
            <div class="flex items-center justify-between gap-3 mb-1.5 pb-1 border-b border-red-200/80">
              <span class="text-xs font-bold text-red-700">Gagal Dibalas Bot</span>
              <span class="text-[0.65rem] font-bold px-1.5 py-0.5 rounded bg-red-200/90 text-red-800">Error System</span>
            </div>
            <div class="bubble-text text-xs text-red-700 font-medium">${escapeHtml(msg.error_msg || 'Pesan belum dibalas karena kegagalan pemrosesan AI / sistem.')}</div>
            <div class="flex items-center justify-end mt-1.5">
              <span class="bubble-time text-[0.68rem] text-red-500">${timeStr}</span>
            </div>
          </div>
        </div>`;
    } else if (msgStatus === "pending") {
      html += `
        <div class="flex items-start gap-2.5 w-full">
          <div class="w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 mt-0.5 bg-amber-100 text-amber-600 font-bold">⏳</div>
          <div class="message-bubble max-w-[72%] px-4 py-3 rounded-2xl text-sm leading-relaxed border border-amber-200 bg-amber-50 text-amber-900 shadow-sm">
            <div class="flex items-center justify-between gap-3 mb-1.5 pb-1 border-b border-amber-200/80">
              <span class="text-xs font-bold text-amber-700">Menunggu Balasan</span>
              <span class="text-[0.65rem] font-bold px-1.5 py-0.5 rounded bg-amber-200/90 text-amber-800">Perlu Balas Manual</span>
            </div>
            <div class="bubble-text text-xs text-amber-700 font-medium">Pesan pengguna belum dijawab otomatis oleh bot. Harap balas secara manual via WhatsApp.</div>
            <div class="flex items-center justify-end mt-1.5">
              <span class="bubble-time text-[0.68rem] text-amber-500">${timeStr}</span>
            </div>
          </div>
        </div>`;
    }
  });

  els.chatMessagesArea.innerHTML = html;

  // Auto-scroll to bottom of conversation
  setTimeout(() => {
    els.chatMessagesArea.scrollTop = els.chatMessagesArea.scrollHeight;
  }, 50);
}

/**
 * Open the manual reply modal dialog
 */
function openManualReplyModal(historyId = null, userMsg = "") {
  modalTargetHistoryId = historyId || null;
  modalTargetWhatsappId = activeSessionId;

  if (els.modalTargetPhone) els.modalTargetPhone.textContent = activeSessionId || "—";

  if (!userMsg && activeSessionMessages && activeSessionMessages.length > 0) {
    let targetMsg = historyId ? activeSessionMessages.find((m) => m.history_id === historyId) : null;
    if (!targetMsg) {
      targetMsg = [...activeSessionMessages].reverse().find(
        (m) => m.status === "failed" || m.status === "pending" || !m.system_msg || String(m.system_msg).trim() === ""
      );
    }
    if (targetMsg) {
      userMsg = targetMsg.user_msg;
      if (!modalTargetHistoryId) modalTargetHistoryId = targetMsg.history_id;
    }
  }

  if (els.modalUserMsgPreview) {
    els.modalUserMsgPreview.textContent = userMsg ? userMsg : "(Pesan pemohon tidak tersedia)";
  }

  // Reset textarea & validation state
  if (els.manualReplyText) {
    els.manualReplyText.value = "";
    els.manualReplyText.classList.remove("border-red-500", "ring-2", "ring-red-200");
  }
  if (els.replyCharCount) els.replyCharCount.textContent = "0 karakter";
  if (els.replyValidationMsg) els.replyValidationMsg.classList.add("hidden");
  if (els.btnSubmitReplyModal) els.btnSubmitReplyModal.disabled = true;

  if (els.modalManualReply) {
    els.modalManualReply.classList.remove("hidden");
    els.modalManualReply.classList.add("flex");
  }
  setTimeout(() => {
    if (els.manualReplyText) els.manualReplyText.focus();
  }, 100);

  if (window.lucide) lucide.createIcons();
}

/**
 * Close the manual reply modal dialog
 */
function closeManualReplyModal() {
  if (els.modalManualReply) {
    els.modalManualReply.classList.add("hidden");
    els.modalManualReply.classList.remove("flex");
  }
  modalTargetHistoryId = null;
  modalTargetWhatsappId = null;
}

/**
 * Submit manual reply to database and mark chat as replied
 */
async function submitManualReply() {
  const replyMessage = els.manualReplyText ? els.manualReplyText.value.trim() : "";

  // Strict validation: user must fill reply before marking as replied
  if (!replyMessage) {
    if (els.replyValidationMsg) els.replyValidationMsg.classList.remove("hidden");
    if (els.manualReplyText) {
      els.manualReplyText.classList.add("border-red-500", "ring-2", "ring-red-200");
      els.manualReplyText.focus();
    }
    return;
  }

  const target = modalTargetHistoryId || modalTargetWhatsappId || activeSessionId;
  if (!target) return;

  const currentWhatsappId = activeSessionId;
  const originalBtnHtml = els.btnSubmitReplyModal.innerHTML;
  els.btnSubmitReplyModal.disabled = true;
  els.btnSubmitReplyModal.innerHTML = `<span class="inline-block animate-spin mr-1.5">⏳</span> Menyimpan...`;

  try {
    const res = await fetch(`/api/dashboard/chats/${encodeURIComponent(target)}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        replyMessage,
        historyId: modalTargetHistoryId,
      }),
    });

    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    closeManualReplyModal();
    showToast("Balasan manual berhasil dicatat di database & status ditandai telah dibalas!", "success");

    // 1. Immediately reload and render the active conversation so the reply bubble is displayed!
    if (currentWhatsappId) {
      const shouldIgnoreFilters = viewingFullHistory || currentServiceId === "unclassified";
      await selectSession(currentWhatsappId, shouldIgnoreFilters);
    }

    // 2. Refresh sessions list while preserving the active session view
    await fetchSessions(true);

    // 3. Update stats and badges
    await fetchStats();

    // 4. Update sidebar badge
    if (typeof window.updateSidebarUnrepliedCount === "function") {
      window.updateSidebarUnrepliedCount();
    }
  } catch (err) {
    showToast(err.message || "Gagal mencatat balasan manual", "error");
  } finally {
    if (els.btnSubmitReplyModal) {
      els.btnSubmitReplyModal.disabled = false;
      els.btnSubmitReplyModal.innerHTML = originalBtnHtml;
    }
    if (window.lucide) lucide.createIcons();
  }
}

/**
 * Toast notification helper
 */
function showToast(msg, type = "success") {
  if (!els.toastAlert) return;
  if (els.toastMsg) els.toastMsg.textContent = msg;
  if (els.toastIcon) {
    if (type === "success") {
      els.toastIcon.className = "w-5 h-5 rounded-full flex items-center justify-center bg-emerald-500 text-white shrink-0";
      els.toastIcon.textContent = "✓";
    } else {
      els.toastIcon.className = "w-5 h-5 rounded-full flex items-center justify-center bg-red-500 text-white shrink-0";
      els.toastIcon.textContent = "✕";
    }
  }
  els.toastAlert.classList.remove("translate-y-20", "opacity-0", "pointer-events-none");
  setTimeout(() => {
    els.toastAlert.classList.add("translate-y-20", "opacity-0", "pointer-events-none");
  }, 4000);
}

/**
 * Format WhatsApp style markdown (*bold*, _italic_, ~strike~)
 */
function parseWhatsAppMarkdown(text) {
  if (!text) return "";
  let escaped = escapeHtml(text);

  // Bold *text*
  escaped = escaped.replace(/\*(.*?)\*/g, "<strong>$1</strong>");

  // Italic _text_
  escaped = escaped.replace(/_(.*?)_/g, "<em>$1</em>");

  // Strikethrough ~text~
  escaped = escaped.replace(/~(.*?)~/g, "<del>$1</del>");

  // Line breaks
  escaped = escaped.replace(/\n/g, "<br>");

  return escaped;
}

/**
 * Helpers & Formatting
 */
function escapeHtml(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function getAvatarLetters(phone) {
  if (!phone) return "WA";
  const digits = String(phone).replace(/\D/g, "");
  return digits.length >= 2 ? digits.slice(-2) : "WA";
}

function getIntentBadgeClass(intentName) {
  if (!intentName) return "tag-default";
  const name = String(intentName).toUpperCase();
  if (name.includes("KTP")) return "tag-ktp";
  if (name.includes("KK")) return "tag-kk";
  if (name.includes("AKTA")) return "tag-akta";
  if (name.includes("SAPAAN")) return "tag-sapaan";
  if (name.includes("INFO")) return "tag-info";
  if (name.includes("TIDAK DIKENALI")) return "tag-unrecognized";
  return "tag-default";
}

function formatClockTime(date) {
  if (!date || isNaN(date.getTime())) return "";
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${mins}`;
}

function formatDateDivider(date) {
  if (!date || isNaN(date.getTime())) return "";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return "Hari ini";
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return "Kemarin";
  }

  const options = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
  return date.toLocaleDateString("id-ID", options);
}

function formatTime(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "";

  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return formatClockTime(date);
  }

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month} ${formatClockTime(date)}`;
}

// Status Filter Tabs
function updateStatusFilterButtonStyles(status) {
  if (!els.filterStatusAll || !els.filterStatusUnreplied) return;
  if (status === "") {
    els.filterStatusAll.className = "filter-status-btn flex-1 py-1.5 px-2 text-xs font-bold rounded-lg transition-all bg-[#227D53] text-white shadow-xs";
    els.filterStatusUnreplied.className = "filter-status-btn flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition-all bg-white text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 inline-flex items-center justify-center gap-1.5 relative";
  } else {
    els.filterStatusAll.className = "filter-status-btn flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition-all bg-white text-slate-600 hover:text-[#227D53] hover:bg-emerald-50 border border-slate-200";
    els.filterStatusUnreplied.className = "filter-status-btn flex-1 py-1.5 px-2 text-xs font-bold rounded-lg transition-all bg-red-600 text-white shadow-xs inline-flex items-center justify-center gap-1.5 relative";
  }
}

function setStatusFilter(status) {
  currentStatusFilter = status;
  currentPage = 1;
  activeSessionId = null;
  updateStatusFilterButtonStyles(status);
  updateFilterUiState();
  fetchSessions();
}

function applyDateAndServiceFilters() {
  currentPage = 1;
  activeSessionId = null;
  viewingFullHistory = false;
  updateFilterUiState();
  fetchSessions();
}

function applyDatePreset(preset) {
  const today = new Date();
  let start = "";
  let end = "";

  if (preset === "today") {
    start = toLocalYmd(today);
    end = start;
  } else if (preset === "yesterday") {
    const yest = new Date(today);
    yest.setDate(today.getDate() - 1);
    start = toLocalYmd(yest);
    end = start;
  } else if (preset === "7days") {
    const past = new Date(today);
    past.setDate(today.getDate() - 6);
    start = toLocalYmd(past);
    end = toLocalYmd(today);
  } else if (preset === "30days") {
    const past = new Date(today);
    past.setDate(today.getDate() - 29);
    start = toLocalYmd(past);
    end = toLocalYmd(today);
  } else if (preset === "this_month") {
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    start = toLocalYmd(first);
    end = toLocalYmd(today);
  } else if (preset === "custom") {
    if (els.filterStartDate) els.filterStartDate.focus();
    if (!currentStartDate && !currentEndDate) return;
  }

  currentStartDate = start;
  currentEndDate = end;
  if (els.filterStartDate) els.filterStartDate.value = start;
  if (els.filterEndDate) els.filterEndDate.value = end;
  applyDateAndServiceFilters();
}

function handleManualDateInput(changedField) {
  let start = els.filterStartDate ? els.filterStartDate.value : "";
  let end = els.filterEndDate ? els.filterEndDate.value : "";

  if (start && end && start > end) {
    if (changedField === "start") {
      end = start;
      if (els.filterEndDate) els.filterEndDate.value = end;
    } else {
      start = end;
      if (els.filterStartDate) els.filterStartDate.value = start;
    }
  }

  currentStartDate = start;
  currentEndDate = end;
  if (els.filterDatePreset) {
    els.filterDatePreset.value = start || end ? "custom" : "";
  }
  applyDateAndServiceFilters();
}

function resetAllFilters() {
  if (els.sessionSearch) els.sessionSearch.value = "";
  currentStatusFilter = "";
  currentStartDate = "";
  currentEndDate = "";
  currentServiceId = "";
  viewingFullHistory = false;
  if (els.filterDatePreset) els.filterDatePreset.value = "";
  if (els.filterStartDate) els.filterStartDate.value = "";
  if (els.filterEndDate) els.filterEndDate.value = "";
  if (els.filterService) els.filterService.value = "";

  currentPage = 1;
  activeSessionId = null;
  updateStatusFilterButtonStyles("");
  updateFilterUiState();
  fetchSessions();
}

if (els.filterStatusAll) {
  els.filterStatusAll.addEventListener("click", () => setStatusFilter(""));
}
if (els.filterStatusUnreplied) {
  els.filterStatusUnreplied.addEventListener("click", () => setStatusFilter("unreplied"));
}
if (els.filterDatePreset) {
  els.filterDatePreset.addEventListener("change", (e) => applyDatePreset(e.target.value));
}
if (els.filterStartDate) {
  els.filterStartDate.addEventListener("change", () => handleManualDateInput("start"));
}
if (els.filterEndDate) {
  els.filterEndDate.addEventListener("change", () => handleManualDateInput("end"));
}
if (els.filterService) {
  els.filterService.addEventListener("change", (e) => {
    currentServiceId = e.target.value;
    applyDateAndServiceFilters();
  });
}
if (els.btnResetFilters) {
  els.btnResetFilters.addEventListener("click", resetAllFilters);
}
if (els.btnToggleFullHistory) {
  els.btnToggleFullHistory.addEventListener("click", () => {
    if (activeSessionId) {
      selectSession(activeSessionId, !viewingFullHistory);
    }
  });
}

// Textarea character count & real-time validation
if (els.manualReplyText) {
  els.manualReplyText.addEventListener("input", () => {
    const text = els.manualReplyText.value.trim();
    const len = els.manualReplyText.value.length;
    if (els.replyCharCount) els.replyCharCount.textContent = `${len} karakter`;

    if (text.length > 0) {
      if (els.btnSubmitReplyModal) els.btnSubmitReplyModal.disabled = false;
      if (els.replyValidationMsg) els.replyValidationMsg.classList.add("hidden");
      els.manualReplyText.classList.remove("border-red-500", "ring-2", "ring-red-200");
    } else {
      if (els.btnSubmitReplyModal) els.btnSubmitReplyModal.disabled = true;
    }
  });
}

// Single trigger: button in the unreplied warning banner
if (els.btnBannerMarkReplied) {
  els.btnBannerMarkReplied.addEventListener("click", () => openManualReplyModal());
}
if (els.btnCloseReplyModal) {
  els.btnCloseReplyModal.addEventListener("click", closeManualReplyModal);
}
if (els.btnCancelReplyModal) {
  els.btnCancelReplyModal.addEventListener("click", closeManualReplyModal);
}
if (els.btnSubmitReplyModal) {
  els.btnSubmitReplyModal.addEventListener("click", submitManualReply);
}
if (els.modalManualReply) {
  els.modalManualReply.addEventListener("click", (e) => {
    if (e.target === els.modalManualReply) closeManualReplyModal();
  });
}

// Event Listeners for Session Search and Pagination
els.sessionSearch.addEventListener("input", () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    currentPage = 1;
    activeSessionId = null;
    updateFilterUiState();
    fetchSessions();
  }, 350);
});

els.btnPrevSession.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    fetchSessions();
  }
});

els.btnNextSession.addEventListener("click", () => {
  currentPage++;
  fetchSessions();
});

els.sessionList.addEventListener("click", (e) => {
  const card = e.target.closest(".session-card");
  if (!card) return;
  selectSession(card.dataset.id);
});

if (els.btnRefreshChat) {
  els.btnRefreshChat.addEventListener("click", () => {
    if (activeSessionId) {
      selectSession(activeSessionId, viewingFullHistory);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  fetchStats();
  fetchFilterServices();
  updateFilterUiState();
  fetchSessions();
});