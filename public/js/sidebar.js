/* =====================================================================
   SICAKEP — sidebar.js
   Builds the sidebar HTML (Tailwind + Lucide), handles:
   • Collapse / minimise toggle
   • Active nav highlighting
   • Logout confirmation modal
   • Mobile hamburger menu
   • Admin profile from API
   ===================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('sidebar-container');
  if (!container) return;

  const currentPath = window.location.pathname;

  const isActive = (path) => {
    if (path === '/dashboard') {
      return currentPath === '/dashboard' || currentPath === '/dashboard/';
    }
    return currentPath.startsWith(path);
  };

  const navActiveClass = 'bg-white/15 text-white font-bold px-3.5 py-2.5 rounded-xl transition-all duration-200';
  const navInactiveClass = 'text-green-100/75 hover:bg-white/10 hover:text-white px-3.5 py-2.5 rounded-xl transition-all duration-200';

  const navClass = (path) => isActive(path) ? navActiveClass : navInactiveClass;

  /* ─── Icons (Lucide-style inline SVG) ───────────────────────────── */
  const icons = {
    dashboard: `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
    service: `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h6"/></svg>`,
    chat: `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    logout: `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
    menu: `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
    chevron: `<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-green-200/80 transition-transform duration-300" id="sidebarChevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
  };

  /* ─── Sidebar HTML ───────────────────────────────────────────────── */
  const sidebarHtml = `
    <aside class="sidebar flex flex-col fixed top-0 left-0 bottom-0 z-50 overflow-hidden"
           id="sidebar"
           style="background: linear-gradient(180deg, #13452D 0%, #165337 50%, #227D53 100%);">

      <!-- Brand / Toggle (Clean text without icon) -->
      <div id="sidebarBrand" class="sidebar-brand flex items-center justify-between px-5 py-5 cursor-pointer border-b border-white/10 hover:bg-white/5 transition-colors duration-200 select-none" title="Toggle Sidebar">
        <div class="brand-info overflow-hidden">
          <div class="text-xl font-extrabold text-white tracking-tight leading-none">SICAKEP</div>
          <div class="text-[0.65rem] text-green-200/80 mt-1 leading-snug truncate">Sistem Chatbot Kependudukan</div>
        </div>
        <div class="ml-auto">${icons.chevron}</div>
      </div>

      <!-- Navigation -->
      <nav class="sidebar-nav flex-1 px-3 py-5 flex flex-col gap-1.5 overflow-y-auto">
        <p class="sidebar-section-title nav-text text-[0.65rem] font-bold text-green-300/60 uppercase tracking-widest px-3 mb-1">Menu Utama</p>

        <a href="/dashboard" class="nav-item flex items-center gap-3 ${navClass('/dashboard')}">
          ${icons.dashboard}
          <span class="nav-text">Dashboard</span>
        </a>
        <a href="/dashboard/layanan" class="nav-item flex items-center gap-3 ${navClass('/dashboard/layanan')}">
          ${icons.service}
          <span class="nav-text">Kelola Layanan</span>
        </a>
        <a href="/dashboard/chat" class="nav-item flex items-center gap-3 ${navClass('/dashboard/chat')}">
          ${icons.chat}
          <span class="nav-text">Riwayat Chat</span>
          <span id="sidebarUnrepliedBadge" class="ml-auto hidden items-center gap-1.5 nav-text">
            <span class="relative flex h-2 w-2">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            </span>
            <span id="sidebarUnrepliedCount" class="text-[0.65rem] font-extrabold px-1.5 py-0.2 rounded-full bg-red-500 text-white">0</span>
          </span>
        </a>
      </nav>

      <!-- Footer / Logout (White text, "Logout") -->
      <div class="sidebar-footer px-3 py-4 border-t border-white/10">
        <a href="#" class="logout nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/15 transition-all duration-200">
          ${icons.logout}
          <span class="nav-text">Logout</span>
        </a>
      </div>
    </aside>
  `;

  container.innerHTML = sidebarHtml;

  const sidebar = document.getElementById('sidebar');
  const brandBtn = document.getElementById('sidebarBrand');
  const chevron = document.getElementById('sidebarChevron');

  /* ── Collapse state ─────────────────────────────────────────── */
  const applyMinimized = (minimized) => {
    if (minimized) {
      sidebar.classList.add('minimized');
      document.body.classList.add('sidebar-minimized');
      chevron.style.transform = 'rotate(180deg)';
    } else {
      sidebar.classList.remove('minimized');
      document.body.classList.remove('sidebar-minimized');
      chevron.style.transform = '';
    }
  };

  const isMinimized = localStorage.getItem('sidebar-minimized') === 'true';
  applyMinimized(isMinimized);

  brandBtn.addEventListener('click', () => {
    const next = !sidebar.classList.contains('minimized');
    applyMinimized(next);
    localStorage.setItem('sidebar-minimized', next);
  });

  /* ── Logout Modal ───────────────────────────────────────────── */
  const logoutBtn = container.querySelector('.logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();

      let modal = document.getElementById('customLogoutModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'customLogoutModal';
        modal.className = 'fixed inset-0 z-[200] hidden items-center justify-center p-5 bg-black/50 backdrop-blur-sm';
        modal.innerHTML = `
          <div class="modal-animate bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div class="px-6 pt-6 pb-4">
              <div class="flex items-center gap-3 mb-4">
                <div class="flex items-center justify-center w-10 h-10 rounded-xl bg-red-50">
                  <svg class="w-5 h-5 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                  </svg>
                </div>
                <h3 class="text-base font-bold text-gray-800">Konfirmasi Keluar</h3>
                <button id="closeLogoutModal" class="ml-auto text-gray-400 hover:text-gray-600 transition-colors">
                  <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
              <p class="text-sm text-gray-600 leading-relaxed">Apakah Anda yakin ingin keluar dari sistem <span class="font-semibold text-gray-800">SICAKEP</span>?</p>
            </div>
            <div class="flex gap-3 px-6 pb-6">
              <button id="cancelLogout" class="flex-1 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors">Batal</button>
              <button id="confirmLogout" class="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-500 hover:bg-red-600 transition-colors">Keluar</button>
            </div>
          </div>
        `;
        document.body.appendChild(modal);

        const closeModal = () => { modal.classList.remove('flex'); modal.classList.add('hidden'); };
        document.getElementById('closeLogoutModal').addEventListener('click', closeModal);
        document.getElementById('cancelLogout').addEventListener('click', closeModal);
        modal.addEventListener('click', (evt) => { if (evt.target === modal) closeModal(); });

        document.getElementById('confirmLogout').addEventListener('click', async () => {
          const btn = document.getElementById('confirmLogout');
          btn.disabled = true; btn.textContent = 'Keluar...';
          try {
            const res = await fetch('/api/auth/logout', { method: 'POST' });
            const json = await res.json();
            if (json.status) window.location.href = '/login';
          } catch { window.location.href = '/login'; }
        });
      }

      setTimeout(() => { modal.classList.remove('hidden'); modal.classList.add('flex'); }, 10);
    });
  }

  /* ── Admin Profile ──────────────────────────────────────────── */
  async function loadAdminProfile() {
    try {
      const res = await fetch('/api/auth/me');
      const json = await res.json();
      if (json.status && json.data) {
        const admin = json.data;
        document.querySelectorAll('.user-name').forEach(el => el.textContent = admin.admin_name);
        if (admin.admin_name) {
          const initials = admin.admin_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
          document.querySelectorAll('.user-avatar').forEach(el => el.textContent = initials);
        }
      }
    } catch { /* silent */ }
  }

  /* ── Mobile Hamburger ───────────────────────────────────────── */
  function setupMobileMenu() {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;

    const toggle = document.createElement('button');
    toggle.className = 'mobile-menu-toggle flex md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors';
    toggle.setAttribute('aria-label', 'Toggle menu');
    toggle.innerHTML = icons.menu;
    topbar.prepend(toggle);

    const dropdown = document.createElement('div');
    dropdown.id = 'mobileNavDropdown';
    dropdown.className = 'mobile-nav-dropdown absolute top-full left-0 w-full bg-white border-b border-gray-200 shadow-lg z-50';
    dropdown.innerHTML = `
      <nav class="flex flex-col p-3 gap-1">
        <a href="/dashboard" class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${isActive('/dashboard') ? 'bg-primary-light/20 text-primary' : 'text-gray-700 hover:bg-gray-50'} transition-colors">
          ${icons.dashboard} Dashboard
        </a>
        <a href="/dashboard/layanan" class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${isActive('/dashboard/layanan') ? 'bg-primary-light/20 text-primary' : 'text-gray-700 hover:bg-gray-50'} transition-colors">
          ${icons.service} Kelola Layanan
        </a>
        <a href="/dashboard/chat" class="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${isActive('/dashboard/chat') ? 'bg-primary-light/20 text-primary' : 'text-gray-700 hover:bg-gray-50'} transition-colors">
          ${icons.chat} Riwayat Chat
        </a>
        <a href="#" class="logout flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-colors border-t border-gray-100 mt-1 pt-3">
          ${icons.logout} Logout
        </a>
      </nav>
    `;

    topbar.style.position = 'relative';
    topbar.appendChild(dropdown);

    toggle.addEventListener('click', (evt) => {
      evt.stopPropagation();
      dropdown.classList.toggle('open');
    });

    document.addEventListener('click', (evt) => {
      if (!dropdown.contains(evt.target) && !toggle.contains(evt.target)) {
        dropdown.classList.remove('open');
      }
    });

    const mobLogout = dropdown.querySelector('.logout');
    if (mobLogout) {
      mobLogout.addEventListener('click', (evt) => {
        evt.preventDefault();
        dropdown.classList.remove('open');
        const mainLogout = container.querySelector('.logout');
        if (mainLogout) mainLogout.click();
      });
    }
  }

  // Fetch unreplied count to display in sidebar badge
    window.updateSidebarUnrepliedCount = async function (explicitCount) {
      const badge = document.getElementById('sidebarUnrepliedBadge');
      const countEl = document.getElementById('sidebarUnrepliedCount');
      if (!badge || !countEl) return;

      if (explicitCount !== undefined && explicitCount !== null) {
        const count = Number(explicitCount) || 0;
        if (count > 0) {
          countEl.textContent = count;
          badge.classList.remove('hidden');
          badge.classList.add('inline-flex');
        } else {
          badge.classList.add('hidden');
          badge.classList.remove('inline-flex');
        }
        return;
      }

      try {
        const res = await fetch('/api/dashboard/stats');
        const json = await res.json();
        if (json.status && json.data) {
          const count = json.data.unrepliedContacts || 0;
            if (count > 0) {
              countEl.textContent = count;
              badge.classList.remove('hidden');
              badge.classList.add('inline-flex');
            } else {
              badge.classList.add('hidden');
              badge.classList.remove('inline-flex');
            }
          }
        } catch (_) { }
  };

    window.addEventListener('unreplied-count-updated', (e) => {
      window.updateSidebarUnrepliedCount(e.detail?.count);
    });

    loadAdminProfile();
    setupMobileMenu();
    window.updateSidebarUnrepliedCount();
  });
