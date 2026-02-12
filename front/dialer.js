/* ===== Global HTML escaper (safety + prevents "escapeHtml is not defined") ===== */
(function(){
  if (typeof window.escapeHtml === 'function') return;
  window.escapeHtml = function escapeHtml(text){
    if (text == null) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
  };
})();

// Глобальные переменные для импорта
let tempImportData = [];
let tempImportHeaders = [];
let tempImportFile = null;

// Базовый URL API (можно настроить через переменную окружения или конфиг)
const API_BASE_URL = window.API_BASE_URL || 'http://localhost:8000';

// ===== MVP Debug Overlay (shows JS errors on screen) =====
(function(){
  function ensureBox(){
    let box = document.getElementById('mvpErrorBox');
    if(box) return box;
    box = document.createElement('div');
    box.id = 'mvpErrorBox';
    box.style.cssText = [
      'position:fixed','left:16px','right:16px','bottom:16px','z-index:999999',
      'background:rgba(239,68,68,.10)','border:1px solid rgba(239,68,68,.25)',
      'border-radius:14px','padding:12px 14px','font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif',
      'color:#b91c1c','box-shadow:0 18px 60px rgba(2,6,23,.18)','display:none'
    ].join(';');
    box.innerHTML = '<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">'
      + '<div><div style="font-weight:900;margin-bottom:6px;">Ошибка JavaScript (MVP)</div>'
      + '<div id="mvpErrText" style="white-space:pre-wrap;font-weight:700;line-height:1.35;"></div></div>'
      + '<button id="mvpErrClose" style="flex:0 0 auto;height:34px;padding:0 10px;border-radius:10px;'
      + 'border:1px solid rgba(239,68,68,.25);background:rgba(255,255,255,.7);cursor:pointer;font-weight:900;">Закрыть</button>'
      + '</div>';
    document.body.appendChild(box);
    box.querySelector('#mvpErrClose').addEventListener('click', ()=> box.style.display='none');
    return box;
  }

  function show(msg){
    const box = ensureBox();
    box.style.display = 'block';
    const t = document.getElementById('mvpErrText');
    if(t) t.textContent = msg;
  }

  window.addEventListener('error', function(e){
    const msg = (e.message || 'Unknown error') + '\n' + (e.filename||'') + ':' + (e.lineno||0) + ':' + (e.colno||0);
    show(msg);
  });

  window.addEventListener('unhandledrejection', function(e){
    const reason = e.reason && (e.reason.stack || e.reason.message) ? (e.reason.stack || e.reason.message) : String(e.reason);
    show('Unhandled Promise Rejection:\n' + reason);
  });
})();

// ==== DASHBOARD / TOPBAR INTERACTIONS ====
document.addEventListener('DOMContentLoaded', () => {
  // 1. Тёмная тема
  // my tg: @cal1pso
  const themeToggle = document.getElementById('themeToggle');
  const body = document.body;
  
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      body.classList.toggle('dark-theme');
      const isDark = body.classList.contains('dark-theme');
      themeToggle.innerHTML = isDark 
        ? '<i class="fas fa-sun"></i> Светлая тема'
        : '<i class="fas fa-moon"></i> Тёмная тема';
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
      
      // Плавный переход темы
      document.documentElement.style.transition = 'all 0.5s ease';
      setTimeout(() => {
        document.documentElement.style.transition = '';
      }, 500);
    });
    
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
      body.classList.add('dark-theme');
      themeToggle.innerHTML = '<i class="fas fa-sun"></i> Светлая тема';
    }
  }
  
  // 2. Выпадающее меню пользователя
  const userAvatar = document.getElementById('userAvatar');
  const userMenu = document.getElementById('userMenu');
  
  if (userAvatar && userMenu) {
    userAvatar.addEventListener('click', (e) => {
      e.stopPropagation();
      userMenu.classList.toggle('show');
    });
    
    document.addEventListener('click', (e) => {
      if (!userMenu.contains(e.target) && e.target !== userAvatar) {
        userMenu.classList.remove('show');
      }
    });
  }
  
  // 3. KPI панель
  const kpiBadge = document.getElementById('kpiBadge');
  if (kpiBadge) {
    kpiBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      showNotification('Открывается детальная статистика KPI');
    });
  }
  
  // 4. Анимация появления элементов
  const animatedElements = document.querySelectorAll('.animate-slide-up');
  animatedElements.forEach((el, index) => {
    el.style.animationDelay = `${index * 0.1}s`;
  });
  
  // 5. Обновление даты вчерашнего дня
  function updateYesterdayDate() {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    
    const options = { day: 'numeric', month: 'long', year: 'numeric' };
    const formattedDate = yesterday.toLocaleDateString('ru-RU', options);
    
    const dateBadge = document.querySelector('.date-badge');
    if (dateBadge) {
      dateBadge.style.opacity = '0.5';
      dateBadge.style.transform = 'scale(0.95)';
      
      setTimeout(() => {
        dateBadge.textContent = formattedDate;
        dateBadge.style.opacity = '1';
        dateBadge.style.transform = 'scale(1)';
      }, 150);
    }
  }
  
  updateYesterdayDate();
  
  // 7. Обновление метрик в реальном времени
  let updateCounter = 0;
  const metricValues = [
    { element: '.metric-card:nth-child(1) .metric-value', values: ['42%', '45%', '48%', '42%'] },
    { element: '.metric-card:nth-child(2) .metric-value', values: ['47', '52', '45', '47'] },
    { element: '.metric-card:nth-child(3) .metric-value', values: ['18', '22', '19', '18'] },
    { element: '.metric-card:nth-child(4) .metric-value', values: ['2ч 15м', '2ч 45м', '2ч 00м', '2ч 15м'] }
  ];
  
  function updateMetrics() {
    updateCounter++;
    
    metricValues.forEach(metric => {
      const element = document.querySelector(metric.element);
      if (element) {
        element.style.transform = 'scale(1.1)';
        element.style.opacity = '0.7';
        
        setTimeout(() => {
          element.textContent = metric.values[updateCounter % metric.values.length];
          element.style.transform = 'scale(1)';
          element.style.opacity = '1';
        }, 200);
      }
    });
    
    // Обновление KPI
    if (kpiBadge) {
      const kpis = ['KPI 94%', 'KPI 96%', 'KPI 92%', 'KPI 95%'];
      kpiBadge.innerHTML = `<i class="fas fa-chart-line"></i> ${kpis[updateCounter % kpis.length]}`;
    }
  }
  
  setInterval(updateMetrics, 30000);
  
  // 8. Клик по карточкам
  const quickCards = document.querySelectorAll('.quick-card');
  quickCards.forEach(card => {
    card.addEventListener('click', function(e) {
      e.preventDefault();
      
      this.style.animation = 'pulse 0.3s ease';
      
      setTimeout(() => {
        this.style.animation = '';
        
        const title = this.querySelector('.quick-card-title').textContent;
        showNotification(`Открывается: ${title}`);
      }, 300);
    });
  });
  
  // 9. Функция уведомлений
  function showNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <div style="width: 36px; height: 36px; background: var(--gradient); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 16px;">
          <i class="fas fa-bell"></i>
        </div>
        <div>
          <div style="font-weight: 700; font-size: 15px;">Уведомление</div>
          <div style="font-size: 14px; opacity: 0.9; margin-top: 2px;">${escapeHtml(message)}</div>
        </div>
      </div>
    `;
    
    notification.style.cssText = `
      position: fixed;
      bottom: 32px;
      right: 32px;
      background: var(--card);
      color: var(--text);
      padding: 20px;
      border-radius: var(--radius-lg);
      font-size: 15px;
      box-shadow: var(--shadow-xl);
      z-index: 1000;
      backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      transform: translateX(100%);
      opacity: 0;
      transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
      max-width: 340px;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.style.transform = 'translateX(0)';
      notification.style.opacity = '1';
    }, 10);
    
    setTimeout(() => {
      notification.style.transform = 'translateX(100%)';
      notification.style.opacity = '0';
      
      setTimeout(() => {
        notification.remove();
      }, 500);
    }, 4000);
  }
  
  // 10. Добавляем анимацию пульсации
  const style = document.createElement('style');
  style.textContent = `
    @keyframes pulse {
      0% { transform: scale(1); }
      50% { transform: scale(1.02); }
      100% { transform: scale(1); }
    }
    
    @keyframes float {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-10px); }
    }
    
    .quick-card-icon {
      animation: float 3s ease-in-out infinite;
    }
  `;
  document.head.appendChild(style);
});

// ==== MAIN SPA / DIALER / CONTACTS / IMPORT ====
(function(){
  // --- SPA NAV (robust) ---
  // Single source of truth: any section with [data-page-section] is a page.
  function getPages(){
    const map = {};
    document.querySelectorAll('[data-page-section]').forEach(sec=>{
      map[sec.getAttribute('data-page-section')] = sec;
    });
    return map;
  }

  function setActiveNav(page){
    document.querySelectorAll('.nav a[data-page]').forEach(a=>{
      a.classList.toggle('active', a.getAttribute('data-page') === page);
    });
  }

  function showPage(page){
    const pages = getPages();
    if(!pages[page]) page = 'projects';

    Object.entries(pages).forEach(([k, sec])=>{
      sec.style.display = (k === page) ? 'block' : 'none';
    });

    setActiveNav(page);

    // Safety: if a page somehow is missing, show Projects instead of blank
    if(!pages[page]){
      const p = getPages();
      if(p.projects) p.projects.style.display = 'block';
    }
  }

  // Event delegation so menu always works even if DOM changes
  
  // Menu navigation (clean, syntax-safe)
  document.addEventListener('click', function(e){
    var a = e.target.closest('.nav a[data-page]');
    if(!a) return;
    var page = a.getAttribute('data-page');
    // update hash for router
    location.hash = '#' + page;
  });
        
  // Allow buttons with data-page-jump
  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-page-jump]');
    if(!btn) return;
    e.preventDefault();
    const page = btn.getAttribute('data-page-jump');
    showPage(page);
    if(page === 'dialer'){ try{ window.initDialerOnce(); } catch(err){ console.error('Dialer init error', err); } }
    if(page === 'contacts'){
      if(window.initContactsOnce) window.initContactsOnce();
    }
  });

  // Hash router: keeps navigation reliable (menu sets location.hash)
  function route(){
    const hash = (location.hash || '#projects').replace('#','').trim();
    const page = hash || 'projects';
    showPage(page);
    if(page === 'dialer'){
      try{
        if(window.initDialerOnce) window.initDialerOnce();
      }catch(err){
        console.error('Dialer init error', err);
        const sec = document.querySelector('[data-page-section="dialer"]');
        if(sec && !sec.querySelector('.dialer-error-banner')){
          const note = document.createElement('div');
          note.className = 'dialer-error-banner';
          note.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(239,68,68,.25);background:rgba(239,68,68,.08);font-weight:800;color:#b91c1c;";
          note.textContent = "Ошибка инициализации прозвона (MVP). Откройте консоль (F12) чтобы увидеть причину.";
          sec.prepend(note);
        }
      }
    }
    if(page === 'contacts'){
      try{
        if(window.initContactsOnce) window.initContactsOnce();
      }catch(err){
        console.error('Contacts init error', err);
      }
    }
  }

  window.addEventListener('hashchange', route);
  // Start route (defaults to #projects)
  document.addEventListener('DOMContentLoaded', route);

  // --- DIALER DATA ---
  // Данные контактов загружаются с бэкенда через API
  window.contactsData = [];
  
  // Функция для загрузки контактов с сервера
  async function loadContactsFromAPI(page = 1, perPage = 20) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/contacts/?page=${page}&per_page=${perPage}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      
      // Преобразуем данные из API в формат, ожидаемый фронтендом
      const contacts = data.items.map(contact => ({
        id: contact.id,
        name: contact.name || '',
        company: contact.company || '',
        phone: contact.phone || '',
        inn: contact.inn || '',
        stage: contact.stage || 'order',
        tags: contact.tags || [],
        lastCall: contact.last_call || '—',
        responsible: contact.responsible || '',
        email: contact.email || '',
        address: contact.address || '',
        region: contact.region || '',
        role: contact.role || '',
        site: contact.site || '',
        notes: contact.notes || '',
        comment: contact.comment || '',
        firstName: contact.first_name || '',
        lastName: contact.last_name || '',
        middleName: contact.middle_name || '',
        time: contact.time || '',
        urgent: contact.urgent || false
      }));
      
      // Если есть еще страницы, загружаем их тоже
      if (data.total_pages > page) {
        const nextPageContacts = await loadContactsFromAPI(page + 1, perPage);
        return [...contacts, ...nextPageContacts];
      }
      
      return contacts;
    } catch (error) {
      console.error('Ошибка загрузки контактов с API:', error);
      // Возвращаем пустой массив при ошибке
      return [];
    }
  }
  
  // Функция для обновления контакта на сервере
  async function updateContactOnAPI(contactId, updates) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/contacts/${contactId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates)
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const updatedContact = await response.json();
      return updatedContact;
    } catch (error) {
      console.error('Ошибка обновления контакта на API:', error);
      throw error;
    }
  }
  
  // Функция для удаления контакта на сервере
  async function deleteContactOnAPI(contactId) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/contacts/${contactId}`, {
        method: 'DELETE',
      });
      
      if (!response.ok && response.status !== 404) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return true;
    } catch (error) {
      console.error('Ошибка удаления контакта на API:', error);
      throw error;
    }
  }

  const stageLabels = {
    order: { text:'Заказ', dot:'new' },
    kp_sent: { text:'Отправлено КП', dot:'kp' },
    lpr_found: { text:'Выявлен ЛПР', dot:'success' },
    callback: { text:'Перезвон', dot:'called' },
    bad_number: { text:'некорректный номер', dot:'invalid' },
    reject: { text:'Отказ', dot:'refused' },
    client: { text:'Наш клиент', dot:'client' },
  };

  // Normalize legacy stage codes to current pipeline stages
  function normalizeStage(s){
    const v = String(s||'').trim();
    if(!v) return 'order';
    const map = {
      // legacy codes -> new pipeline
      new: 'order',
      called: 'callback',
      inwork: 'callback',
      noanswer: 'callback',
      kp: 'kp_sent',
      success: 'lpr_found',
      refused: 'reject',
      reject: 'reject',
      invalid: 'bad_number',
      bad_number: 'bad_number',
      client: 'client',
      kp_sent: 'kp_sent',
      lpr_found: 'lpr_found',
      callback: 'callback',
      order: 'order'
    };
    return map[v] || 'order';
  }

  // --- DIALER STATE ---
  let dialerInited = false;
  let contactsLoaded = false;
  window.filtered = [];
  let selected = new Set();
  window.currentPage = 1;
  let perPage = 20;
  let callState = {};
  window.callState = callState;
  // Normalize callState keys to strings (handles legacy numeric keys)
  (function normalizeCallStateKeys(){
    const cs = window.callState || {};
    const fixed = {};
    Object.keys(cs).forEach(k=>{ fixed[String(k)] = cs[k]; });
    window.callState = fixed;
    callState = fixed;
  })();
  let scriptSteps = [
    {title:'Установление контакта', text:'Представьтесь, назовите компанию'},
    {title:'Выявление потребности', text:'Задайте вопросы о бизнесе клиента'},
    {title:'Презентация решения', text:'Расскажите о вашем продукте/услуге'},
    {title:'Работа с возражениями', text:'Ответьте на вопросы клиента'},
    {title:'Завершение звонка', text:'Договоритесь о следующем шаге'}
  ];
  const el = (id)=>document.getElementById(id);
  const searchEl = document.getElementById('topSearchInput') || document.getElementById('searchInput');
  function uniq(arr){ return Array.from(new Set(arr)).filter(Boolean); }
  
  // Локальная функция экранирования HTML
  function localEscapeHtml(text) {
    if (text == null) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
  }

  function fillSelect(selectEl, options, placeholder, useStageLabels){
    selectEl.innerHTML = '';
    const opt0 = document.createElement('option');
    opt0.value = '';
    opt0.textContent = placeholder;
    selectEl.appendChild(opt0);
    options.forEach(v=>{
      const o = document.createElement('option');
      o.value = v;
      o.textContent = useStageLabels && stageLabels[v] ? stageLabels[v].text : v;
      selectEl.appendChild(o);
    });
  }

  function formatStage(stage){
    const s = stageLabels[stage] || {text: stage || '—', dot:'called'};
    return `<span class="stage-pill"><span class="dot ${s.dot}"></span>${s.text}</span>`;
  }

  function renderTable(){
    try {

    const body = el('contactsBody');
    if (!body) return;
    body.innerHTML = '';

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    if(currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * perPage;
    const slice = filtered.slice(startIdx, startIdx + perPage);

    slice.forEach(c=>{
      const tr = document.createElement('tr');
      tr.dataset.id = String(c.id);

      const tags = (c.tags||[]).slice(0,1).map(t=>`<span class="tag">${localEscapeHtml(t)}</span>`).join('') || '—';
      tr.innerHTML = `
        <td><input type="checkbox" class="rowCheck" data-id="${c.id}" ${selected.has(String(c.id))?'checked':''}></td>
        <td class="cell">
          <div class="cell-main">${localEscapeHtml(c.name)}</div>
          <div class="cell-sub">Контакт</div>
        </td>
        <td class="cell">
          <div class="cell-main">${localEscapeHtml(c.company || '—')}</div>
          <div class="cell-sub">Компания</div>
        </td>
        <td class="cell">
          <div class="cell-main mono">${localEscapeHtml(c.phone || '—')}</div>
          <div class="cell-sub">Телефон</div>
        </td>
        <td class="cell">
          <div class="cell-main mono">${localEscapeHtml(c.inn || '—')}</div>
          <div class="cell-sub">ИНН</div>
        </td>
        <td>${formatStage(c.stage)}</td>
        <td>${tags}</td>
        <td>${localEscapeHtml(c.responsible || '—')}</td>
        <td>${localEscapeHtml(c.lastCall || '—')}</td>
      `;
      body.appendChild(tr);
    });

    const countEl = el('contactsCount');
    if (countEl) countEl.textContent = String(total);

    const start = total ? (startIdx + 1) : 0;
    const end = total ? Math.min(startIdx + slice.length, total) : 0;
    const pageInfoEl = el('pageInfo');
    if (pageInfoEl) pageInfoEl.textContent = total ? `Показано: ${start}–${end} из ${total}` : 'Нет контактов';

    const allOnPage = slice.length && slice.every(c=>selected.has(String(c.id)));
    const selectAllEl = el('selectAll');
    if (selectAllEl) selectAllEl.checked = Boolean(allOnPage);

    body.querySelectorAll('tr').forEach(tr=>{
      tr.addEventListener('click', (e)=>{
        if(e.target && (e.target.matches('input') || e.target.closest('input'))) return;
        openContact(tr.dataset.id);
      });
    });
    body.querySelectorAll('.rowCheck').forEach(cb=>{
      cb.addEventListener('click', (e)=>{
        e.stopPropagation();
        const id = String(cb.dataset.id);
        if(cb.checked) selected.add(id); else selected.delete(id);
      });
    });
  
    } catch(err) {
      console.error('Ошибка в renderTable:', err);
      const body = document.getElementById('contactsBody');
      if(body) body.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 40px;">Ошибка отображения. Обновите страницу.</td></tr>';
    }
  }
  window.renderTable = renderTable;

  function applyFilters(){
    const stage = el('stageFilter')?.value;
    const tag = el('tagFilter')?.value;
    const resp = el('responsibleFilter')?.value;
    const hideCalled = el('hideCalledReal')?.checked;
    const onlyWithTasks = el('onlyWithTasksReal')?.checked;
    const urgentOnly = el('urgentOnlyReal')?.checked;
    const q = (searchEl?.value || '').toLowerCase().trim();

    window.filtered = (window.contactsData || []).slice();

    if(stage) filtered = filtered.filter(c=>c.stage === stage);
    if(tag) filtered = filtered.filter(c=>(c.tags||[]).includes(tag));
    if(resp) filtered = filtered.filter(c=>c.responsible === resp);
    if(hideCalled) filtered = filtered.filter(c=>c.stage !== 'called');
    if(onlyWithTasks) filtered = filtered.filter(c=>(c.lastCall||'—') !== '—');
    if(urgentOnly) filtered = filtered.filter(c=>c.stage === 'order' || c.stage === 'callback');
    if(q){
      filtered = filtered.filter(c=>{
        const hay = [
          c.name, c.company, c.phone, c.inn, c.responsible,
          ...(c.tags||[])
        ].filter(Boolean).join(' ').toLowerCase();
        return hay.includes(q);
      });
    }

    window.currentPage = 1;
    renderTable();
    updatePagerButtons();
  }

  function updatePagerButtons(){
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const firstPageEl = el('firstPage');
    const prevPageEl = el('prevPage');
    const nextPageEl = el('nextPage');
    const lastPageEl = el('lastPage');
    if (firstPageEl) firstPageEl.disabled = currentPage <= 1;
    if (prevPageEl) prevPageEl.disabled = currentPage <= 1;
    if (nextPageEl) nextPageEl.disabled = currentPage >= totalPages;
    if (lastPageEl) lastPageEl.disabled = currentPage >= totalPages;
    try{ renderPageNumbers(); } catch(e){}
  }
  window.updatePagerButtons = updatePagerButtons;
  window.updatePagination = updatePagerButtons;


  function renderPageNumbers(){
    const host = document.getElementById('pageNumbers');
    if(!host) return;
    host.innerHTML = '';
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const cur = currentPage;

    const addBtn = (p)=>{
      const b = document.createElement('button');
      b.className = 'pbtn' + (p===cur ? ' active' : '');
      b.type = 'button';
      b.textContent = String(p);
      b.addEventListener('click', ()=>{
        if(p===currentPage) return;
        currentPage = p;
        renderTable();
        updatePagerButtons();
        // keep list UX: scroll table to top
        const tbody = document.getElementById('contactsBody');
        if(tbody){
          const wrap = tbody.closest('.table-wrap') || tbody.closest('table') || document.getElementById('dialerListView');
          if(wrap && wrap.scrollTo) wrap.scrollTo({top:0, behavior:'smooth'});
        }
      });
      host.appendChild(b);
    };
    const addDots = ()=>{
      const s = document.createElement('span');
      s.className = 'dots';
      s.textContent = '…';
      host.appendChild(s);
    };

    if(totalPages <= 7){
      for(let p=1;p<=totalPages;p++) addBtn(p);
      return;
    }

    // window around current: 1 … (cur-1 cur cur+1) … last
    addBtn(1);

    let left = Math.max(2, cur-1);
    let right = Math.min(totalPages-1, cur+1);

    if(cur <= 3){ left = 2; right = 4; }
    if(cur >= totalPages-2){ left = totalPages-3; right = totalPages-1; }

    if(left > 2) addDots();
    for(let p=left; p<=right; p++) addBtn(p);
    if(right < totalPages-1) addDots();

    addBtn(totalPages);
  }
  window.renderPageNumbers = renderPageNumbers;



  // Modal
  const modal = el('contactModal');
  const closeModal = ()=>{
    if (!modal) return;
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden','true');
  };
  const showModal = ()=>{
    if (!modal) return;
    modal.classList.add('show');
    modal.setAttribute('aria-hidden','false');
  };

  let currentOpenId = null;
  function openContact(id){
    const idKey = String(id);
    const c = window.contactsData.find(x=>String(x.id)===idKey);
    if(!c) return;

    // Switch views (same window)
    const listView = el('dialerListView');
    const cardView = el('dialerCardView');
    if (listView && cardView) {
      listView.style.display = 'none';
      cardView.style.display = 'block';
    }

    currentOpenId = idKey;

    // Ensure per-contact state exists (important for imported contacts)
    if(!window.callState[idKey]){
      window.callState[idKey] = {
        stage: c.stage || 'order',
        notes: c.notes || '',
        result: c.comment || '',
        history: (c.history && Array.isArray(c.history)) ? c.history.slice() : [],
        tasks: [],
        stepIndex: 0,
        callStage: 'success'
      };
    }
    // init per-contact state
    if(!window.callState[id]){
      window.callState[id] = {
        stage: c.stage || 'new',
        notes: c.notes || '',
        result: c.comment || '',
        history: [
          {type:'event', title:'Звонок — нет ответа', text:'Пробовали дозвониться, абонент не ответил. Попытка №3 в этом месяце.', at: '24.01.2026 23:00'},
          {type:'primary', title:'Комментарий оператора', text:'Оставили заявку на сайте. Клиент просил перезвонить завтра утром. Нужно отправить КП и перезвонить после обеда.', at:'24.01.2026 23:05 • Вы (Анна)'}
        ],
        tasks: [],
        stepIndex: 0
      };
    }

    // Left profile
    el('cvName').textContent = c.name || '—';
    el('cvCompany').textContent = c.company || '—';
    el('cvCompanyInput').value = c.company || '';
    el('cvFirstName').value = (c.firstName || (c.name||'').split(' ')[0] || '');
    el('cvLastName').value = (c.lastName || (c.name||'').split(' ')[1] || '');
    el('cvMiddleName').value = c.middleName || '';
    el('cvRegion').textContent = c.region || '—';
    el('cvRegionInput').value = c.region || '';
    el('cvInn').value = c.inn || '';
    el('cvRole').value = c.role || '';
    el('cvEmail').value = c.email || '';
    el('cvSite').value = c.site || '';
    el('cvAddress').value = c.address || '';
    el('cvTime').textContent = c.time || '—';

    const phone = c.phone || '—';
    const phoneLink = el('cvPhoneLink');
    if (phoneLink) {
      phoneLink.textContent = phone;
      phoneLink.href = phone && phone !== '—' ? `tel:${phone.replace(/\s|\(|\)|-/g,'')}` : '#';
    }

    // Center
    const st = window.callState[idKey];
    el('cvNotes').value = st.notes || '';
    el('cvResult').value = st.result || '';

    // Card "Этап" uses the same pipeline stages as the table/filters
    el('cvStage').value = normalizeStage(c.stage || 'order');

    // When user changes stage in card, persist to contact and refresh list
    (function(){
      const cvStage = el('cvStage');
      if(cvStage && !cvStage.dataset.bound){
        cvStage.dataset.bound = '1';
        cvStage.addEventListener('change', async ()=>{
          if(currentOpenId==null) return;
          const cc = window.contactsData.find(x=>String(x.id)===String(currentOpenId));
          if(!cc) return;
          const newStage = normalizeStage(cvStage.value);
          cc.stage = newStage;
          
          // Сохраняем изменения на сервер
          try {
            await updateContactOnAPI(cc.id, { stage: newStage });
          } catch (error) {
            console.error('Ошибка сохранения этапа контакта:', error);
          }
          
          // keep list in sync (no navigation)
          try{ renderTable(); }catch(e){}
        });
      }
    })();
    renderTimeline();
    renderSteps();
  }
  window.openContact = openContact;

  function openNext(){
    if(filtered.length === 0) return;
    const idx = filtered.findIndex(x=>String(x.id)===String(currentOpenId));
    const next = (idx >= 0 && idx < filtered.length-1) ? filtered[idx+1] : filtered[0];
    openContact(next.id);
  }

  function renderTimeline(){
    const id = currentOpenId;
    const key = String(id||'');
    if(!key || !window.callState[key]) return;
    const wrap = el('cvTimeline');
    if (!wrap) return;
    wrap.innerHTML = '';
    window.callState[key].history.forEach(h=>{
      const div = document.createElement('div');
      div.className = 'event' + (h.type==='primary' ? ' primary' : '');
      div.innerHTML = `<div class="t">${localEscapeHtml(h.title)}</div><div class="d">${localEscapeHtml(h.text)}<div style="margin-top:6px;opacity:.9">${localEscapeHtml(h.at||'')}</div></div>`;
      wrap.appendChild(div);
    });
  }

  function renderSteps(){
    const id = currentOpenId;
    const key = String(id||'');
    if(!key || !window.callState[key]) return;
    const wrap = el('cvSteps');
    if (!wrap) return;
    wrap.innerHTML = '';
    const st = window.callState[key];
    scriptSteps.forEach((s,idx)=>{
      const div = document.createElement('div');
      div.className = 'step' + (idx===st.stepIndex ? ' active' : '');
      div.innerHTML = `
        <div class="step-top">
          <div style="display:flex;align-items:center;gap:10px;">
            <div class="step-badge">${idx+1}</div>
            <div class="step-name">${s.name}</div>
          </div>
          <div class="step-badge" style="background:rgba(2,6,23,.04);border-color:rgba(148,163,184,.25);color:var(--muted);">${idx+1}</div>
        </div>
        <div class="step-text">${s.text}</div>
      `;
      div.addEventListener('click', ()=>{ st.stepIndex = idx; renderSteps(); });
      wrap.appendChild(div);
    });
  }

  // Card view handlers (once)
  const backBtn = document.getElementById('backToList');
  if(backBtn){
    backBtn.addEventListener('click', ()=>{
      const cardView = el('dialerCardView');
      const listView = el('dialerListView');
      if (cardView && listView) {
        cardView.style.display = 'none';
        listView.style.display = '';
      }
      renderTable(); // refresh list (stage/responsible updates later)
    });
  }

  document.querySelectorAll('#dialerCardView .tab').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('#dialerCardView .tab').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const key = btn.dataset.tab;
      ['history','scripts','notes'].forEach(k=>{
        const pane = document.getElementById('tab-'+k);
        if (pane) pane.style.display = (k===key) ? '' : 'none';
      });

      // toggle bottom composer (stage + result + actions) ONLY for History tab
      (function toggleComposerForTab(){
        const show = (key === 'history');
        const center = document.querySelector('#dialerCardView .dialer-panel--center');
        if(!center) return;
        const stageRow = center.querySelector('.stage-row');
        const resultBox = center.querySelector('.result-box');
        const resultActions = center.querySelector('.result-actions');
        if(stageRow) stageRow.style.display = show ? '' : 'none';
        if(resultBox) resultBox.style.display = show ? '' : 'none';
        if(resultActions) resultActions.style.display = show ? '' : 'none';
      })();

    });
  });
  const scrollBtn = document.getElementById('scrollToLatest');
  if(scrollBtn){
    scrollBtn.addEventListener('click', ()=>{
      const w = document.getElementById('cvTimeline');
      if (w) w.scrollTo({top:w.scrollHeight, behavior:'smooth'});
    });
  }

  // Save notes & result
  const saveBtn = document.getElementById('saveCall');
  if(saveBtn){
    saveBtn.addEventListener('click', async ()=>{
      const id = currentOpenId;
      if(!id) return;
      const c = window.contactsData.find(x=>String(x.id)===String(id));
      if(!c) return;

      window.callState[String(id)].notes = el('cvNotes').value;
      window.callState[String(id)].result = el('cvResult').value;
      window.callState[String(id)].callStage = el('cvStage').value;

      // write back basic fields for MVP
      const updates = {
        company: el('cvCompanyInput').value.trim() || c.company || '',
        inn: el('cvInn').value.trim() || c.inn || '',
        region: el('cvRegionInput').value.trim() || c.region || '',
        role: el('cvRole').value.trim() || c.role || '',
        email: el('cvEmail').value.trim() || c.email || '',
        site: el('cvSite').value.trim() || c.site || '',
        address: el('cvAddress').value.trim() || c.address || '',
        notes: el('cvNotes').value.trim() || '',
        stage: normalizeStage(el('cvStage').value)
      };
      
      // Обновляем локальные данные
      c.company = updates.company;
      c.inn = updates.inn;
      c.region = updates.region;
      c.role = updates.role;
      c.email = updates.email;
      c.site = updates.site;
      c.address = updates.address;
      c.notes = updates.notes;
      c.stage = updates.stage;

      // Сохраняем изменения на сервер
      try {
        await updateContactOnAPI(c.id, updates);
      } catch (error) {
        console.error('Ошибка сохранения контакта:', error);
        alert('Ошибка сохранения контакта на сервере. Изменения сохранены локально.');
      }

      // add history entry
      const now = new Date();
      const at = now.toLocaleDateString('ru-RU') + ' ' + now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
      const key = String(currentOpenId||'');
      if(!key || !window.callState[key]) return;
      window.callState[String(id)].history.push({type:'event', title:'Сохранено', text: (window.callState[key].result||'Результат звонка обновлён.'), at});
      renderTimeline();
    });
  }

  // Next contact (next in filtered list)
  const nextBtn = document.getElementById('nextContact');
  if(nextBtn){
    nextBtn.addEventListener('click', ()=>{
      const id = currentOpenId;
      const idx = filtered.findIndex(x=>String(x.id)===String(id));
      const next = filtered[idx+1] || filtered[0];
      if(next) openContact(next.id);
    });
  }

  // Fake call button
  const callBtn = document.getElementById('callBtn');
  if(callBtn){
    callBtn.addEventListener('click', ()=>{
      if(!currentOpenId) return;
      const id = currentOpenId;
      const now = new Date();
      const at = now.toLocaleDateString('ru-RU') + ' ' + now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
      const key = String(id||'');
      if(!key || !window.callState[key]) return;
      window.callState[String(id)].history.push({type:'event', title:'Звонок', text:'Начат звонок (демо).', at});
      renderTimeline();
    });
  }

  window.initDialerOnce = async function(){
    if(dialerInited) return;
    
    // Загружаем контакты с API, если еще не загружены
    if (!contactsLoaded) {
      try {
        const loadingIndicator = el('contactsBody');
        if (loadingIndicator) {
          loadingIndicator.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 40px;">Загрузка контактов...</td></tr>';
        }
        
        window.contactsData = await loadContactsFromAPI();
        
        // Нормализуем этапы контактов
        window.contactsData.forEach(c => { c.stage = normalizeStage(c.stage); });
        
        contactsLoaded = true;
        window.filtered = window.contactsData.slice();
      } catch (error) {
        console.error('Ошибка загрузки контактов:', error);
        const loadingIndicator = el('contactsBody');
        if (loadingIndicator) {
          loadingIndicator.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 40px; color: var(--danger);">Ошибка загрузки контактов. Проверьте подключение к серверу.</td></tr>';
        }
        window.contactsData = [];
        window.filtered = [];
      }
    }
    
    dialerInited = true;

    fillSelect(el('stageFilter'), Object.keys(stageLabels), 'Любой этап', true);
    fillSelect(el('responsibleFilter'), uniq(window.contactsData.map(c=>c.responsible)), 'Любой ответственный');
    fillSelect(el('tagFilter'), uniq(window.contactsData.flatMap(c=>c.tags||[])), 'Любой тег');

    ['stageFilter','tagFilter','responsibleFilter','hideCalledReal','onlyWithTasksReal','urgentOnlyReal'].forEach(id=>{
      el(id).addEventListener('change', applyFilters);
    });

    // Поиск (в фильтрах и в шапке) — единый источник
    let t=null;
    const syncSearch = (val)=>{
      const v = String(val||'');
      if(searchEl) searchEl.value = v;
      const top = document.getElementById('topSearchInput');
      if(top && top.value !== v) top.value = v;
    };

    if (searchEl) {
      searchEl.addEventListener('input', ()=>{
        clearTimeout(t);
        const v = searchEl.value;
        const top = document.getElementById('topSearchInput');
        if(top && top.value !== v) top.value = v;
        t=setTimeout(applyFilters, 250);
      });
    }

    (function(){
      const top = document.getElementById('topSearchInput');
      if(!top) return;
      top.addEventListener('input', ()=>{
        clearTimeout(t);
        const v = top.value;
        if(searchEl && searchEl.value !== v) searchEl.value = v;
        t=setTimeout(applyFilters, 250);
      });

      // Enter — если нашли точное совпадение, открыть карточку
      top.addEventListener('keydown', (e)=>{
        if(e.key !== 'Enter') return;
        const q = top.value.trim();
        if(!q) return;
        const normDigits = (s)=>String(s||'').replace(/\D/g,'');
        const qDigits = normDigits(q);
        const qLower = q.toLowerCase();

        // ищем точное совпадение: телефон (по цифрам) или ИНН, либо полное совпадение компании
        const exact = filtered.find(c=>{
          const ph = normDigits(c.phone);
          const inn = normDigits(c.inn);
          const comp = String(c.company||'').toLowerCase();
          return (qDigits && ph && ph.endsWith(qDigits)) || (qDigits && inn === qDigits) || (qLower && comp === qLower);
        });

        if(exact){
          openContact(exact.id);
        } else {
          // если после фильтрации остался 1 контакт — открыть его
          if(filtered.length === 1) openContact(filtered[0].id);
        }
      });
    })();

    const selectAllEl = el('selectAll');
    if (selectAllEl) {
      selectAllEl.addEventListener('change', ()=>{
        const checked = selectAllEl.checked;
        const startIdx = (currentPage - 1) * perPage;
        const slice = filtered.slice(startIdx, startIdx + perPage);
        slice.forEach(c=>{
          if(checked) selected.add(String(c.id)); else selected.delete(String(c.id));
        });
        renderTable();
      });
    }

    const perPageSel = el('perPageSelect');
    if (perPageSel) {
      perPageSel.addEventListener('change', ()=>{
        perPage = Number(perPageSel.value) || 20;
        window.currentPage = 1;
        renderTable();
        updatePagerButtons();
      });
      perPage = Number(perPageSel.value) || 20;
    }

    const firstPageEl = el('firstPage');
    const prevPageEl = el('prevPage');
    const nextPageEl = el('nextPage');
    const lastPageEl = el('lastPage');

    if (firstPageEl) firstPageEl.addEventListener('click', ()=>{ window.currentPage=1; renderTable(); updatePagerButtons(); });
    if (prevPageEl) prevPageEl.addEventListener('click', ()=>{
      currentPage = Math.max(1, currentPage-1);
      renderTable(); updatePagerButtons(); try{ renderPageNumbers(); }catch(e){}
    });
    if (nextPageEl) nextPageEl.addEventListener('click', ()=>{
      const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
      currentPage = Math.min(totalPages, currentPage+1);
      renderTable(); updatePagerButtons(); try{ renderPageNumbers(); }catch(e){}
    });
    if (lastPageEl) lastPageEl.addEventListener('click', ()=>{
      currentPage = Math.max(1, Math.ceil(filtered.length / perPage));
      renderTable(); updatePagerButtons();
    });

    const exportBtn = el('exportBtn');
    const exportMenu = el('exportMenu');

    function normalizeHeader(h){
      return String(h||'').trim().toLowerCase()
        .replace(/ё/g,'е')
        .replace(/\s+/g,' ')
        .replace(/[^\wа-я0-9 ]+/gi,'');
    }

    function contactsToRows(data){
      return data.map(c=>({
        name: c.name || '',
        company: c.company || '',
        phone: c.phone || '',
        inn: c.inn || '',
        stage: c.stage || '',
        tags: (c.tags||[]).join(', '),
        responsible: c.responsible || '',
        lastCall: c.lastCall || ''
      }));
    }

    function downloadBlob(blob, filename){
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(()=>{
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 0);
    }

    function toCSV(rows){
      const headers = ['name','company','phone','inn','stage','tags','responsible','lastCall'];
      const esc = (v)=>{
        const s = String(v ?? '');
        if(/[",\n\r;]/.test(s)) return '"' + s.replace(/"/g,'""') + '"';
        return s;
      };
      const lines = [];
      lines.push(headers.join(';'));
      rows.forEach(r=>{
        lines.push(headers.map(h=>esc(r[h])).join(';'));
      });
      return lines.join('\n');
    }

    function exportCSV(data, filename){
      const csv = toCSV(contactsToRows(data));
      const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
      downloadBlob(blob, filename);
    }

    function exportXLSX(data, filename){
      if(typeof XLSX === 'undefined'){
        alert('Для Excel нужен XLSX (SheetJS). Скрипт не загрузился.');
        return;
      }
      const rows = contactsToRows(data);
      const ws = XLSX.utils.json_to_sheet(rows, {header: Object.keys(rows[0] || {name:''})});
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
      const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
      const blob = new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      downloadBlob(blob, filename);
    }

    async function doExport(scope, fmt){
      try {
        // Показываем индикатор загрузки
        const exportBtn = el('exportBtn');
        const originalText = exportBtn?.innerHTML;
        if (exportBtn) {
          exportBtn.disabled = true;
          exportBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Экспорт...';
        }

        // Получаем текущие параметры фильтрации
        const stageFilter = el('stageFilter');
        const stage = stageFilter?.value || '';
        const searchValue = (searchEl?.value || '').trim();
        
        // Формируем URL для экспорта
        const params = new URLSearchParams();
        // Добавляем параметры только если они не пустые и scope === 'filtered'
        if (scope === 'filtered') {
          if (stage && stage.trim() !== '') {
            params.append('stage', stage.trim());
          }
          if (searchValue && searchValue !== '') {
            params.append('search', searchValue);
          }
        }
        
        const url = `${API_BASE_URL}/api/contacts/export${params.toString() ? '?' + params.toString() : ''}`;
        
        console.log('Экспорт: запрос к URL:', url);
        
        // Отправляем запрос на экспорт
        const response = await fetch(url);
        
        if (!response.ok) {
          let errorText = '';
          try {
            const errorData = await response.json();
            errorText = JSON.stringify(errorData, null, 2);
          } catch {
            errorText = await response.text();
          }
          console.error('Ошибка экспорта:', response.status, errorText);
          throw new Error(`Ошибка экспорта: ${response.status} ${errorText}`);
        }
        
        // Получаем файл как blob
        const blob = await response.blob();
        const stamp = new Date().toISOString().slice(0,10);
        const base = (scope==='all') ? `contacts_all_${stamp}` : `contacts_filtered_${stamp}`;
        const filename = base + '.xlsx';
        
        // Скачиваем файл
        downloadBlob(blob, filename);
        
        // Восстанавливаем кнопку
        if (exportBtn) {
          exportBtn.disabled = false;
          exportBtn.innerHTML = originalText;
        }
        
      } catch (error) {
        console.error('Ошибка экспорта:', error);
        alert('Ошибка экспорта: ' + error.message);
        
        // Восстанавливаем кнопку
        const exportBtn = el('exportBtn');
        if (exportBtn) {
          exportBtn.disabled = false;
          exportBtn.innerHTML = '<i class="fas fa-file-export"></i> Экспорт';
        }
      }
    }

    if (exportBtn && exportMenu) {
      exportBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        exportMenu.classList.toggle('show');
      });

      document.addEventListener('click', (e)=>{
        if(exportMenu.classList.contains('show') && !exportMenu.contains(e.target) && e.target!==exportBtn){
          exportMenu.classList.remove('show');
        }
      });

      exportMenu.addEventListener('click', async (e)=>{
        const item = e.target.closest('.dropdown-item');
        if(!item) return;
        exportMenu.classList.remove('show');
        await doExport(item.dataset.export, item.dataset.format || 'csv');
      });
    }

    // --- Upload CSV/XLSX ---
    const uploadBtn = el('uploadBtn');
    const uploadInput = el('uploadInput');

    if (uploadBtn && uploadInput) {
      uploadBtn.addEventListener('click', ()=>{
        uploadInput.value = '';
        uploadInput.click();
      });
    }

    function parseDelimited(text){
      const lines = text.replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n').filter(l=>l.trim().length);
      if(lines.length === 0) return [];
      const first = lines[0];
      const delim = (first.split(';').length > first.split(',').length) ? ';' : ',';

      const parseLine = (line)=>{
        const out = [];
        let cur = '';
        let inQ = false;
        for(let i=0;i<line.length;i++){
          const ch = line[i];
          if(ch === '"'){
            if(inQ && line[i+1] === '"'){ cur += '"'; i++; }
            else inQ = !inQ;
          } else if(ch === delim && !inQ){
            out.push(cur);
            cur = '';
          } else {
            cur += ch;
          }
        }
        out.push(cur);
        return out.map(v=>String(v).trim());
      };

      const headers = parseLine(lines[0]).map(normalizeHeader);
      const rows = [];
      for(let i=1;i<lines.length;i++){
        const cols = parseLine(lines[i]);
        const obj = {};
        headers.forEach((h, idx)=>{ obj[h] = cols[idx] ?? ''; });
        rows.push(obj);
      }
      return rows;
    }

    function mapRowToContact(r){
      // поддержка разных названий колонок (рус/англ)
      const get = (...keys)=>{
        for(const k of keys){
          const kk = normalizeHeader(k);
          if(kk in r) return r[kk];
        }
        return '';
      };

      const name = get('name','имя','фио','контакт');
      const company = get('company','компания','организация');
      const phone = get('phone','телефон','моб','номер');
      const inn = get('inn','инн');
      const stage = get('stage','этап');
      const tagsRaw = get('tags','теги','тег');
      const responsible = get('responsible','ответственный','менеджер');
      const lastCall = get('lastCall','последний звонок','последний контакт','дата');

      const tags = String(tagsRaw||'')
        .split(/[,;]/)
        .map(t=>t.trim())
        .filter(Boolean);

      return {
        name: String(name||'').trim(),
        company: String(company||'').trim(),
        phone: String(phone||'').trim(),
        inn: String(inn||'').trim(),
        stage: stage,
        tags,
        responsible: String(responsible||'').trim(),
        lastCall: String(lastCall||'').trim() || '—'
      };
    }

    function refreshFilterOptions(){
      const keep = {
        stage: el('stageFilter').value,
        tag: el('tagFilter').value,
        resp: el('responsibleFilter').value
      };
      fillSelect(el('stageFilter'), Object.keys(stageLabels), 'Любой этап', true);
      fillSelect(el('responsibleFilter'), uniq(window.contactsData.map(c=>c.responsible)), 'Любой ответственный');
      fillSelect(el('tagFilter'), uniq(window.contactsData.flatMap(c=>c.tags||[])), 'Любой тег');

      if(keep.stage) el('stageFilter').value = keep.stage;
      if(keep.tag) el('tagFilter').value = keep.tag;
      if(keep.resp) el('responsibleFilter').value = keep.resp;
    }

    // === ФУНКЦИИ МАППИНГА ПОЛЕЙ ===
    window.showMappingModal = function(headers, previewRows) {
      const previewHtml = `
        <table class="contacts-table" style="font-size: 13px;">
          <thead>
            <tr>${headers.map(h => `<th style="white-space: nowrap;">${escapeHtml(h || 'Колонка')}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${previewRows.map(row => 
              `<tr>${headers.map((_, i) => `<td>${escapeHtml(row[i] || '—')}</td>`).join('')}</tr>`
            ).join('')}
          </tbody>
        </table>
      `;
      document.getElementById('mappingPreview').innerHTML = previewHtml;

      const fieldOptions = [
        {value: '', label: '— Не импортировать —'},
        {value: 'name', label: 'Имя контакта'},
        {value: 'company', label: 'Компания'},
        {value: 'phone', label: 'Телефон'},
        {value: 'inn', label: 'ИНН'},
        {value: 'email', label: 'Email'},
        {value: 'tags', label: 'Теги'},
        {value: 'responsible', label: 'Ответственный'},
        {value: 'stage', label: 'Этап'},
        {value: 'notes', label: 'Заметки'}
      ];

      const autoMap = (header) => {
        const h = String(header || '').toLowerCase().trim();
        if(h.includes('имя') || h.includes('name') || h.includes('контакт') || h.includes('фио')) return 'name';
        if(h.includes('компан') || h.includes('company') || h.includes('организ')) return 'company';
        if(h.includes('телефон') || h.includes('phone') || h.includes('тел')) return 'phone';
        if(h.includes('инн') || h.includes('inn')) return 'inn';
        if(h.includes('email') || h.includes('почта') || h.includes('mail') || h.includes('e-mail')) return 'email';
        if(h.includes('тег') || h.includes('tag')) return 'tags';
        if(h.includes('ответств') || h.includes('responsible') || h.includes('manager') || h.includes('менедж')) return 'responsible';
        if(h.includes('этап') || h.includes('stage') || h.includes('статус')) return 'stage';
        if(h.includes('заметк') || h.includes('комментар') || h.includes('notes') || h.includes('примеч')) return 'notes';
        return '';
      };

      const selectsHtml = headers.map((header, idx) => {
        const autoValue = autoMap(header);
        return `
          <div>
            <label class="field-label">${escapeHtml(header || 'Колонка ' + (idx+1))}</label>
            <select class="field mapping-select" data-col-index="${idx}">
              ${fieldOptions.map(opt => 
                `<option value="${escapeHtml(opt.value)}" ${opt.value === autoValue ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`
              ).join('')}
            </select>
          </div>
        `;
      }).join('');

      document.getElementById('mappingSelects').innerHTML = selectsHtml;
      document.getElementById('importMappingModal').classList.add('show');
    };

    window.applyMappingAndImport = async function() {
      try {
        const selects = document.querySelectorAll('.mapping-select');
        const mapping = {};

        selects.forEach(select => {
          const colIndex = parseInt(select.dataset.colIndex);
          const fieldName = select.value;
          if(fieldName) mapping[colIndex] = fieldName;
        });

        // Проверяем, что есть хотя бы одно обязательное поле
        const hasRequiredField = Object.values(mapping).some(field => 
          ['name', 'phone', 'company'].includes(field)
        );
        
        if (!hasRequiredField) {
          alert('Необходимо сопоставить хотя бы одно из полей: Имя, Телефон или Компания');
          return;
        }

        // Преобразуем данные согласно маппингу
        const mappedContacts = tempImportData.map(row => {
          const contact = {};
          Object.keys(mapping).forEach(colIdx => {
            const field = mapping[colIdx];
            const value = row[colIdx];
            if(value) contact[field] = String(value).trim();
          });
          return contact;
        }).filter(c => c.name || c.phone || c.company);

        if (mappedContacts.length === 0) {
          alert('Нет данных для импорта. Убедитесь, что сопоставлены правильные колонки.');
          return;
        }

        // Создаем новый Excel файл с правильными заголовками
        const newHeaders = ['name', 'company', 'phone', 'inn', 'email', 'tags', 'responsible', 'stage', 'notes'];
        const newRows = mappedContacts.map(contact => {
          return newHeaders.map(header => {
            const value = contact[header] || '';
            // Обрабатываем теги как строку
            if (header === 'tags' && Array.isArray(contact[header])) {
              return contact[header].join(', ');
            }
            return value;
          });
        });

        // Создаем новый workbook
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet([newHeaders, ...newRows]);
        XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
        
        // Конвертируем в blob
        const wbout = XLSX.write(wb, {bookType:'xlsx', type:'array'});
        const blob = new Blob([wbout], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
        
        // Создаем файл из blob
        const mappedFile = new File([blob], tempImportFile?.name || 'mapped_contacts.xlsx', {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });

        // Закрываем модальное окно
        document.getElementById('importMappingModal').classList.remove('show');

        // Показываем индикатор загрузки
        const uploadBtn = el('uploadBtn');
        const originalText = uploadBtn?.innerHTML;
        if (uploadBtn) {
          uploadBtn.disabled = true;
          uploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Загрузка...';
        }

        // Отправляем преобразованный файл на сервер
        try {
          const formData = new FormData();
          formData.append('file', mappedFile);

          console.log('📤 Отправка файла на API:', `${API_BASE_URL}/api/contacts/import`);
          const response = await fetch(`${API_BASE_URL}/api/contacts/import`, {
            method: 'POST',
            body: formData
          });

          if (!response.ok) {
            let errorMessage = `Ошибка загрузки: ${response.status}`;
            try {
              const errorData = await response.json();
              errorMessage = errorData.detail || errorMessage;
            } catch {
              const errorText = await response.text();
              errorMessage = errorText || errorMessage;
            }
            throw new Error(errorMessage);
          }

          const result = await response.json();
          
          // Очищаем поле ввода
          const uploadInput = el('uploadInput');
          if (uploadInput) uploadInput.value = '';
          
          // Показываем результат
          if (result.success) {
            alert(`✅ ${result.message}\nСоздано: ${result.created}\nПропущено: ${result.skipped}${result.errors ? '\n\nОшибки:\n' + result.errors.join('\n') : ''}`);
            
            // Перезагружаем список контактов с сервера
            try {
              window.contactsData = await loadContactsFromAPI();
              window.contactsData.forEach(c => { c.stage = normalizeStage(c.stage); });
              window.filtered = window.contactsData.slice();
              refreshFilterOptions();
              applyFilters();
              try{ renderPageNumbers(); } catch(e){}
            } catch (error) {
              console.error('Ошибка перезагрузки контактов после импорта:', error);
              // В случае ошибки перезагружаем страницу
              window.location.reload();
            }
          } else {
            alert('Ошибка импорта: ' + (result.message || 'Неизвестная ошибка'));
          }

          // Восстанавливаем кнопку
          if (uploadBtn) {
            uploadBtn.disabled = false;
            uploadBtn.innerHTML = originalText;
          }

        } catch (error) {
          console.error('Ошибка загрузки файла:', error);
          alert('Ошибка загрузки файла: ' + error.message);
          
          // Восстанавливаем кнопку
          if (uploadBtn) {
            uploadBtn.disabled = false;
            uploadBtn.innerHTML = originalText || '<i class="fas fa-upload"></i> Загрузить';
          }
        }

        // Очищаем временные данные
        tempImportData = [];
        tempImportHeaders = [];
        tempImportFile = null;
      } catch(err) {
        console.error('Ошибка импорта:', err);
        alert('Ошибка: ' + err.message);
      }
    };

    async function ingestContacts(list){
      // Импорт теперь происходит через API, поэтому эта функция больше не используется напрямую
      // Но оставляем для совместимости с существующим кодом
      // После импорта через API нужно перезагрузить контакты
      try {
        window.contactsData = await loadContactsFromAPI();
        window.contactsData.forEach(c => { c.stage = normalizeStage(c.stage); });
        window.filtered = window.contactsData.slice();
        refreshFilterOptions();
        applyFilters();
        try{ renderPageNumbers(); } catch(e){}
      } catch (error) {
        console.error('Ошибка перезагрузки контактов после импорта:', error);
      }
    }

    if (uploadInput) {
      uploadInput.addEventListener('change', async function(e){
        console.log('🔄 Обработчик загрузки файла вызван (с маппингом колонок)');
        const file = e.target.files[0];
        if(!file) return;

        // Проверка типа файла для безопасности
        const allowedTypes = ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv', 'application/csv'];
        const allowedExtensions = ['.xls', '.xlsx', '.csv'];
        const fileName = file.name.toLowerCase();
        const fileExtension = fileName.substring(fileName.lastIndexOf('.'));
        
        if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
          alert('Неподдерживаемый тип файла. Разрешены только файлы Excel (.xls, .xlsx) и CSV (.csv)');
          e.target.value = '';
          return;
        }

        // Проверка размера файла (максимум 10 МБ)
        const maxSize = 10 * 1024 * 1024; // 10 МБ
        if (file.size > maxSize) {
          alert('Файл слишком большой. Максимальный размер: 10 МБ');
          e.target.value = '';
          return;
        }

        // Читаем файл и показываем модальное окно маппинга
        try {
          const reader = new FileReader();
          reader.onload = function(ev){
            try {
              const data = new Uint8Array(ev.target.result);
              const workbook = XLSX.read(data, {type:'array'});
              const sheet = workbook.Sheets[workbook.SheetNames[0]];
              const rows = XLSX.utils.sheet_to_json(sheet, {header:1, defval:''});

              if(!rows || rows.length < 2){
                alert('Файл пустой или содержит меньше 2 строк');
                e.target.value = '';
                return;
              }

              // Сохраняем данные для последующей обработки
              tempImportHeaders = rows[0];
              tempImportData = rows.slice(1);
              tempImportFile = file; // Сохраняем файл для последующей отправки
              
              // Показываем модальное окно маппинга
              window.showMappingModal(tempImportHeaders, tempImportData.slice(0, 3));
            } catch(err) {
              // Если не Excel, пробуем как CSV
              try {
                const text = new TextDecoder('utf-8').decode(ev.target.result);
                const lines = text.replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n').filter(l=>l.trim().length);
                if(lines.length < 2){
                  alert('Файл пустой или содержит меньше 2 строк');
                  e.target.value = '';
                  return;
                }
                
                const first = lines[0];
                const delim = (first.split(';').length > first.split(',').length) ? ';' : ',';
                const parseLine = (line)=>{
                  const out = [];
                  let cur = '';
                  let inQ = false;
                  for(let i=0;i<line.length;i++){
                    const ch = line[i];
                    if(ch === '"'){
                      if(inQ && line[i+1] === '"'){ cur += '"'; i++; }
                      else inQ = !inQ;
                    } else if(ch === delim && !inQ){
                      out.push(cur);
                      cur = '';
                    } else {
                      cur += ch;
                    }
                  }
                  out.push(cur);
                  return out.map(v=>String(v).trim());
                };
                
                tempImportHeaders = parseLine(lines[0]);
                tempImportData = lines.slice(1).map(parseLine);
                tempImportFile = file;
                
                window.showMappingModal(tempImportHeaders, tempImportData.slice(0, 3));
              } catch(csvErr) {
                alert('Ошибка чтения файла: ' + err.message);
                e.target.value = '';
              }
            }
          };
          reader.readAsArrayBuffer(file);
        } catch (error) {
          console.error('Ошибка чтения файла:', error);
          alert('Ошибка чтения файла: ' + error.message);
          e.target.value = '';
        }
      });
    }

    const modalCloseBtn = el('modalClose');
    if (modalCloseBtn && modal) {
      modalCloseBtn.addEventListener('click', closeModal);
      const backdrop = modal.querySelector('.modal-backdrop');
      if (backdrop) backdrop.addEventListener('click', closeModal);
    }
    document.addEventListener('keydown', (e)=>{
      if(e.key==='Escape' && modal && modal.classList.contains('show')) closeModal();
    });

    const saveCommentBtn = el('saveComment');
    if (saveCommentBtn) {
      saveCommentBtn.addEventListener('click', async ()=>{
        if(currentOpenId==null) return;
        const c = window.contactsData.find(x=>String(x.id)===String(currentOpenId));
        if(!c) return;
        const comment = el('modalComment').value.trim();
        c.comment = comment;
        
        // Сохраняем комментарий на сервер
        try {
          await updateContactOnAPI(c.id, { comment: comment });
          alert('Комментарий сохранён');
        } catch (error) {
          console.error('Ошибка сохранения комментария:', error);
          alert('Ошибка сохранения комментария на сервере');
        }
      });
    }
    const nextContactBtn = el('nextContact');
    if (nextContactBtn) {
      nextContactBtn.addEventListener('click', openNext);
    }

    // Task modal open/close/save
    const taskModal = document.getElementById('taskModal');
    const taskOpen = document.getElementById('taskBtn');
    const closeTask = ()=>{ if(taskModal) taskModal.classList.remove('show'); };
    if(taskOpen && taskModal){
      taskOpen.addEventListener('click', ()=>{
        if(!currentOpenId) return;
        taskModal.classList.add('show');
        taskModal.setAttribute('aria-hidden','false');
        const d = new Date();
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth()+1).padStart(2,'0');
        const dd = String(d.getDate()).padStart(2,'0');
        document.getElementById('taskDate').value = `${yyyy}-${mm}-${dd}`;
        document.getElementById('taskTime').value = '10:00';
        document.getElementById('taskText').value = '';
      });
    }
    ['taskClose','taskCancel'].forEach(id=>{
      const b = document.getElementById(id);
      if(b) b.addEventListener('click', closeTask);
    });
    if(taskModal){
      taskModal.querySelectorAll('[data-close="1"]').forEach(elm=>elm.addEventListener('click', closeTask));
    }
    const taskSave = document.getElementById('taskSave');
    if(taskSave){
      taskSave.addEventListener('click', ()=>{
        const id = currentOpenId;
        if(!id) return;
        const date = document.getElementById('taskDate').value;
        const time = document.getElementById('taskTime').value;
        const text = document.getElementById('taskText').value.trim() || 'Задача без описания';
        window.callState[String(id)].tasks.push({date,time,text});
        window.callState[String(id)].history.push({type:'primary', title:'Задача поставлена', text, at: `${date} ${time}`});
        renderTimeline();
        closeTask();
      });
    }

    applyFilters();
  };


  // --- CONTACTS PAGE (independent from dialer DOM) ---
  (function(){
    let contactsInited = false;

    const cState = {
      q: '',
      stage: '',
      tag: '',
      responsible: '',
      hideCalled: false,
      onlyWithTasks: false,
      urgentOnly: false,
      page: 1,
      perPage: 20,
    };

    const cSelected = new Set();

    function elc(id){ return document.getElementById(id); }

    function getContactsBase(){
      // Use same data store as dialer (architecture preserved), but render separately
      return Array.isArray(window.contactsData) ? window.contactsData : [];
    }

    function normPhone(p){
      const d = String(p||'').replace(/\D+/g,'');
      if(!d) return '';
      // last 10 digits usually enough for RU, but keep 11 if starts with 7/8
      if(d.length > 11) return d.slice(-11);
      return d;
    }
    function normInn(v){
      return String(v||'').replace(/\D+/g,'');
    }

    function uniqc(arr){
      return Array.from(new Set(arr.filter(Boolean)));
    }

    function stageText(stage){
      // fall back to stageLabels if it exists
      try{
        if(typeof stageLabels === 'object' && stageLabels && stageLabels[stage] && stageLabels[stage].text){
          return stageLabels[stage].text;
        }
      }catch(_){}
      const map = {
        new: 'Новые',
        called: 'Прозвонен',
        kp: 'КП',
        kp_sent: 'Отправлено КП',
        order: 'Заказ',
        lpr_found: 'Выявлен ЛПР',
        callback: 'Перезвон',
        noanswer: 'Не дозвонился',
        bad_number: 'Некорректный номер'
      };
      return map[stage] || (stage || '—');
    }

    function hasTasks(c){
      // Compatibility: dialer uses tasks in different shapes; treat any truthy tasks/nextTask as having tasks
      return !!(c && (c.tasks && c.tasks.length) || c.nextTask || c.taskDate || c.taskAt);
    }
    function isUrgent(c){
      return !!(c && (c.urgent === true || c.isUrgent === true));
    }

    function applyContactsFilters(){
      const base = getContactsBase();
      const q = (cState.q||'').trim().toLowerCase();

      let list = base.slice();

      if(cState.stage) list = list.filter(c => String(c.stage||'') === cState.stage);
      if(cState.tag) list = list.filter(c => Array.isArray(c.tags) && c.tags.includes(cState.tag));
      if(cState.responsible) list = list.filter(c => String(c.responsible||'') === cState.responsible);
      if(cState.hideCalled) list = list.filter(c => String(c.stage||'') !== 'called');
      if(cState.onlyWithTasks) list = list.filter(c => hasTasks(c));
      if(cState.urgentOnly) list = list.filter(c => isUrgent(c));

      if(q){
        list = list.filter(c=>{
          const hay = [
            c.name, c.company, c.phone, c.inn,
            (Array.isArray(c.tags)? c.tags.join(' '):''),
            c.responsible
          ].join(' ').toLowerCase();
          return hay.includes(q);
        });
      }

      // Pagination
      const perPage = Math.max(1, Number(cState.perPage)||20);
      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / perPage));
      if(cState.page > totalPages) cState.page = totalPages;
      if(cState.page < 1) cState.page = 1;

      const start = (cState.page-1)*perPage;
      const pageItems = list.slice(start, start+perPage);
      // Meta: shown on current page
      const shownEl = elc('contactsShownCount');
      if(shownEl) shownEl.textContent = String(pageItems.length);

      renderContactsTable(pageItems, total, totalPages);
      renderContactsPager(totalPages);
      renderContactsMeta(total, totalPages);
      syncContactsSelectAllCheckbox();
    }

    function renderContactsMeta(total, totalPages){
      // Total after filters
      const totalEl = elc('contactsTotalCount');
      if(totalEl) totalEl.textContent = String(total);

      // Shown is set in applyContactsFilters(); keep safe fallback
      const shownEl = elc('contactsShownCount');
      if(shownEl && (shownEl.textContent==='' || shownEl.textContent===null)) shownEl.textContent = '0';

      // Bulk button state
      const bulkBtn = elc('contactsBulkBtn');
      if(bulkBtn){
        bulkBtn.disabled = (cSelected.size===0);
      }

      // Pagination arrows
      const prev = elc('contactsPrevPage');
      const next = elc('contactsNextPage');
      if(prev) prev.disabled = cState.page <= 1;
      if(next) next.disabled = cState.page >= totalPages;
    }

    function escapeHtmlContacts(s){
      return String(s ?? '').replace(/[&<>"']/g, (m)=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    function renderContactsTable(items, total, totalPages){
      const tbody = elc('contactsTableBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      if(!items.length){
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="9" class="muted" style="padding:16px;">Ничего не найдено.</td>`;
        tbody.appendChild(tr);
        return;
      }

      for(const c of items){
        const tr = document.createElement('tr');
        const id = c.id;
        const checked = cSelected.has(id);
        const tags = Array.isArray(c.tags) ? c.tags : [];
        tr.innerHTML = `
          <td><input type="checkbox" class="contactsRowCheck" data-id="${id}" ${checked?'checked':''}></td>
          <td class="contact-name-cell">${escapeHtmlContacts(c.name || '—')}</td>
          <td>${escapeHtmlContacts(c.company || '—')}</td>
          <td>${escapeHtmlContacts(c.phone || '—')}</td>
          <td>${escapeHtmlContacts(c.inn || '—')}</td>
          <td>${escapeHtmlContacts(stageText(c.stage))}</td>
          <td>${escapeHtmlContacts(tags.join(', '))}</td>
          <td>${escapeHtmlContacts(c.responsible || '—')}</td>
          <td>${escapeHtmlContacts(c.lastCall || '—')}</td>
        `;
        tbody.appendChild(tr);
      }

      // bind row checkboxes (delegation safe)
      tbody.querySelectorAll('.contactsRowCheck').forEach(ch=>{
        ch.addEventListener('change', ()=>{
          const id = Number(ch.dataset.id);
          if(ch.checked) cSelected.add(id);
          else cSelected.delete(id);
          renderContactsMeta(total, totalPages);
          syncContactsSelectAllCheckbox();
        });
      });

      // row click opens existing contact modal (same UX component)
      tbody.querySelectorAll('tr').forEach(tr=>{
        tr.addEventListener('dblclick', ()=>{
          const chk = tr.querySelector('.contactsRowCheck');
          if(!chk) return;
          const id = Number(chk.dataset.id);
          if(typeof window.openContactModal === 'function') window.openContactModal(id);
          else if(typeof window.openContact === 'function') window.openContact(id);
          // else: no-op
        });
      });
    }

    function renderContactsPager(totalPages){
      const wrap = elc('contactsPageNumbers');
      if (!wrap) return;
      wrap.innerHTML = '';

      const makeBtn = (p, label, active=false)=>{
        const b = document.createElement('button');
        b.className = 'btn btn-secondary btn-small';
        if(active) b.classList.add('btn-primary');
        b.textContent = label;
        b.addEventListener('click', ()=>{
          cState.page = p;
          applyContactsFilters();
        });
        return b;
      };

      // compact pager: show up to 7 buttons
      const cur = cState.page;
      const pages = [];
      const push = (p)=>{ if(p>=1 && p<=totalPages && !pages.includes(p)) pages.push(p); };

      push(1); push(2);
      push(cur-1); push(cur); push(cur+1);
      push(totalPages-1); push(totalPages);

      pages.sort((a,b)=>a-b);

      let prev = 0;
      for(const p of pages){
        if(prev && p - prev > 1){
          const dot = document.createElement('span');
          dot.className = 'muted';
          dot.style.padding = '0 6px';
          dot.textContent = '…';
          wrap.appendChild(dot);
        }
        wrap.appendChild(makeBtn(p, String(p), p===cur));
        prev = p;
      }
    }

    function syncContactsSelectAllCheckbox(){
      const selAll = elc('contactsSelectAll');
      if (!selAll) return;
      const base = getContactsBase();
      const q = (cState.q||'').trim().toLowerCase();

      // determine current page item ids
      const perPage = Math.max(1, Number(cState.perPage)||20);
      let list = base.slice();

      if(cState.stage) list = list.filter(c => String(c.stage||'') === cState.stage);
      if(cState.tag) list = list.filter(c => Array.isArray(c.tags) && c.tags.includes(cState.tag));
      if(cState.responsible) list = list.filter(c => String(c.responsible||'') === cState.responsible);
      if(cState.hideCalled) list = list.filter(c => String(c.stage||'') !== 'called');
      if(cState.onlyWithTasks) list = list.filter(c => hasTasks(c));
      if(cState.urgentOnly) list = list.filter(c => isUrgent(c));
      if(q){
        list = list.filter(c=>{
          const hay = [
            c.name, c.company, c.phone, c.inn,
            (Array.isArray(c.tags)? c.tags.join(' '):''),
            c.responsible
          ].join(' ').toLowerCase();
          return hay.includes(q);
        });
      }
      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / perPage));
      const page = Math.min(Math.max(1, cState.page), totalPages);
      const start = (page-1)*perPage;
      const pageItems = list.slice(start, start+perPage);

      if(!pageItems.length){
        selAll.checked = false;
        selAll.indeterminate = false;
        return;
      }

      const checkedCount = pageItems.filter(c=>cSelected.has(c.id)).length;
      selAll.checked = checkedCount === pageItems.length;
      selAll.indeterminate = checkedCount > 0 && checkedCount < pageItems.length;
    }

    function openModalContacts(id){
      const m = elc(id);
      if(!m) return;
      m.classList.add('show');
      m.setAttribute('aria-hidden','false');
    }
    function closeModalContacts(id){
      const m = elc(id);
      if(!m) return;
      m.classList.remove('show');
      m.setAttribute('aria-hidden','true');
    }

    function buildContactsFilters(){
      const base = getContactsBase();

      // Stage
      const stageSel = elc('contactsStageFilter');
      const stages = uniqc(base.map(c=>c.stage)).sort();
      if (stageSel) {
        stageSel.innerHTML = `<option value="">Все</option>` + stages.map(s=>`<option value="${escapeHtmlContacts(s)}">${escapeHtmlContacts(stageText(s))}</option>`).join('');
      }

      // Tags
      const tagSel = elc('contactsTagFilter');
      const allTags = [];
      base.forEach(c=>{ if(Array.isArray(c.tags)) c.tags.forEach(t=>allTags.push(t)); });
      const tags = uniqc(allTags).sort((a,b)=>String(a).localeCompare(String(b), 'ru'));
      if (tagSel) {
        tagSel.innerHTML = `<option value="">Все</option>` + tags.map(t=>`<option value="${escapeHtmlContacts(t)}">${escapeHtmlContacts(t)}</option>`).join('');
      }

      // Responsible
      const respSel = elc('contactsResponsibleFilter');
      const resps = uniqc(base.map(c=>c.responsible)).sort((a,b)=>String(a).localeCompare(String(b), 'ru'));
      if (respSel) {
        respSel.innerHTML = `<option value="">Все</option>` + resps.map(r=>`<option value="${escapeHtmlContacts(r)}">${escapeHtmlContacts(r)}</option>`).join('');
      }
    }

    // Dropdown helper (reuse existing styles)
    function toggleDropdown(btnId, menuId){
      const btn = elc(btnId);
      const menu = elc(menuId);
      if(!btn || !menu) return;

      const isOpen = menu.classList.contains('show');
      // close all other dropdown-menus
      document.querySelectorAll('.dropdown-menu.show').forEach(x=>x.classList.remove('show'));
      if(!isOpen) menu.classList.add('show');
    }

    function bindDropdownClose(){
      document.addEventListener('click', (e)=>{
        const inside = e.target.closest('.dropdown');
        if(!inside){
          document.querySelectorAll('.dropdown-menu.show').forEach(x=>x.classList.remove('show'));
        }
      });
    }

    function runBulkAction(kind){
      const count = cSelected.size;
      if(!count){
        alert('Выберите контакты (чекбоксы слева).');
        return;
      }

      elc('contactsBulkSub').textContent = `Выбрано: ${count}`;

      const fieldWrap = elc('contactsBulkFieldWrap');
      const title = elc('contactsBulkFormTitle');
      const hint = elc('contactsBulkFormHint');
      const applyBtn = elc('contactsBulkApply');

      fieldWrap.innerHTML = '';
      applyBtn.textContent = (kind === 'delete') ? 'Удалить' : 'Применить';

      if(kind === 'stage'){
        title.textContent = 'Изменить этап';
        hint.textContent = 'Этап будет изменён у всех выбранных контактов.';
        const base = getContactsBase();
        const stages = uniqc(base.map(c=>c.stage)).sort();
        const sel = document.createElement('select');
        sel.className = 'field';
        sel.id = 'contactsBulkStageValue';
        sel.innerHTML = stages.map(s=>`<option value="${escapeHtmlContacts(s)}">${escapeHtmlContacts(stageText(s))}</option>`).join('');
        fieldWrap.appendChild(sel);
      }else if(kind === 'tag'){
        title.textContent = 'Добавить тег';
        hint.textContent = 'Тег добавится к существующим тегам (без дублей).';
        const inp = document.createElement('input');
        inp.className = 'field';
        inp.id = 'contactsBulkTagValue';
        inp.placeholder = 'Например: Проверка СРО март 2026';
        fieldWrap.appendChild(inp);
      }else if(kind === 'responsible'){
        title.textContent = 'Назначить ответственного';
        hint.textContent = 'Ответственный будет заменён у всех выбранных.';
        const base = getContactsBase();
        const resps = uniqc(base.map(c=>c.responsible)).sort((a,b)=>String(a).localeCompare(String(b),'ru'));
        const sel = document.createElement('select');
        sel.className = 'field';
        sel.id = 'contactsBulkRespValue';
        sel.innerHTML = resps.map(r=>`<option value="${escapeHtmlContacts(r)}">${escapeHtmlContacts(r)}</option>`).join('');
        fieldWrap.appendChild(sel);
      }else if(kind === 'delete'){
        title.textContent = 'Удалить выбранные';
        hint.textContent = 'Действие необратимо. Контакты будут удалены из базы.';
        const p = document.createElement('div');
        p.className = 'muted';
        p.style.marginTop = '6px';
        p.textContent = `Удалить контактов: ${count}`;
        fieldWrap.appendChild(p);
      }

      openModalContacts('contactsBulkModal');

      // apply handler (one-shot)
      const apply = async ()=>{
        const base = getContactsBase();
        const ids = new Set(Array.from(cSelected));

        try {
          if(kind === 'stage'){
            const v = elc('contactsBulkStageValue').value;
            const normalizedStage = normalizeStage(v);
            
            // Обновляем на сервере
            const updatePromises = Array.from(ids).map(id => {
              const c = base.find(x => x.id === id);
              if (c) {
                return updateContactOnAPI(id, { stage: normalizedStage });
              }
            });
            await Promise.all(updatePromises);
            
            // Обновляем локально
            base.forEach(c=>{ if(ids.has(c.id)) c.stage = normalizedStage; });
          }else if(kind === 'tag'){
            const t = (elc('contactsBulkTagValue').value || '').trim();
            if(!t){ alert('Введите тег.'); return; }
            
            // Обновляем на сервере
            const updatePromises = Array.from(ids).map(id => {
              const c = base.find(x => x.id === id);
              if (c) {
                const currentTags = Array.isArray(c.tags) ? c.tags : [];
                const newTags = currentTags.includes(t) ? currentTags : [...currentTags, t];
                return updateContactOnAPI(id, { tags: newTags });
              }
            });
            await Promise.all(updatePromises);
            
            // Обновляем локально
            base.forEach(c=>{
              if(!ids.has(c.id)) return;
              if(!Array.isArray(c.tags)) c.tags = [];
              if(!c.tags.includes(t)) c.tags.push(t);
            });
          }else if(kind === 'responsible'){
            const r = elc('contactsBulkRespValue').value;
            
            // Примечание: для обновления ответственного нужен responsible_id, а не имя
            // Пока обновляем только локально, так как у нас нет маппинга имени на ID
            // TODO: добавить API для получения списка ответственных или маппинг имени на ID
            base.forEach(c=>{ if(ids.has(c.id)) c.responsible = r; });
            
            alert('Изменение ответственного сохранено локально. Для полной синхронизации нужен API для маппинга имени на ID.');
          }else if(kind === 'delete'){
            if(!confirm(`Удалить ${ids.size} контактов?`)) return;
            
            // Удаляем на сервере (если эндпоинт доступен)
            try {
              const deletePromises = Array.from(ids).map(id => deleteContactOnAPI(id));
              await Promise.all(deletePromises);
            } catch (error) {
              console.warn('Эндпоинт удаления недоступен, удаляем только локально:', error);
              // Продолжаем удаление локально даже если API недоступен
            }
            
            // Обновляем локально
            window.contactsData = base.filter(c=>!ids.has(c.id));
            cSelected.clear();
          }

          // rebuild filters (tags/resps could change) and rerender
          buildContactsFilters();
          applyContactsFilters();
          closeModalContacts('contactsBulkModal');
        } catch (error) {
          console.error('Ошибка выполнения массового действия:', error);
          alert('Ошибка сохранения изменений на сервере. Проверьте консоль для деталей.');
        }

        // detach handler
        elc('contactsBulkApply').removeEventListener('click', apply);
      };

      elc('contactsBulkApply').addEventListener('click', apply);
    }

    function buildDuplicates(){
      const base = Array.isArray(window.contacts) ? window.contacts : [];
      const list = elc('contactsDuplicatesList');
      const empty = elc('contactsDuplicatesEmpty');
      const sub = elc('contactsDuplicatesSub');
      list.innerHTML = '';
      if(empty) empty.style.display = 'none';

      // Helpers
      const normPhone = (p)=>{
        if(!p) return '';
        const d = String(p).replace(/\D+/g,'');
        if(d.length >= 11 && d.startsWith('7')) return d.slice(-11);
        if(d.length >= 10) return d.slice(-10);
        return d;
      };
      const normInn = (inn)=>{
        if(!inn) return '';
        return String(inn).replace(/\D+/g,'');
      };

      const phoneMap = new Map();
      const innMap = new Map();

      base.forEach(c=>{
        const ph = normPhone(c.phone);
        const inn = normInn(c.inn);
        if(ph){
          if(!phoneMap.has(ph)) phoneMap.set(ph, []);
          phoneMap.get(ph).push(c);
        }
        if(inn){
          if(!innMap.has(inn)) innMap.set(inn, []);
          innMap.get(inn).push(c);
        }
      });

      const groups = [];
      phoneMap.forEach((arr, key)=>{ if(arr.length>1) groups.push({type:'Телефон', key, items:arr}); });
      innMap.forEach((arr, key)=>{ if(arr.length>1) groups.push({type:'ИНН', key, items:arr}); });

      sub.textContent = groups.length ? `Найдено групп: ${groups.length}` : 'Дублей не найдено';

      if(!groups.length){
        if(empty) empty.style.display = 'flex';
        return;
      }

      groups.forEach((g, idx)=>{
        const wrap = document.createElement('div');
        wrap.className = 'dup-group';

        const gid = `dup_primary_${idx}`;
        const header = document.createElement('div');
        header.className = 'dup-group-top';
        header.innerHTML = `
          <div class="dup-key">
            <span class="dup-tag">${escapeHtmlContacts(g.type)}</span>
            <span class="mono">${escapeHtmlContacts(g.key)}</span>
            <span class="muted">(${g.items.length})</span>
          </div>
          <div class="dup-actions">
            <button class="btn btn-secondary" data-dup-merge="${idx}">Объединить</button>
            <button class="btn btn-secondary" data-dup-delete="${idx}" style="color: var(--danger);">Удалить дубли</button>
          </div>
        `;
        wrap.appendChild(header);

        // rows with primary selection
        g.items.forEach((c, j)=>{
          const row = document.createElement('div');
          row.className = 'dup-row';
          const cid = escapeHtmlContacts(String(c.id||''));
          row.innerHTML = `
            <div class="dup-left">
              <input class="dup-radio" type="radio" name="${gid}" value="${cid}" ${j===0?'checked':''} />
              <div class="dup-meta">
                <div style="font-weight:800;">${escapeHtmlContacts(c.contactName || c.name || c.person || 'Контакт')}</div>
                <div class="muted">${escapeHtmlContacts(c.company || '—')} · <span class="mono">${escapeHtmlContacts(c.phone||'—')}</span> · ИНН: <span class="mono">${escapeHtmlContacts(c.inn||'—')}</span></div>
              </div>
            </div>
            <div class="muted" style="white-space:nowrap;">${escapeHtmlContacts(c.stage || '—')}</div>
          `;
          wrap.appendChild(row);
        });

        // handlers
        header.querySelector(`[data-dup-merge="${idx}"]`).addEventListener('click', ()=>{
          const primary = wrap.querySelector(`input[name="${gid}"]:checked`)?.value;
          if(!primary) return;
          window.mergeDuplicateGroup && window.mergeDuplicateGroup(g.items, primary);
          buildDuplicates();
          applyContactsFilters();
        });
        header.querySelector(`[data-dup-delete="${idx}"]`).addEventListener('click', ()=>{
          const primary = wrap.querySelector(`input[name="${gid}"]:checked`)?.value;
          if(!primary) return;
          window.deleteDuplicateGroup && window.deleteDuplicateGroup(g.items, primary);
          buildDuplicates();
          applyContactsFilters();
        });

        list.appendChild(wrap);
      });
    }

    function bindContactsEvents(){
      // Search
      elc('contactsTopSearchInput').addEventListener('input', ()=>{
        cState.q = elc('contactsTopSearchInput').value || '';
        cState.page = 1;
        applyContactsFilters();
      });

      // Filters
      elc('contactsStageFilter').addEventListener('change', ()=>{
        cState.stage = elc('contactsStageFilter').value || '';
        cState.page = 1;
        applyContactsFilters();
      });
      elc('contactsTagFilter').addEventListener('change', ()=>{
        cState.tag = elc('contactsTagFilter').value || '';
        cState.page = 1;
        applyContactsFilters();
      });
      elc('contactsResponsibleFilter').addEventListener('change', ()=>{
        cState.responsible = elc('contactsResponsibleFilter').value || '';
        cState.page = 1;
        applyContactsFilters();
      });

      elc('contactsHideCalled').addEventListener('change', ()=>{
        cState.hideCalled = !!elc('contactsHideCalled').checked;
        cState.page = 1;
        applyContactsFilters();
      });
      elc('contactsOnlyWithTasks').addEventListener('change', ()=>{
        cState.onlyWithTasks = !!elc('contactsOnlyWithTasks').checked;
        cState.page = 1;
        applyContactsFilters();
      });
      elc('contactsUrgentOnly').addEventListener('change', ()=>{
        cState.urgentOnly = !!elc('contactsUrgentOnly').checked;
        cState.page = 1;
        applyContactsFilters();
      });

      // Pager
      elc('contactsPerPageSelect').addEventListener('change', ()=>{
        cState.perPage = Number(elc('contactsPerPageSelect').value) || 20;
        cState.page = 1;
        applyContactsFilters();
      });
      elc('contactsPrevPage').addEventListener('click', ()=>{ cState.page = Math.max(1, cState.page-1); applyContactsFilters(); });
      elc('contactsNextPage').addEventListener('click', ()=>{ cState.page = cState.page+1; applyContactsFilters(); });

      // Bulk dropdown
      elc('contactsBulkBtn').addEventListener('click', (e)=>{
        e.preventDefault();
        if(cSelected.size===0){
          alert('Сначала выберите контакты (чекбоксы в таблице).');
          return;
        }
        toggleDropdown('contactsBulkBtn','contactsBulkMenu');
      });
      elc('contactsBulkMenu').querySelectorAll('[data-bulk]').forEach(item=>{
        item.addEventListener('click', ()=>{
          document.querySelectorAll('.dropdown-menu.show').forEach(x=>x.classList.remove('show'));
          const kind = item.getAttribute('data-bulk');
          runBulkAction(kind);
        });
      });

      // Duplicates
      elc('contactsDuplicatesBtn').addEventListener('click', ()=>{
        buildDuplicates();
        openModalContacts('contactsDuplicatesModal');
      });

      // Modal close/backdrop
      ['contactsBulkModal','contactsDuplicatesModal'].forEach(mid=>{
        const m = elc(mid);
        if(!m) return;
        const bd = m.querySelector('.modal-backdrop');
        if(bd) bd.addEventListener('click', ()=>closeModalContacts(mid));
      });

      elc('contactsBulkClose').addEventListener('click', ()=>closeModalContacts('contactsBulkModal'));
      elc('contactsBulkCancel').addEventListener('click', ()=>closeModalContacts('contactsBulkModal'));
      elc('contactsDuplicatesClose').addEventListener('click', ()=>closeModalContacts('contactsDuplicatesModal'));

      bindDropdownClose();
    }

    window.initContactsOnce = async function(){
      if(contactsInited) return;

      // Defensive: if user opens contacts before data exists
      if(!Array.isArray(window.contactsData)) window.contactsData = [];
      
      // Загружаем контакты с API, если еще не загружены
      if (!contactsLoaded) {
        try {
          window.contactsData = await loadContactsFromAPI();
          window.contactsData.forEach(c => { c.stage = normalizeStage(c.stage); });
          contactsLoaded = true;
        } catch (error) {
          console.error('Ошибка загрузки контактов:', error);
          window.contactsData = [];
        }
      }

      buildContactsFilters();
      bindContactsEvents();
      cState.perPage = Number(elc('contactsPerPageSelect').value) || 20;

      applyContactsFilters();
      contactsInited = true;
    };
  })();

  showPage('projects');
})();


