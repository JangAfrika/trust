/**
 * Trust Balance — application shell: start-up, hash router, role-aware
 * navigation and the "planned module" placeholder for areas not built yet.
 *
 * Navigation is filtered by the permissions the server returned for this
 * user. That only hides links; the backend enforces every permission again.
 */
const App = (() => {
  const { html, raw } = Utils;
  let user = null;
  let logoOk = null;

  const can = (...perms) => !!user && (user.permissions.includes('*') || perms.some((p) => user.permissions.includes(p)));

  /** Main navigation. `show` decides visibility from server-issued permissions. */
  const NAV = [
    { route: 'dashboard', label: 'Dashboard', icon: 'grid-1x2', show: () => true, match: (r) => r === 'dashboard' || /-dashboard$/.test(r) },
    { route: 'projects', label: 'My Projects', icon: 'buildings', show: () => can('project.view.own', 'project.view.assigned', 'project.view.all'),
      children: [['projects', 'All Projects'], ['projects/requests', 'Requests'], ['projects/active', 'Active'], ['projects/completed', 'Completed'], ['projects/archived', 'Closed']] },
    { route: 'blocks', label: 'Services', icon: 'grid-3x3-gap', show: () => can('block.purchase', 'block.manage') },
    { route: 'quotations', label: 'Quotations', icon: 'file-earmark-text', show: () => can('finance.view.own', 'finance.view.all', 'quotation.manage') },
    { route: 'messages', label: 'Messages', icon: 'chat-dots', show: () => true },
    { route: 'subscription', label: 'Subscription', icon: 'patch-check', show: () => can('block.purchase') },
    { route: 'monitoring', label: 'Project Monitoring', icon: 'camera-video', show: () => can('project.view.own', 'project.view.assigned', 'project.view.all') },
    { route: 'cameras', label: 'Live Cameras', icon: 'camera-reels', show: () => can('project.view.own', 'project.view.assigned', 'project.view.all', 'property.view.own', 'property.view.all') },
    { route: 'documents', label: 'Documents', icon: 'folder2-open', show: () => can('document.view') },
    { route: 'invoices', label: 'Finance', icon: 'cash-stack', show: () => can('finance.view.own', 'finance.view.all'),
      children: [['invoices', 'Invoices'], ['payments', 'Payments'], ['receipts', 'Receipts']] },
    { route: 'property', label: 'Property Management', icon: 'house-door', show: () => can('property.view.own', 'property.view.all', 'property.manage') },
    { route: 'complaints', label: 'Complaints', icon: 'exclamation-diamond', show: () => true },
    { route: 'notifications', label: 'Notifications', icon: 'bell', show: () => true },
    { route: 'reports', label: 'Reports', icon: 'bar-chart-line', show: () => can('report.view.own', 'report.view.assigned', 'report.view.all', 'report.view.property', 'finance.view.own', 'finance.view.all', 'property.view.own', 'audit.view') },
    { section: 'Account' },
    { route: 'profile', label: 'Profile', icon: 'person-circle', show: () => true },
    { route: 'settings', label: 'Settings', icon: 'gear', show: () => true },
    { route: 'professionals', label: 'Professionals', icon: 'person-badge', show: () => can('professional.manage') },
    { route: 'admin', label: 'Administration', icon: 'shield-lock', show: () => can('user.manage', 'system.manage', 'block.manage', 'audit.view', 'config.view', 'subscription.manage') }
  ];

  /** Modules that are designed but not yet built: shown honestly, never faked. */
  const ROUTES = {
    'client-dashboard': (el) => Dashboard.render(el),
    'staff-dashboard': (el) => StaffDashboard.render(el),
    'admin-dashboard': (el) => AdminDashboard.render(el),
    'system-dashboard': (el) => SystemDashboard.render(el),
    projects: (el, args) => Projects.renderList(el, args[0] || 'all'),
    project: (el, args) => Projects.renderOne(el, args[0], args[1]),
    monitoring: (el) => Projects.renderList(el, 'active', { title: 'Project Monitoring', subtitle: 'Open a project to follow its stages, photos, videos, updates and live site, and to authorize the next stage.' }),
    blocks: (el, args) => Blocks.render(el, args[0]),
    documents: (el) => Documents.renderPage(el),
    property: (el) => Property.renderList(el),
    propertyOne: (el, args) => Property.renderOne(el, args[0], args[1]),
    finance: (el) => Finance.renderPage(el, 'invoices'),
    invoices: (el) => Finance.renderPage(el, 'invoices'),
    payments: (el) => Finance.renderPage(el, 'payments'),
    receipts: (el) => Finance.renderPage(el, 'receipts'),
    notifications: (el) => Notifications.render(el),
    profile: (el) => Profile.render(el),
    settings: (el) => Profile.renderSettings(el),
    reports: (el, args) => Reports.render(el, args[0]),
    admin: (el, args) => Admin.render(el, args[0], args[1]),
    cameras: (el) => Cameras.renderWall(el),
    subscription: (el) => Subscription.render(el),
    quotations: (el) => Quotations.renderPage(el),
    messages: (el, args) => Messages.renderPage(el, args[0]),
    complaints: (el, args) => Complaints.renderPage(el, args[0]),
    professionals: (el) => Professionals.renderPage(el)
  };

  const TITLES = { 'client-dashboard': 'My Dashboard', 'staff-dashboard': 'Staff Dashboard', 'admin-dashboard': 'Admin Dashboard', 'system-dashboard': 'System Admin Dashboard', invoices: 'Invoices', payments: 'Payments', receipts: 'Receipts', projects: 'My Projects', project: 'Project', monitoring: 'Project Monitoring', documents: 'Documents', finance: 'Finance', property: 'Property Management', propertyOne: 'Property', blocks: 'Services', quotations: 'Quotations', messages: 'Messages', complaints: 'Complaints', professionals: 'Professionals', notifications: 'Notifications', profile: 'Profile', settings: 'Settings', reports: 'Reports', admin: 'Administration', cameras: 'Live Cameras', subscription: 'Subscription' };

  /**
   * Tables each page shows. When one changes on the server the page reloads
   * itself in place (see live.js). The Live Site tab is left alone so camera
   * streams keep playing; it refreshes its own recordings list.
   */
  const PROJECT_TAB_LIVE = {
    overview: ['PROJECTS', 'PROJECT_STAGES', 'PROJECT_UPDATES', 'PROJECT_MEDIA', 'INVOICES', 'PAYMENTS', 'MATERIAL_ORDERS'],
    details: ['BLOCK_DETAILS', 'DOCUMENTS'], stages: ['PROJECTS', 'PROJECT_STAGES'], media: ['PROJECT_MEDIA'], updates: ['PROJECT_UPDATES'], documents: ['DOCUMENTS'],
    finance: ['INVOICES', 'PAYMENTS', 'RECEIPTS', 'REFUNDS'], materials: ['MATERIAL_ORDERS'], team: ['PROJECT_MEMBERS', 'PROJECT_PROFESSIONALS'],
    quotations: ['QUOTATIONS'], expenses: ['EXPENSES'], messages: ['CONVERSATION_MESSAGES'], reports: ['BUSINESS_REPORTS']
  };
  const PROPERTY_LIVE = ['PROPERTIES', 'PROPERTY_UNITS', 'TENANTS', 'RENT_PAYMENTS', 'MAINTENANCE'];
  function liveKeys(r, args) {
    switch (r) {
      case 'client-dashboard': case 'staff-dashboard': return ['PROJECTS', 'PROJECT_STAGES', 'PROJECT_UPDATES', 'INVOICES', 'PAYMENTS', 'MATERIAL_ORDERS', 'MAINTENANCE', 'RENT_PAYMENTS', 'QUOTATIONS', 'EXPENSES', 'COMPLAINTS', 'CONVERSATION_MESSAGES'];
      case 'admin-dashboard': return ['USERS', 'PROJECTS', 'SUBSCRIPTIONS', 'SUBSCRIPTION_PAYMENTS', 'INVOICES', 'CONTACT_MESSAGES'];
      case 'invoices': case 'payments': case 'receipts':
      case 'projects': case 'monitoring': return ['PROJECTS', 'PROJECT_STAGES', 'PROJECT_MEMBERS'];
      case 'project': return PROJECT_TAB_LIVE[args[1] || 'overview'] || [];
      case 'documents': return ['DOCUMENTS'];
      case 'finance': return ['INVOICES', 'PAYMENTS', 'RECEIPTS'];
      case 'property': return PROPERTY_LIVE;
      case 'propertyOne': return args[1] === 'cameras' ? [] : PROPERTY_LIVE;
      case 'notifications': return ['NOTIFICATIONS'];
      case 'quotations': return ['QUOTATIONS'];
      case 'messages': return ['CONVERSATIONS', 'CONVERSATION_MESSAGES'];
      case 'complaints': return ['COMPLAINTS', 'COMPLAINT_NOTES'];
      case 'professionals': return ['PROFESSIONALS', 'PROJECT_PROFESSIONALS'];
      case 'subscription': return ['SUBSCRIPTIONS', 'SUBSCRIPTION_PAYMENTS', 'SUBSCRIPTION_PLANS'];
      case 'admin': return ({ users: ['USERS', 'USER_ROLES'], roles: ['ROLES', 'USER_ROLES'], blocks: ['BLOCKS', 'BLOCK_FIELDS'], subscriptions: ['SUBSCRIPTION_PLANS', 'SUBSCRIPTIONS', 'SUBSCRIPTION_PAYMENTS', 'ACTIVATION_KEYS'], website: ['GALLERY_IMAGES', 'CONTACT_MESSAGES'], projects: ['PROJECTS', 'PROJECT_STAGES'], audit: ['AUDIT_LOG'] })[args[0] || 'users'] || [];
      default: return [];
    }
  }

  let navCount = 0;

  /**
   * Re-renders the current page with fresh data without blanking it: the new
   * version is built hidden next to the old one and swapped in when it has
   * finished loading, keeping the scroll position.
   */
  async function refreshQuietly(r, args, nav) {
    const content = document.getElementById('bt-content');
    const old = content.firstElementChild;
    const el = document.createElement('div');
    el.hidden = true;
    content.appendChild(el);
    if (r === 'project') Workspace.invalidate();
    try {
      await ROUTES[r](el, args);
      // Some pages finish loading parts after the first await; wait for their spinners (up to 10 s).
      for (let i = 0; i < 100 && el.querySelector('.bt-state[role=status]'); i++) await new Promise((res) => setTimeout(res, 100));
    } catch (e) { /* keep the old page */ }
    if (nav !== navCount || !old || !old.isConnected) { el.remove(); return; }
    const y = window.scrollY;
    old.remove();
    el.hidden = false;
    window.scrollTo(0, y);
  }

  function navAllowed(route) {
    if (/-dashboard$/.test(route)) return Pages.dashboardsFor(user).includes(route);
    const item = NAV.find((n) => n.route === route || (n.children && n.children.some(([c]) => c === route)));
    return !item || item.show();
  }

  function parseHash() {
    const parts = (location.hash.replace(/^#\/?/, '') || document.body.dataset.route || 'dashboard').split('/').map(decodeURIComponent);
    if (parts[0] === 'dashboard') parts[0] = Pages.dashboardOf(user);
    if (parts[0] === 'projects' && parts[1] && /^[A-Z]{2,4}-\d+$/.test(parts[1])) return { route: 'project', args: [parts[1], parts[2]], navRoute: 'projects' };
    if (parts[0] === 'property' && parts[1] && /^[A-Z]{2,4}-\d+$/.test(parts[1])) return { route: 'propertyOne', args: [parts[1], parts[2]], navRoute: 'property' };
    return { route: parts[0], args: parts.slice(1), navRoute: parts.join('/') };
  }

  function renderNav(activeRoute) {
    const items = NAV.filter((n) => n.section || n.show());
    const nav = document.getElementById('bt-nav');
    nav.innerHTML = items.map((n) => {
      if (n.section) return html`<li class="bt-nav__section">${n.section}</li>`;
      const root = activeRoute.split('/')[0];
      const current = n.match ? n.match(root) : activeRoute === n.route || (activeRoute.startsWith(n.route + '/') && !n.children);
      let sub = '';
      if (n.children && (root === n.route || n.children.some(([c]) => c.split('/')[0] === root))) {
        sub = '<ul class="bt-nav__sub">' + n.children.map(([r, l]) =>
          html`<li><a class="bt-nav__link" href="${Pages.href(r, user)}" ${raw(activeRoute === r ? 'aria-current="page"' : '')}>${l}</a></li>`).join('') + '</ul>';
      }
      return html`<li><a class="bt-nav__link" href="${Pages.href(n.route, user)}" ${raw(current && !n.children ? 'aria-current="page"' : '')}><i class="bi bi-${n.icon}" aria-hidden="true"></i>${n.label}</a>${raw(sub)}</li>`;
    }).join('');

    const mobile = [
      ['dashboard', 'Home', 'grid-1x2'],
      can('block.purchase') ? ['blocks', 'Services', 'grid-3x3-gap'] : null,
      ['projects', 'Projects', 'buildings'],
      ['messages', 'Messages', 'chat-dots'],
      can('block.purchase') ? null : ['notifications', 'Alerts', 'bell']
    ].filter(Boolean).filter(([r]) => navAllowed(r));
    document.getElementById('bt-mobile-nav').innerHTML = mobile.map(([r, l, i]) =>
      html`<a href="${Pages.href(r, user)}" ${raw((r === 'dashboard' ? /-dashboard$/.test(activeRoute) : activeRoute.split('/')[0] === r) ? 'aria-current="page"' : '')}><i class="bi bi-${i}" aria-hidden="true"></i>${l}</a>`).join('') +
      '<a href="#" id="bt-mobile-menu"><i class="bi bi-list" aria-hidden="true"></i>Menu</a>';
    document.getElementById('bt-mobile-menu').addEventListener('click', (e) => { e.preventDefault(); toggleNav(true); });
  }

  function toggleNav(open) {
    const shell = document.getElementById('bt-app-root');
    shell.classList.toggle('nav-open', open);
    document.getElementById('bt-menu-toggle').setAttribute('aria-expanded', String(open));
    if (open) document.querySelector('#bt-nav a').focus();
  }

  async function route() {
    if (!user) return;
    toggleNav(false);
    const { route: r, args, navRoute } = parseHash();
    // Each part of the app has its own page: a link to another part opens that page.
    if (/-dashboard$/.test(r) && !Pages.dashboardsFor(user).includes(r)) {
      location.replace(Pages.url(Pages.fileFor('dashboard', user)));
      return;
    }
    const file = Pages.fileFor(r, user);
    if (file && file !== Pages.current()) {
      UI.carryToasts();
      location.assign(Pages.url(file) + '#/' + (location.hash.replace(/^#\/?/, '').replace(/^dashboard\b/, r) || r));
      return;
    }
    // Each navigation renders into a fresh container, so a slow response from
    // the page the user just left can never overwrite the page they are on.
    const content = document.getElementById('bt-content');
    const el = document.createElement('div');
    content.replaceChildren(el);
    const nav = ++navCount;
    Live.resetPage();
    if (r !== 'project') Workspace.leave();
    renderNav(navRoute);
    const allowed = navAllowed(r === 'project' ? 'projects' : r === 'propertyOne' ? 'property' : r);
    const title = TITLES[r] || 'Not found';
    document.getElementById('bt-page-title').textContent = title;
    document.title = title + ' · ' + APP_CONFIG.appName;
    if (!allowed) {
      el.innerHTML = '<div class="bt-card">' + UI.emptyState({ icon: 'lock', title: 'Not available', text: 'Your account does not have access to this area.', actionHref: '#/dashboard', actionLabel: 'Back to dashboard' }) + '</div>';
    } else if (ROUTES[r]) {
      await ROUTES[r](el, args);
      const keys = liveKeys(r, args);
      if (keys.length && nav === navCount) Live.watch(keys, () => { if (nav === navCount) refreshQuietly(r, args, nav); });
    } else {
      el.innerHTML = '<div class="bt-card">' + UI.emptyState({ icon: 'signpost-split', title: 'Page not found', text: 'This page does not exist.', actionHref: '#/dashboard', actionLabel: 'Back to dashboard' }) + '</div>';
    }
    if (r === 'settings' && allowed) { A11y.renderSettings(el); Install.renderSettings(el); }
    if (nav === navCount) {
      content.focus({ preventScroll: true });
      A11y.pageChanged(document.getElementById('bt-page-title').textContent);
    }
    window.scrollTo(0, 0);
  }

  function setUser(u) {
    user = u;
    Session.cacheUser(u);
    document.getElementById('bt-user-name').textContent = u.fullName;
    document.getElementById('bt-user-email').textContent = u.email;
    document.getElementById('bt-avatar').textContent = Utils.initials(u.fullName);
  }

  function setUnread(count) {
    const dot = document.getElementById('bt-bell-count');
    dot.hidden = !count;
    dot.textContent = count > 99 ? '99+' : String(count || '');
    document.getElementById('bt-bell').setAttribute('aria-label', count ? `Notifications, ${count} unread` : 'Notifications');
  }

  /** Uses the official logo when assets/logo.png exists, otherwise the BT monogram. */
  function applyBrand(scope) {
    const apply = () => (scope || document).querySelectorAll('[data-brand]').forEach((b) => b.classList.toggle('no-logo', !logoOk));
    if (logoOk !== null) return apply();
    const img = new Image();
    img.onload = () => { logoOk = true; apply(); };
    img.onerror = () => { logoOk = false; apply(); };
    img.src = Pages.url('assets/logo.png');
    apply();
  }

  /** Shows the signed-in shell for this person. */
  function enterShell(data) {
    const authRoot = document.getElementById('bt-auth-root');
    authRoot.hidden = true;
    authRoot.innerHTML = '';
    document.getElementById('bt-app-root').hidden = false;
    setUser(data);
    applyBrand();
  }

  async function start() {
    Subscription.captureReturn(); // back from Wave or the card page
    const kind = document.body.dataset.page || 'app';
    const session = Session.get();
    // Signed-in pages keep the loading screen until the menu can be shown, so they never flash blank.
    if (kind !== 'app') hideSplash();

    // The public website. Old links such as index.html#/projects open the right page.
    if (kind === 'site') {
      const legacy = /^#\/([a-z-]+)/.exec(location.hash);
      if (legacy) {
        const file = legacy[1] === 'login' ? 'login.html' : legacy[1] === 'signup' ? 'register.html' : (Pages.FILES[legacy[1]] || 'login.html');
        return location.replace(Pages.url(file) + (Pages.FILES[legacy[1]] ? location.hash : ''));
      }
      if (Subscription.hasReturn()) return location.replace(Pages.url(session ? Pages.FILES.subscription : 'login.html'));
      return Site.show(!!session);
    }

    // Sign-in and registration pages.
    if (kind === 'login' || kind === 'register') {
      if (!session) {
        const ret = Subscription.takeReturn();
        if (ret) return Auth.paymentReturn(ret);
        const f = Pages.takeFlash();
        return Auth.show(kind === 'register' ? 'signup' : 'login', f ? { alert: f.message, alertType: f.type } : {});
      }
      try {
        const { data } = await Api.call('getUser');
        return location.replace(Pages.afterLogin(data));
      } catch (err) {
        if (err.code !== 'UNAUTHENTICATED') Auth.show('login', { alert: err.message });
        return;
      }
    }

    // A signed-in page. With the profile saved by the previous page, the menu and
    // the page open at once while the server confirms who is signed in; the
    // first page after signing in waits behind the loading screen instead.
    if (!session) return Pages.toLogin();
    const cached = Session.cachedUser();
    const fresh = Api.call('getUser');
    fresh.catch(() => { /* handled below */ });
    try {
      if (cached) {
        enterShell(cached);
        hideSplash();
        UI.replayToasts();
        const routing = route();
        const { data } = await fresh;
        const changed = JSON.stringify(data) !== JSON.stringify(cached);
        setUser(data);
        if (changed) { await routing; await route(); } else await routing;
      } else {
        const { data } = await fresh;
        enterShell(data);
        hideSplash();
        UI.replayToasts();
        await route();
      }
      Notifications.refreshCount();
      Live.start();
    } catch (err) {
      hideSplash();
      if (err.code !== 'UNAUTHENTICATED') {
        document.getElementById('bt-app-root').hidden = false;
        document.getElementById('bt-content').innerHTML = UI.errorState(err);
      }
    }
  }

  function hideSplash() { document.getElementById('bt-splash').classList.add('is-hidden'); }

  async function logout() {
    Live.stop();
    try { await Api.call('logout'); } catch (e) { /* session may already be gone */ }
    Session.clear();
    Pages.flash('You have been signed out.', 'info');
    location.assign(Pages.url('login.html'));
  }

  function init() {
    document.getElementById('bt-version').textContent = `${APP_CONFIG.appName} v${APP_CONFIG.version}`;
    applyBrand();
    Theme.bind(document.getElementById('bt-app-root'));
    window.addEventListener('hashchange', route);
    window.addEventListener('bt:unauthenticated', (e) => {
      const kind = document.body.dataset.page || 'app';
      if (kind === 'app') Pages.toLogin((e.detail && e.detail.message) || 'Your session has ended. Please sign in again.', 'info');
    });
    document.getElementById('bt-menu-toggle').addEventListener('click', () => toggleNav(!document.getElementById('bt-app-root').classList.contains('nav-open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleNav(false); });
    document.getElementById('bt-app-root').addEventListener('click', (e) => {
      if (e.currentTarget.classList.contains('nav-open') && !e.target.closest('#bt-sidebar') && !e.target.closest('#bt-menu-toggle') && !e.target.closest('#bt-mobile-menu')) toggleNav(false);
    });
    document.getElementById('bt-logout').addEventListener('click', logout);
    start();
  }

  document.addEventListener('DOMContentLoaded', init);

  return { start, can, applyBrand, setUser, setUnread, user: () => user };
})();
