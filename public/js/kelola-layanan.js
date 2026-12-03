const API_BASE = "/api/services";
const LIMIT = 5;

let currentPage = 1;
let searchTimeout = null;

const els = {
  statTotal: document.getElementById("statTotal"),
  statActive: document.getElementById("statActive"),
  statInactive: document.getElementById("statInactive"),
  searchInput: document.getElementById("searchInput"),
  statusFilter: document.getElementById("statusFilter"),
  tableBody: document.getElementById("tableBody"),
  paginationInfo: document.getElementById("paginationInfo"),
  pagination: document.getElementById("pagination"),
  btnAdd: document.getElementById("btnAdd"),
  formModal: document.getElementById("formModal"),
  detailModal: document.getElementById("detailModal"),
  serviceForm: document.getElementById("serviceForm"),
  formModalTitle: document.getElementById("formModalTitle"),
  serviceId: document.getElementById("serviceId"),
  serviceCode: document.getElementById("serviceCode"),
  serviceName: document.getElementById("serviceName"),
  serviceStatus: document.getElementById("serviceStatus"),
  requirements: document.getElementById("requirements"),
  procedures: document.getElementById("procedures"),
  detailContent: document.getElementById("detailContent"),
};

async function fetchServices() {
  const search = els.searchInput.value.trim();
  const status = els.statusFilter.value;
  const params = new URLSearchParams({ page: currentPage, limit: LIMIT, status });
  if (search) params.set("search", search);

  els.tableBody.innerHTML = `<tr><td colspan="4" class="text-center py-12 text-gray-400"><div class="flex flex-col items-center gap-3"><div class="spinner"></div><span class="text-sm">Memuat data...</span></div></td></tr>`;

  try {
    const res = await fetch(`${API_BASE}?${params}`);
    const json = await res.json();

    if (!json.status) {
      throw new Error(json.message);
    }

    const { stats, services, pagination } = json.data;
    renderStats(stats);
    renderTable(services);
    renderPagination(pagination);
  } catch (err) {
    els.tableBody.innerHTML = `<tr><td colspan="4" class="text-center py-10 text-red-400 text-sm">Gagal memuat data: ${err.message}</td></tr>`;
  }
}

function renderStats(stats) {
  els.statTotal.textContent = stats.total;
  els.statActive.textContent = stats.active;
  els.statInactive.textContent = stats.inactive;
}

function renderTable(services) {
  if (!services.length) {
    els.tableBody.innerHTML = `<tr><td colspan="4" class="text-center py-14 text-gray-400 text-sm">Tidak ada layanan ditemukan</td></tr>`;
    return;
  }

  els.tableBody.innerHTML = services
    .map(
      (s) => `
    <tr class="hover:bg-gray-50 transition-colors">
      <td class="px-6 py-4">
        <span class="inline-block px-2.5 py-1 rounded-lg text-xs font-bold" style="background:#dcfce7;color:#15803d;">${escapeHtml(s.service_code)}</span>
      </td>
      <td class="px-6 py-4 text-sm font-medium text-gray-800">${escapeHtml(s.service_name)}</td>
      <td class="px-6 py-4">
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${s.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}">
          <span class="w-1.5 h-1.5 rounded-full ${s.is_active ? 'bg-green-500' : 'bg-red-500'}"></span>
          ${s.is_active ? 'Aktif' : 'Nonaktif'}
        </span>
      </td>
      <td class="px-6 py-4">
        <div class="flex items-center gap-2">
          <button class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-95" style="background:#227D53;" data-action="edit" data-id="${s.service_id}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Edit
          </button>
          <button class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-red-500 hover:bg-red-600 transition-all active:scale-95" data-action="delete" data-id="${s.service_id}" data-name="${escapeHtml(s.service_name)}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            Hapus
          </button>
          <button class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 transition-all active:scale-95" data-action="view" data-id="${s.service_id}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            Lihat
          </button>
        </div>
      </td>
    </tr>`
    )
    .join("");
}

function renderPagination({ page, limit, total, totalPages }) {
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end   = Math.min(page * limit, total);
  els.paginationInfo.textContent = `Menampilkan ${start}–${end} dari ${total} layanan`;

  const base     = 'w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold border transition-all';
  const inactive = 'text-gray-600 border-gray-200 bg-white hover:border-green-600 hover:text-green-700';
  const disabled = 'opacity-40 cursor-not-allowed text-gray-400 border-gray-100 bg-white';

  let html = `<button class="${base} ${page <= 1 ? disabled : inactive}" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>&#8249;</button>`;
  for (let i = 1; i <= totalPages; i++) {
    const isActive = i === page;
    html += `<button class="${base} ${isActive ? 'text-white border-transparent' : inactive}" style="${isActive ? 'background:#227D53;' : ''}" data-page="${i}">${i}</button>`;
  }
  html += `<button class="${base} ${page >= totalPages ? disabled : inactive}" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>&#8250;</button>`;
  els.pagination.innerHTML = html;
}

function openModal(id) {
  document.getElementById(id).classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

function resetForm() {
  els.serviceForm.reset();
  els.serviceId.value = "";
  els.serviceStatus.value = "1";
}

function openAddForm() {
  resetForm();
  els.formModalTitle.textContent = "Tambah Layanan Baru";
  openModal("formModal");
}

async function openEditForm(id) {
  try {
    const res = await fetch(`${API_BASE}/${id}`);
    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    const s = json.data;
    els.serviceId.value = s.service_id;
    els.serviceCode.value = s.service_code;
    els.serviceName.value = s.service_name;
    els.serviceStatus.value = s.is_active ? "1" : "0";
    els.requirements.value = s.requirements;
    els.procedures.value = s.procedures;
    els.formModalTitle.textContent = "Edit Layanan";
    openModal("formModal");
  } catch (err) {
    alert("Gagal memuat data layanan: " + err.message);
  }
}

async function openDetail(id) {
  try {
    const res = await fetch(`${API_BASE}/${id}`);
    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    const s = json.data;
    els.detailContent.innerHTML = `
      <div class="space-y-5">
        <div class="grid grid-cols-2 gap-4">
          <div class="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <p class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Kode Layanan</p>
            <p class="text-sm font-bold" style="color:#227D53;">${escapeHtml(s.service_code)}</p>
          </div>
          <div class="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <p class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Status</p>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${s.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}">
              <span class="w-1.5 h-1.5 rounded-full ${s.is_active ? 'bg-green-500' : 'bg-red-500'}"></span>
              ${s.is_active ? 'Aktif' : 'Nonaktif'}
            </span>
          </div>
        </div>
        <div class="p-4 rounded-xl bg-gray-50 border border-gray-100">
          <p class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Nama Layanan</p>
          <p class="text-sm font-semibold text-gray-800">${escapeHtml(s.service_name)}</p>
        </div>
        <div class="p-4 rounded-xl bg-gray-50 border border-gray-100">
          <p class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Persyaratan</p>
          <p class="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">${escapeHtml(s.requirements)}</p>
        </div>
        <div class="p-4 rounded-xl bg-gray-50 border border-gray-100">
          <p class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Prosedur</p>
          <p class="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">${escapeHtml(s.procedures)}</p>
        </div>
      </div>
    `;
    openModal("detailModal");
  } catch (err) {
    alert("Gagal memuat detail layanan: " + err.message);
  }
}

async function deleteService(id, name) {
  if (!confirm(`Yakin ingin menghapus layanan "${name}"?`)) return;

  try {
    const res = await fetch(`${API_BASE}/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!json.status) throw new Error(json.message);
    fetchServices();
  } catch (err) {
    alert("Gagal menghapus layanan: " + err.message);
  }
}

async function submitForm(e) {
  e.preventDefault();

  const payload = {
    service_code: els.serviceCode.value.trim(),
    service_name: els.serviceName.value.trim(),
    requirements: els.requirements.value.trim(),
    procedures: els.procedures.value.trim(),
    is_active: parseInt(els.serviceStatus.value, 10),
  };

  const id = els.serviceId.value;
  const method = id ? "PUT" : "POST";
  const url = id ? `${API_BASE}/${id}` : API_BASE;

  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    closeModal("formModal");
    fetchServices();
  } catch (err) {
    alert("Gagal menyimpan layanan: " + err.message);
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

els.btnAdd.addEventListener("click", openAddForm);
els.serviceForm.addEventListener("submit", submitForm);

els.searchInput.addEventListener("input", () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    currentPage = 1;
    fetchServices();
  }, 350);
});

els.statusFilter.addEventListener("change", () => {
  currentPage = 1;
  fetchServices();
});

els.pagination.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-page]");
  if (!btn || btn.disabled) return;
  currentPage = parseInt(btn.dataset.page, 10);
  fetchServices();
});

els.tableBody.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const { action, id } = btn.dataset;
  if (action === "edit") openEditForm(id);
  else if (action === "view") openDetail(id);
  else if (action === "delete") deleteService(id, btn.dataset.name);
});

document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

document.querySelectorAll(".modal-overlay").forEach((overlay) => {
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.classList.remove("open");
  });
});

fetchServices();
