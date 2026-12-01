/**
 * Trust Balance — communication centre: the Messages page (project
 * conversations and support conversations) and the Messages tab of a
 * project. Messages are kept in full; files shared in a project
 * conversation are saved to the project's documents. The server decides
 * who may read each conversation.
 */
const Messages = (() => {
  const { html, raw } = Utils;

  function listItem(c, active) {
    return html`<li><a class="bt-conv ${c.conversationId === active ? 'is-active' : ''}" href="#/messages/${encodeURIComponent(c.conversationId)}" ${raw(c.conversationId === active ? 'aria-current="true"' : '')}>
      <span class="bt-avatar" aria-hidden="true"><i class="bi bi-${c.kind === 'Project' ? 'buildings' : 'headset'}"></i></span>
      <span class="bt-conv__body"><span class="bt-conv__title">${c.subject}${raw(c.status === 'Closed' ? ' <span class="bt-badge bt-badge--neutral">Closed</span>' : '')}</span>
        <span class="bt-conv__text">${c.lastMessage || 'No messages yet'}</span>
        <span class="bt-conv__meta">${c.kind === 'Project' ? 'Project' : 'Support' + (c.customer ? ' · ' + c.customer : '')}${c.assignedTo ? ' · ' + c.assignedTo : ''} · ${Utils.timeAgo(c.lastMessageAt)}</span></span>
      ${raw(c.unread ? html`<span class="bt-tabs__count" aria-label="${c.unread} unread">${c.unread}</span>` : '')}
    </a></li>`;
  }

  /** The Messages page; args[0] is an open conversation. */
  async function renderPage(el, conversationId) {
    const actions = '<button type="button" class="btn btn-accent btn-sm" data-act="new-support"><i class="bi bi-headset me-1" aria-hidden="true"></i>Contact support</button>';
    const header = UI.pageHeader({ title: 'Messages', subtitle: 'Talk to your project team and to customer support. Every message is kept.', actions });
    el.innerHTML = header + UI.loadingState('Loading conversations…');
    let d;
    try {
      ({ data: d } = await Api.call('getConversations'));
    } catch (err) {
      el.innerHTML = header + UI.errorState(err);
      return;
    }
    const active = conversationId || '';
    el.innerHTML = header + html`<div class="bt-messages">
      <section class="bt-card bt-messages__list ${active ? 'has-open' : ''}" aria-label="Conversations">${raw(d.items.length
        ? '<ul class="list-unstyled mb-0">' + d.items.map((c) => listItem(c, active)).join('') + '</ul>'
        : UI.emptyState({ icon: 'chat-dots', title: 'No conversations yet', text: 'Open a project and write to its team on the Messages tab, or contact support.' }))}</section>
      <section class="bt-card bt-messages__thread ${active ? '' : 'is-empty'}" id="bt-thread" aria-label="Conversation">${raw(active ? UI.loadingState('Loading messages…') : UI.emptyState({ icon: 'chat-left-text', title: 'Choose a conversation', text: '' }))}</section>
    </div>`;
    el.querySelector('[data-act="new-support"]').addEventListener('click', () => newSupport());
    if (active) thread(el.querySelector('#bt-thread'), { conversationId: active }, { back: true });
  }

  /** The Messages tab of a project. */
  function renderProject(panel, p) {
    panel.innerHTML = '<section class="bt-card bt-messages__thread" id="bt-thread" aria-label="Project conversation">' + UI.loadingState('Loading messages…') + '</section>';
    thread(panel.querySelector('#bt-thread'), { projectId: p.projectId }, {});
  }

  function bubble(m) {
    return html`<li class="bt-msg ${m.mine ? 'is-mine' : ''}"><div class="bt-msg__bubble">${raw(m.mine ? '' : html`<p class="bt-msg__who">${m.sender}</p>`)}${m.body ? raw(html`<p class="bt-msg__text">${m.body}</p>`) : ''}${raw(m.document ? html`<button type="button" class="btn btn-sm btn-outline-primary mt-1" data-doc="${m.document.documentId}"><i class="bi bi-paperclip me-1" aria-hidden="true"></i>${m.document.name}</button>` : '')}<p class="bt-msg__time">${Utils.formatDate(m.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p></div></li>`;
  }

  async function thread(box, ref, opts) {
    let d;
    try {
      ({ data: d } = await Api.call('getConversation', ref));
    } catch (err) {
      box.innerHTML = UI.errorState(err);
      return;
    }
    const c = d.conversation;
    const tools = [
      opts.back ? '<a class="btn btn-sm btn-outline-primary bt-messages__back" href="#/messages"><i class="bi bi-arrow-left" aria-hidden="true"></i><span class="visually-hidden">All conversations</span></a>' : '',
      c.kind === 'Project' && opts.back ? html`<a class="btn btn-sm btn-outline-primary" href="#/projects/${encodeURIComponent(c.projectId)}">Open project</a>` : '',
      d.can.assign ? '<button type="button" class="btn btn-sm btn-outline-primary" data-act="assign">Assign</button>' : '',
      d.can.close ? '<button type="button" class="btn btn-sm btn-outline-primary" data-act="close">Close</button>' : '',
      d.can.reopen ? '<button type="button" class="btn btn-sm btn-outline-primary" data-act="reopen">Reopen</button>' : ''
    ].join('');
    box.innerHTML = html`<div class="bt-card__header"><div class="min-w-0"><h2 class="text-truncate">${c.subject}</h2><p class="small text-muted mb-0">${c.kind === 'Project' ? 'Everyone working on this project can read this conversation.' : 'Support conversation' + (c.customer ? ' with ' + c.customer : '') + (c.assignedTo ? ' · handled by ' + c.assignedTo : '')}</p></div><div class="d-flex flex-wrap gap-2">${raw(tools)}</div></div>
      <ol class="bt-msgs list-unstyled" aria-live="polite">${raw(d.messages.length ? d.messages.map(bubble).join('') : '<li class="text-muted small text-center p-4">No messages yet. Write the first one below.</li>')}</ol>
      ${raw(d.can.send ? html`<form class="bt-msg-form" novalidate>
        <label class="visually-hidden" for="ms-body">Message</label><textarea class="form-control" id="ms-body" name="body" rows="2" maxlength="4000" placeholder="Write a message…"></textarea>
        <div class="d-flex flex-wrap align-items-center gap-2 mt-2">${raw(d.can.attach ? '<label class="btn btn-sm btn-outline-primary mb-0" for="ms-file"><i class="bi bi-paperclip me-1" aria-hidden="true"></i>Attach a file</label><input class="visually-hidden" type="file" id="ms-file" name="file"><span class="small text-muted" id="ms-file-name"></span>' : '')}<button type="submit" class="btn btn-primary btn-sm ms-auto"><i class="bi bi-send me-1" aria-hidden="true"></i>Send</button></div>
      </form>` : '<p class="small text-muted p-3 mb-0">This conversation is closed.</p>')}`;
    const list = box.querySelector('.bt-msgs');
    list.scrollTop = list.scrollHeight;
    box.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', () => Documents.download(b, b.dataset.doc)));
    const reload = () => thread(box, c.conversationId ? { conversationId: c.conversationId } : ref, opts);
    const update = async (b, params) => {
      const restore = UI.busy(b, 'Saving…');
      try { const res = await Api.call('updateConversation', Object.assign({ conversationId: c.conversationId }, params)); UI.toast('success', res.message); reload(); } catch (err) { restore(); UI.toast('error', err.message); }
    };
    const on = (sel, fn) => { const b = box.querySelector(sel); if (b) b.addEventListener('click', () => fn(b)); };
    on('[data-act="close"]', (b) => update(b, { status: 'Closed' }));
    on('[data-act="reopen"]', (b) => update(b, { status: 'Open' }));
    on('[data-act="assign"]', async () => {
      let team = [];
      try { ({ data: team } = await Api.call('getSupportTeam')); } catch (err) { UI.toast('error', err.message); return; }
      const m = UI.modal({ title: 'Assign conversation', body: html`<form id="bt-assign" novalidate><label class="form-label" for="as-who">Support person</label><select class="form-select" id="as-who" name="assignedTo">${raw(team.map((u) => html`<option value="${u.userId}" ${raw(u.userId === c.assignedToId ? 'selected' : '')}>${u.name}</option>`).join(''))}</select></form>`, footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-assign">Assign</button>' });
      m.el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); m.close(); update(box.querySelector('[data-act="assign"]'), { assignedTo: e.target.elements.assignedTo.value }); });
    });
    const form = box.querySelector('form.bt-msg-form');
    if (!form) return;
    const fileInput = form.querySelector('#ms-file');
    if (fileInput) fileInput.addEventListener('change', () => { form.querySelector('#ms-file-name').textContent = fileInput.files[0] ? fileInput.files[0].name : ''; });
    form.elements.body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Validation.clearErrors(form);
      const body = form.elements.body.value.trim();
      const file = fileInput && fileInput.files[0];
      if (!body && !file) { Validation.setFieldError(form.elements.body, 'Write a message or attach a file.'); return; }
      if (file && file.size > APP_CONFIG.maxUploadMb * 1024 * 1024) { UI.toast('error', `The file is larger than ${APP_CONFIG.maxUploadMb} MB.`); return; }
      const restore = UI.busy(form.querySelector('[type=submit]'), 'Sending…');
      try {
        const params = Object.assign({ body }, c.conversationId ? { conversationId: c.conversationId } : ref);
        if (file) params.file = { fileName: file.name, mimeType: file.type || 'application/octet-stream', base64: await Utils.readFileBase64(file) };
        await Api.call('sendMessage', params, file ? { timeoutMs: APP_CONFIG.uploadTimeoutMs } : undefined);
        reload();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  /** A new conversation with customer support. */
  async function newSupport(projectId) {
    let projects = [];
    try { ({ data: { items: projects } } = await Api.call('getProjects', { filter: 'all', pageSize: 100 })); } catch (e) { /* optional */ }
    const m = UI.modal({
      title: 'Contact support',
      body: html`<form id="bt-support" novalidate>
        <div class="mb-3"><label class="form-label" for="sp-subject">Subject</label><input class="form-control" id="sp-subject" name="subject" maxlength="150" data-rules="required"></div>
        ${raw(projects.length ? html`<div class="mb-3"><label class="form-label" for="sp-project">About a project <span class="text-muted fw-normal">(optional)</span></label><select class="form-select" id="sp-project" name="projectId"><option value="">No project</option>${raw(projects.map((p) => html`<option value="${p.projectId}" ${raw(p.projectId === projectId ? 'selected' : '')}>${p.name} (${p.projectId})</option>`).join(''))}</select></div>` : '')}
        <div class="mb-0"><label class="form-label" for="sp-body">Message</label><textarea class="form-control" id="sp-body" name="body" rows="4" maxlength="4000" data-rules="required"></textarea><div class="form-text">For a formal complaint, use Complaints instead: it gets a reference and is investigated.</div></div>
      </form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-support">Send</button>'
    });
    const form = m.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!Validation.validateForm(form)) return;
      const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Sending…');
      try {
        const v = Object.fromEntries(new FormData(form).entries());
        const res = await Api.call('startSupportConversation', v);
        UI.toast('success', res.message);
        m.close();
        location.assign(Pages.href('messages/' + res.data.conversationId, App.user()));
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  return { renderPage, renderProject, newSupport };
})();
