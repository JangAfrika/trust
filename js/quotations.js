/**
 * Trust Balance — quotations: the Quotations page, the project tab, the
 * quotation editor (staff) and the accept / decline step (client).
 *
 * A quotation keeps Trust Balance's service fees apart from third-party
 * costs. Totals are always calculated by the server from the lines; the
 * client accepts by typing their full name. The server checks every action.
 */
const Quotations = (() => {
  const { html, raw } = Utils;
  let onChange = null; // called after any change (reloads the list that opened the drawer)

  function table(items, showProject) {
    if (!items.length) return '';
    return '<div class="bt-card bt-table-wrap"><table class="bt-table"><thead><tr><th>Quotation</th>' + (showProject ? '<th>Project</th>' : '') + '<th>Status</th><th class="num">Total</th><th class="num">Actions</th></tr></thead><tbody>' +
      items.map((q) => html`<tr>
        <td><strong>${q.number}</strong>${raw(q.version > 1 ? html` <span class="bt-badge bt-badge--neutral">v${q.version}</span>` : '')}<div class="small text-muted">${q.title} · ${Utils.formatDate(q.sentAt || q.createdAt)}</div></td>
        ${raw(showProject ? html`<td><a href="#/projects/${encodeURIComponent(q.projectId)}/quotations">${q.project || q.projectId}</a>${raw(q.clientName ? html`<div class="small text-muted">${q.clientName}</div>` : '')}</td>` : '')}
        <td>${raw(UI.statusBadge(q.status === 'Sent' ? 'Awaiting decision' : q.status))}</td>
        <td class="num">${Utils.formatMoney(q.total, q.currency)}</td>
        <td class="num"><button type="button" class="btn btn-sm ${q.status === 'Sent' ? 'btn-accent' : 'btn-outline-primary'}" data-open-quote="${q.quotationId}">${q.status === 'Sent' ? 'Review' : 'Open'}</button></td>
      </tr>`).join('') + '</tbody></table></div>';
  }

  function wire(root, reload) {
    onChange = reload;
    root.querySelectorAll('[data-open-quote]').forEach((b) => b.addEventListener('click', () => open(b.dataset.openQuote)));
    root.querySelectorAll('[data-new-quote]').forEach((b) => b.addEventListener('click', () => editor({ projectId: b.dataset.newQuote })));
  }

  /** The Quotations page: every quotation the person may see. */
  async function renderPage(el) {
    const header = UI.pageHeader({ title: 'Quotations', subtitle: 'Scope, price, timeline and terms of each service, for approval before work starts.' });
    el.innerHTML = header + UI.loadingState('Loading quotations…');
    let page;
    try {
      ({ data: page } = await Api.call('getQuotations'));
    } catch (err) {
      el.innerHTML = header + UI.errorState(err);
      return;
    }
    el.innerHTML = header + (page.items.length ? table(page.items, true)
      : '<div class="bt-card">' + UI.emptyState({ icon: 'file-earmark-text', title: 'No quotations yet', text: page.canManage ? 'Open a request under My Projects and add a quotation on its Quotations tab.' : 'When you request a service, your quotation appears here for your approval.' }) + '</div>');
    wire(el, () => renderPage(el));
  }

  /** The Quotations tab of a project. */
  async function renderProject(panel, p) {
    panel.innerHTML = UI.loadingState('Loading quotations…');
    let page;
    try {
      ({ data: page } = await Api.call('getQuotations', { projectId: p.projectId }));
    } catch (err) {
      panel.innerHTML = UI.errorState(err);
      return;
    }
    const add = p.can.manageQuotations ? html`<div class="d-flex justify-content-end mb-3"><button type="button" class="btn btn-primary btn-sm" data-new-quote="${p.projectId}"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>New quotation</button></div>` : '';
    panel.innerHTML = add + (page.items.length ? table(page.items, false)
      : '<div class="bt-card">' + UI.emptyState({ icon: 'file-earmark-text', title: 'No quotation yet', text: p.can.manageQuotations ? 'Review the request, then prepare the quotation: scope, deliverables, timeline, terms, service fees and third-party costs.' : 'We are reviewing your request. Your quotation will appear here for your approval.' }) + '</div>');
    wire(panel, () => renderProject(panel, p));
  }

  /* ---------- one quotation ---------- */
  function linesTable(q) {
    const section = (type, label) => {
      const rows = q.items.filter((it) => it.type === type);
      if (!rows.length) return '';
      return html`<tr><th colspan="4" class="small">${label}</th></tr>` + rows.map((it) => html`<tr><td>${it.description}</td><td class="num">${it.quantity}</td><td class="num">${Utils.formatMoney(it.unitPrice, q.currency)}</td><td class="num">${Utils.formatMoney(it.total, q.currency)}</td></tr>`).join('');
    };
    return '<div class="bt-table-wrap"><table class="bt-table"><thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead><tbody>' +
      section('Service fee', 'Trust Balance service fees') + section('Third-party cost', 'Third-party costs (materials, contractors, fees: passed on at cost)') +
      html`<tr><td colspan="3">Service fees</td><td class="num">${Utils.formatMoney(q.serviceFees, q.currency)}</td></tr><tr><td colspan="3">Third-party costs</td><td class="num">${Utils.formatMoney(q.thirdPartyCosts, q.currency)}</td></tr><tr><td colspan="3"><strong>Total</strong></td><td class="num"><strong>${Utils.formatMoney(q.total, q.currency)}</strong></td></tr>` +
      '</tbody></table></div>';
  }

  const block = (title, text) => (text ? html`<h3 class="h6 mt-3">${title}</h3><p class="small mb-0" style="white-space:pre-line">${text}</p>` : '');

  async function open(quotationId) {
    const d = UI.drawer({ title: 'Quotation', wide: true, body: UI.loadingState('Loading quotation…') });
    let q;
    try {
      ({ data: q } = await Api.call('getQuotation', { quotationId }));
    } catch (err) {
      d.body.innerHTML = UI.errorState(err);
      return;
    }
    d.setTitle('Quotation ' + q.number + (q.version > 1 ? ' v' + q.version : ''));
    const decided = q.decidedAt ? html`<div class="bt-alert ${q.status === 'Accepted' ? 'bt-alert--success' : 'bt-alert--info'} mt-3">${q.status} by ${q.decidedBy}${q.decisionName ? ' (signed “' + q.decisionName + '”)' : ''}, ${Utils.formatDate(q.decidedAt)}${q.decisionNote ? ': ' + q.decisionNote : ''}</div>` : '';
    const buttons = [
      q.pdfDocumentId ? '<button type="button" class="btn btn-sm btn-outline-primary" data-q="pdf"><i class="bi bi-file-earmark-pdf me-1" aria-hidden="true"></i>Download PDF</button>' : '',
      q.can.edit ? '<button type="button" class="btn btn-sm btn-outline-primary" data-q="edit">Edit draft</button>' : '',
      q.can.send ? '<button type="button" class="btn btn-sm btn-primary" data-q="send">Send to the client</button>' : '',
      q.can.revise ? '<button type="button" class="btn btn-sm btn-outline-primary" data-q="revise">Make a new version</button>' : '',
      q.can.withdraw ? '<button type="button" class="btn btn-sm btn-outline-danger" data-q="withdraw">Withdraw</button>' : '',
      q.can.invoice ? '<button type="button" class="btn btn-sm btn-primary" data-q="invoice">Create the invoice</button>' : ''
    ].join('');
    d.body.innerHTML = html`<div class="d-flex flex-wrap justify-content-between gap-2 mb-2"><div><p class="small text-muted mb-1">${q.project}${q.location ? ' · ' + q.location : ''}</p><h3 class="h5 mb-0">${q.title}</h3></div>${raw(UI.statusBadge(q.status === 'Sent' ? 'Awaiting decision' : q.status))}</div>
      <dl class="bt-dl mb-2"><dt>Prepared</dt><dd>${Utils.formatDate(q.createdAt)} by ${q.createdBy}</dd><dt>Sent</dt><dd>${Utils.formatDate(q.sentAt)}</dd><dt>Valid until</dt><dd>${q.validUntil ? Utils.formatDate(q.validUntil) : 'Not stated'}</dd></dl>
      ${raw(block('Scope of work', q.scope))}${raw(block('Deliverables', q.deliverables))}
      <h3 class="h6 mt-3">Price</h3>${raw(linesTable(q))}
      ${raw(block('Timeline', q.timeline))}${raw(block('Payment milestones', q.paymentSchedule))}${raw(block('Terms and conditions', q.terms))}
      ${raw(decided)}
      ${raw(buttons ? `<div class="d-flex flex-wrap gap-2 mt-3">${buttons}</div>` : '')}
      <div id="bt-q-decide"></div>`;
    if (q.can.decide) decideForm(d, q);
    const act = (name, fn) => { const b = d.body.querySelector(`[data-q="${name}"]`); if (b) b.addEventListener('click', () => fn(b)); };
    act('pdf', (b) => Documents.download(b, q.pdfDocumentId));
    act('edit', () => { d.close(); editor({ projectId: q.projectId, quotation: q }); });
    act('revise', () => { d.close(); editor({ projectId: q.projectId, quotation: q, basedOn: q.quotationId }); });
    act('send', async (b) => {
      if (!(await UI.confirm({ title: 'Send quotation', message: `Send ${q.number} (${Utils.formatMoney(q.total, q.currency)}) to the client for approval? It can no longer be edited; a change needs a new version.`, confirmLabel: 'Send' }))) return;
      done(b, 'sendQuotation', { quotationId: q.quotationId }, d);
    });
    act('withdraw', (b) => reasonModal('Withdraw quotation', 'Why is it withdrawn? The client sees this.', (reason) => done(b, 'withdrawQuotation', { quotationId: q.quotationId, reason }, d)));
    act('invoice', () => invoiceModal(q, d));
  }

  async function done(button, action, params, d) {
    const restore = UI.busy(button, 'Saving…');
    try {
      const res = await Api.call(action, params);
      UI.toast('success', res.message);
      if (d) d.close();
      if (onChange) onChange();
      Workspace.invalidate();
      return res;
    } catch (err) {
      restore();
      UI.toast('error', err.message);
      return null;
    }
  }

  function reasonModal(title, label, cb) {
    const m = UI.modal({ title, body: html`<form id="bt-reason" novalidate><label class="form-label" for="rs-text">${label}</label><textarea class="form-control" id="rs-text" name="reason" rows="3" maxlength="1000" data-rules="required"></textarea></form>`, footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-reason">Confirm</button>' });
    m.el.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!Validation.validateForm(e.target)) return;
      m.close();
      cb(e.target.elements.reason.value);
    });
  }

  function invoiceModal(q, d) {
    const due = new Date(Date.now() + 14 * 864e5).toISOString().substring(0, 10);
    const m = UI.modal({ title: 'Invoice from ' + q.number, body: html`<form id="bt-q-inv" novalidate><p class="small">A draft invoice is created with the lines of this quotation (${Utils.formatMoney(q.total, q.currency)}). Check it on the project's Finance tab, then issue it.</p><label class="form-label" for="qi-due">Due date</label><input class="form-control" type="date" id="qi-due" name="dueDate" value="${due}" data-rules="required"></form>`, footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-q-inv">Create invoice</button>' });
    const form = m.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!Validation.validateForm(form)) return;
      const res = await done(m.el.querySelector('[type=submit]'), 'invoiceFromQuotation', { quotationId: q.quotationId, dueDate: form.elements.dueDate.value }, d);
      if (res) { m.close(); location.hash = '#/projects/' + encodeURIComponent(q.projectId) + '/finance'; }
    });
  }

  /** The client's decision: accept by typing their full name, or decline with a reason. */
  function decideForm(d, q) {
    const me = App.user();
    const box = d.body.querySelector('#bt-q-decide');
    box.innerHTML = html`<hr><form id="bt-q-form" novalidate>
      <h3 class="h6">Your decision</h3>
      <fieldset class="mb-3"><legend class="visually-hidden">Decision</legend>
        <div class="form-check"><input class="form-check-input" type="radio" name="decision" id="qd-accept" value="accept" checked><label class="form-check-label" for="qd-accept">Accept this quotation: the team may start the work as described</label></div>
        <div class="form-check"><input class="form-check-input" type="radio" name="decision" id="qd-decline" value="decline"><label class="form-check-label" for="qd-decline">Decline: tell us what to change and we will revise it</label></div>
      </fieldset>
      <div class="mb-3" data-when="accept"><label class="form-label" for="qd-name">Type your full name to sign</label><input class="form-control" id="qd-name" name="fullName" maxlength="120" autocomplete="name" placeholder="${me ? me.fullName : ''}"><div class="form-text">Your name, the date and time are recorded as your acceptance.</div></div>
      <div class="mb-3" data-when="decline" hidden><label class="form-label" for="qd-note">What should change?</label><textarea class="form-control" id="qd-note" name="note" rows="3" maxlength="2000"></textarea></div>
      <div class="form-check mb-3"><input class="form-check-input" type="checkbox" id="qd-confirm" name="confirm" value="true" data-rules="required"><label class="form-check-label" for="qd-confirm">I have read the scope, price and terms and confirm my decision.</label></div>
      <button type="submit" class="btn btn-accent">Submit decision</button>
    </form>`;
    const form = box.querySelector('form');
    const sync = () => form.querySelectorAll('[data-when]').forEach((x) => { x.hidden = x.dataset.when !== form.elements.decision.value; });
    form.addEventListener('change', sync);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Validation.clearErrors(form);
      if (!Validation.validateForm(form)) return;
      const decision = form.elements.decision.value;
      if (decision === 'accept' && !form.elements.fullName.value.trim()) { Validation.setFieldError(form.elements.fullName, 'Type your full name to sign.'); return; }
      if (decision === 'decline' && !form.elements.note.value.trim()) { Validation.setFieldError(form.elements.note, 'Tell us what should change.'); return; }
      const restore = UI.busy(form.querySelector('[type=submit]'), 'Sending…');
      try {
        const res = await Api.call('respondQuotation', { quotationId: q.quotationId, decision, fullName: form.elements.fullName.value, note: form.elements.note.value, confirm: true });
        UI.toast('success', res.message);
        d.close();
        Workspace.invalidate();
        if (onChange) onChange();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  /* ---------- editor (staff) ---------- */
  function lineRow(types, it = {}) {
    return html`<div class="row g-2 align-items-end mb-2" data-line>
      <div class="col-md-3"><label class="form-label small">Type</label><select class="form-select form-select-sm" data-f="type">${raw(types.map((t) => html`<option ${raw(t === it.type ? 'selected' : '')}>${t}</option>`).join(''))}</select></div>
      <div class="col-md-4"><label class="form-label small">Description</label><input class="form-control form-control-sm" data-f="description" maxlength="300" value="${it.description || ''}"></div>
      <div class="col-4 col-md-1"><label class="form-label small">Qty</label><input class="form-control form-control-sm" type="number" min="0" step="any" data-f="quantity" value="${it.quantity === undefined ? 1 : it.quantity}"></div>
      <div class="col-5 col-md-3"><label class="form-label small">Unit price</label><input class="form-control form-control-sm" type="number" min="0" step="0.01" data-f="unitPrice" value="${it.unitPrice === undefined ? '' : it.unitPrice}"></div>
      <div class="col-3 col-md-1 d-grid"><button type="button" class="btn btn-sm btn-outline-danger" data-remove-line aria-label="Remove line"><i class="bi bi-x-lg" aria-hidden="true"></i></button></div>
    </div>`;
  }

  async function editor({ projectId, quotation, basedOn }) {
    let meta = { itemTypes: ['Service fee', 'Third-party cost'], defaultCurrency: '' };
    try { ({ data: meta } = await Api.call('getQuotations', { projectId })); } catch (e) { /* defaults are fine */ }
    const q = quotation || {};
    const items = q.items && q.items.length ? q.items : [{ type: 'Service fee' }];
    const title = basedOn ? 'New version of ' + q.number : quotation ? 'Edit draft ' + q.number : 'New quotation';
    const m = UI.modal({
      title, size: 'xl',
      body: html`<form id="bt-q-edit" novalidate>
        <div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="qe-title">Title</label><input class="form-control" id="qe-title" name="title" maxlength="150" data-rules="required" value="${q.title || ''}" placeholder="e.g. Property inspection and report"></div>
          <div class="col-6 col-md-3"><label class="form-label" for="qe-cur">Currency</label><input class="form-control" id="qe-cur" name="currency" maxlength="3" data-rules="required" value="${q.currency || meta.defaultCurrency || ''}" placeholder="GMD"></div>
          <div class="col-6 col-md-3"><label class="form-label" for="qe-valid">Valid until <span class="text-muted fw-normal">(optional)</span></label><input class="form-control" type="date" id="qe-valid" name="validUntil" value="${(q.validUntil || '').substring(0, 10)}"></div></div>
        <div class="mb-3"><label class="form-label" for="qe-scope">Scope of work</label><textarea class="form-control" id="qe-scope" name="scope" rows="3" maxlength="4000" data-rules="required">${q.scope || ''}</textarea></div>
        <div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="qe-del">Deliverables</label><textarea class="form-control" id="qe-del" name="deliverables" rows="2" maxlength="4000">${q.deliverables || ''}</textarea></div>
          <div class="col-md-6"><label class="form-label" for="qe-time">Timeline</label><textarea class="form-control" id="qe-time" name="timeline" rows="2" maxlength="2000">${q.timeline || ''}</textarea></div></div>
        <fieldset class="bt-fieldset"><legend>Price lines</legend>
          <p class="small text-muted">Keep Trust Balance's own fees as "Service fee" and money passed on for the customer (materials, contractors, government fees) as "Third-party cost". Totals are calculated for you.</p>
          <div id="qe-lines">${raw(items.map((it) => lineRow(meta.itemTypes, it)).join(''))}</div>
          <input type="hidden" id="qe-items" name="items"><button type="button" class="btn btn-sm btn-outline-primary" id="qe-add"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Add line</button>
          <p class="mt-2 mb-0 small" id="qe-total" aria-live="polite"></p>
        </fieldset>
        <div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="qe-pay">Payment milestones</label><textarea class="form-control" id="qe-pay" name="paymentSchedule" rows="2" maxlength="2000" placeholder="e.g. 50% on acceptance, 50% on delivery">${q.paymentSchedule || ''}</textarea></div>
          <div class="col-md-6"><label class="form-label" for="qe-terms">Terms and conditions</label><textarea class="form-control" id="qe-terms" name="terms" rows="2" maxlength="6000">${q.terms || ''}</textarea></div></div>
      </form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-q-edit">Save draft</button>'
    });
    const form = m.el.querySelector('form');
    const lines = form.querySelector('#qe-lines');
    const readLines = () => [...lines.querySelectorAll('[data-line]')].map((r) => {
      const v = (f) => r.querySelector(`[data-f="${f}"]`).value;
      return { type: v('type'), description: v('description').trim(), quantity: Number(v('quantity')), unitPrice: v('unitPrice') === '' ? NaN : Number(v('unitPrice')) };
    });
    const showTotal = () => {
      const cur = form.elements.currency.value.toUpperCase();
      let fees = 0; let third = 0;
      readLines().forEach((l) => { const t = (l.quantity || 0) * (l.unitPrice || 0); if (l.type === 'Service fee') fees += t; else third += t; });
      form.querySelector('#qe-total').textContent = `Service fees ${Utils.formatMoney(fees, cur)} · third-party costs ${Utils.formatMoney(third, cur)} · total ${Utils.formatMoney(fees + third, cur)}`;
    };
    form.querySelector('#qe-add').addEventListener('click', () => { lines.insertAdjacentHTML('beforeend', lineRow(meta.itemTypes)); showTotal(); });
    lines.addEventListener('click', (e) => { const b = e.target.closest('[data-remove-line]'); if (b && lines.children.length > 1) { b.closest('[data-line]').remove(); showTotal(); } });
    form.addEventListener('input', showTotal);
    showTotal();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Validation.clearErrors(form);
      if (!Validation.validateForm(form)) return;
      const list = readLines();
      const bad = list.findIndex((l) => !l.description || !(l.quantity > 0) || !(l.unitPrice >= 0));
      if (bad >= 0) { Validation.setFieldError(form.elements.items, `Line ${bad + 1}: give a description, a quantity and a unit price.`); UI.toast('error', `Line ${bad + 1} is incomplete.`); return; }
      const v = Object.fromEntries(new FormData(form).entries());
      delete v.items;
      const params = Object.assign(v, { projectId, items: list });
      if (basedOn) params.basedOn = basedOn; else if (quotation) params.quotationId = quotation.quotationId;
      const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Saving…');
      try {
        const res = await Api.call('saveQuotation', params);
        UI.toast('success', res.message);
        m.close();
        Workspace.invalidate();
        if (onChange) onChange();
        open(res.data.quotationId);
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  return { renderPage, renderProject, open, editor };
})();
