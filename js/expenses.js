/**
 * Trust Balance — the Expenses tab of a project: what was spent, with the
 * receipt, checked against the approved budget. Staff on the project record
 * expenses; a finance officer approves, rejects or queries them (never their
 * own). The client sees every expense on their project.
 */
const Expenses = (() => {
  const { html, raw } = Utils;

  async function renderProject(panel, p) {
    panel.innerHTML = UI.loadingState('Loading expenses…');
    let d;
    try {
      ({ data: d } = await Api.call('getExpenses', { projectId: p.projectId }));
    } catch (err) {
      panel.innerHTML = UI.errorState(err);
      return;
    }
    const sum = (status) => d.totals.filter((t) => t.status === status);
    const money = (list) => (list.length ? list.map((t) => Utils.formatMoney(t.amount, t.currency)).join(' + ') : Utils.formatMoney(0, d.budget.currency || d.defaultCurrency));
    const approved = sum('Approved').find((t) => t.currency === d.budget.currency);
    const left = d.budget.approved !== null ? d.budget.approved - (approved ? approved.amount : 0) : null;
    const stats = '<div class="bt-grid bt-grid--stats mb-4">' + [
      UI.statCard({ label: 'Approved budget', value: d.budget.approved !== null ? Utils.formatMoney(d.budget.approved, d.budget.currency) : 'Not set', icon: 'clipboard-check', hint: d.budget.approved !== null ? 'From the accepted quotation' : 'Set when a quotation is accepted' }),
      UI.statCard({ label: 'Approved spending', value: money(sum('Approved')), icon: 'check2-circle', tone: 'green' }),
      UI.statCard({ label: 'Waiting for approval', value: money(sum('Pending').concat(sum('Queried'))), icon: 'hourglass-split', tone: 'gold' }),
      left !== null ? UI.statCard({ label: 'Budget left', value: Utils.formatMoney(left, d.budget.currency), icon: 'piggy-bank', tone: left < 0 ? 'red' : '', hint: left < 0 ? 'Over the approved budget' : '' }) : ''
    ].join('') + '</div>';
    const add = d.can.record ? '<div class="d-flex justify-content-end mb-3"><button type="button" class="btn btn-primary btn-sm" data-act="add-expense"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Record an expense</button></div>' : '';
    const rows = d.items.map((e) => {
      const mine = e.mine;
      const actions = [
        e.receiptDocumentId ? html`<button type="button" class="btn btn-sm btn-outline-primary" data-receipt="${e.receiptDocumentId}"><i class="bi bi-receipt me-1" aria-hidden="true"></i>Receipt</button>` : '',
        d.can.approve && !mine && ['Pending', 'Queried'].includes(e.status) ? html`<button type="button" class="btn btn-sm btn-primary" data-review="${e.expenseId}">Review</button>` : '',
        d.can.record && e.status === 'Queried' ? html`<button type="button" class="btn btn-sm btn-accent" data-answer="${e.expenseId}">Answer query</button>` : ''
      ].join(' ');
      return html`<tr>
        <td><strong>${e.description}</strong><div class="small text-muted">${e.category}${e.stage ? ' · ' + e.stage : ''}${e.paidTo ? ' · paid to ' + e.paidTo : ''}</div>${raw(e.reviewNote ? html`<div class="small"><i class="bi bi-chat-left-text me-1" aria-hidden="true"></i>${e.reviewNote}</div>` : '')}</td>
        <td class="small">${Utils.formatDate(e.date)}<div class="text-muted">${e.recordedBy}</div></td>
        <td class="small">${e.fundedBy}</td>
        <td>${raw(UI.statusBadge(e.status))}${raw(e.reviewedBy ? html`<div class="small text-muted">${e.reviewedBy}</div>` : '')}</td>
        <td class="num">${Utils.formatMoney(e.amount, e.currency)}</td>
        <td class="num">${raw(actions)}</td></tr>`;
    }).join('');
    panel.innerHTML = stats + add + (d.items.length
      ? '<div class="bt-card bt-table-wrap"><table class="bt-table"><thead><tr><th>Expense</th><th>Date</th><th>Paid from</th><th>Status</th><th class="num">Amount</th><th class="num">Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="bt-card">' + UI.emptyState({ icon: 'receipt', title: 'No expenses yet', text: 'Money spent on this project is recorded here with its receipt, so you can check it against the approved budget.' }) + '</div>');
    const reload = () => { Workspace.invalidate(); renderProject(panel, p); };
    const btn = panel.querySelector('[data-act="add-expense"]');
    if (btn) btn.addEventListener('click', () => recordForm(p, d, reload));
    panel.querySelectorAll('[data-receipt]').forEach((b) => b.addEventListener('click', () => Documents.download(b, b.dataset.receipt)));
    panel.querySelectorAll('[data-review]').forEach((b) => b.addEventListener('click', () => reviewForm(d.items.find((x) => x.expenseId === b.dataset.review), reload)));
    panel.querySelectorAll('[data-answer]').forEach((b) => b.addEventListener('click', () => answerForm(d.items.find((x) => x.expenseId === b.dataset.answer), reload)));
  }

  function recordForm(p, d, reload) {
    const today = new Date().toISOString().substring(0, 10);
    const m = UI.modal({
      title: 'Record an expense', size: 'lg',
      body: html`<form id="bt-exp" novalidate>
        <div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="ex-cat">Category</label><select class="form-select" id="ex-cat" name="category">${raw(d.categories.map((c) => html`<option>${c}</option>`).join(''))}</select></div>
          <div class="col-md-6"><label class="form-label" for="ex-stage">Stage</label><select class="form-select" id="ex-stage" name="stageId"><option value="">Whole project</option>${raw(p.stages.map((s) => html`<option value="${s.stageId}">${s.number}. ${s.name}</option>`).join(''))}</select></div></div>
        <div class="mb-3"><label class="form-label" for="ex-desc">What was bought or paid for</label><input class="form-control" id="ex-desc" name="description" maxlength="500" data-rules="required"></div>
        <div class="row g-3 mb-3"><div class="col-6 col-md-4"><label class="form-label" for="ex-amt">Amount</label><input class="form-control" type="number" min="0.01" step="0.01" id="ex-amt" name="amount" data-rules="required"></div>
          <div class="col-6 col-md-2"><label class="form-label" for="ex-cur">Currency</label><input class="form-control" id="ex-cur" name="currency" maxlength="3" data-rules="required" value="${d.defaultCurrency}"></div>
          <div class="col-md-6"><label class="form-label" for="ex-date">Date</label><input class="form-control" type="date" id="ex-date" name="expenseDate" max="${today}" value="${today}" data-rules="required"></div></div>
        <div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="ex-to">Paid to <span class="text-muted fw-normal">(optional)</span></label><input class="form-control" id="ex-to" name="paidTo" maxlength="150"></div>
          <div class="col-md-6"><label class="form-label" for="ex-fund">Paid from</label><select class="form-select" id="ex-fund" name="fundedBy">${raw(d.funding.map((c) => html`<option>${c}</option>`).join(''))}</select></div></div>
        <div class="mb-0"><label class="form-label" for="ex-file">Receipt (photo or PDF)</label><input class="form-control" type="file" id="ex-file" name="file" accept="image/*,application/pdf"><div class="form-text">Strongly recommended: expenses without a receipt are usually queried.</div></div>
      </form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-exp">Record expense</button>'
    });
    const form = m.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Validation.clearErrors(form);
      if (!Validation.validateForm(form)) return;
      const v = Object.fromEntries(new FormData(form).entries());
      delete v.file;
      const file = form.elements.file.files[0];
      if (file && file.size > APP_CONFIG.maxUploadMb * 1024 * 1024) { Validation.setFieldError(form.elements.file, `The file is larger than ${APP_CONFIG.maxUploadMb} MB.`); return; }
      const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Saving…');
      try {
        if (file) v.file = { fileName: file.name, mimeType: file.type || 'application/octet-stream', base64: await Utils.readFileBase64(file) };
        const res = await Api.call('recordExpense', Object.assign(v, { projectId: p.projectId }), { timeoutMs: APP_CONFIG.uploadTimeoutMs });
        UI.toast('success', res.message);
        m.close();
        reload();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  function reviewForm(e, reload) {
    const m = UI.modal({
      title: 'Review expense',
      body: html`<p><strong>${e.description}</strong>: ${Utils.formatMoney(e.amount, e.currency)} (${e.category}, ${e.fundedBy}), recorded by ${e.recordedBy}${e.receiptDocumentId ? '' : '. No receipt attached'}.</p>
        <form id="bt-exp-rev" novalidate>
          <fieldset class="mb-3"><legend class="form-label fs-6">Decision</legend>
            <div class="form-check"><input class="form-check-input" type="radio" name="decision" id="er-a" value="Approved" checked><label class="form-check-label" for="er-a">Approve</label></div>
            <div class="form-check"><input class="form-check-input" type="radio" name="decision" id="er-q" value="Queried"><label class="form-check-label" for="er-q">Query: ask the person who recorded it</label></div>
            <div class="form-check"><input class="form-check-input" type="radio" name="decision" id="er-r" value="Rejected"><label class="form-check-label" for="er-r">Reject</label></div>
          </fieldset>
          <label class="form-label" for="er-note">Note <span class="text-muted fw-normal">(required to query or reject)</span></label><textarea class="form-control" id="er-note" name="note" rows="2" maxlength="1000"></textarea>
        </form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-exp-rev">Save decision</button>'
    });
    const form = m.el.querySelector('form');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      Validation.clearErrors(form);
      const decision = form.elements.decision.value;
      if (decision !== 'Approved' && !form.elements.note.value.trim()) { Validation.setFieldError(form.elements.note, 'Give the reason.'); return; }
      const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Saving…');
      try {
        const res = await Api.call('reviewExpense', { expenseId: e.expenseId, decision, note: form.elements.note.value });
        UI.toast('success', res.message);
        m.close();
        reload();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  function answerForm(e, reload) {
    const m = UI.modal({
      title: 'Answer the query',
      body: html`<p class="small">${e.reviewedBy || 'Finance'} asked: “${e.reviewNote}”</p><form id="bt-exp-ans" novalidate><label class="form-label" for="ea-note">Your answer</label><textarea class="form-control" id="ea-note" name="note" rows="3" maxlength="1000" data-rules="required"></textarea></form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-exp-ans">Send answer</button>'
    });
    const form = m.el.querySelector('form');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!Validation.validateForm(form)) return;
      const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Sending…');
      try {
        const res = await Api.call('answerExpenseQuery', { expenseId: e.expenseId, note: form.elements.note.value });
        UI.toast('success', res.message);
        m.close();
        reload();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  return { renderProject };
})();
