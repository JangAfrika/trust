/**
 * Trust Balance — monthly business reports for business management
 * projects: performance summary, sales and expenses (where the contract
 * covers them), staff updates and recommendations. Staff write drafts and
 * publish them; the client sees published reports only (checked by the server).
 */
const BusinessReports = (() => {
  const { html, raw } = Utils;

  async function renderProject(panel, p) {
    panel.innerHTML = UI.loadingState('Loading reports…');
    let d;
    try {
      ({ data: d } = await Api.call('getBusinessReports', { projectId: p.projectId }));
    } catch (err) {
      panel.innerHTML = UI.errorState(err);
      return;
    }
    const add = d.canWrite ? '<div class="d-flex justify-content-end mb-3"><button type="button" class="btn btn-primary btn-sm" data-act="new-report"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>New monthly report</button></div>' : '';
    const card = (r) => {
      const profit = r.sales !== null && r.expenses !== null ? r.sales - r.expenses : null;
      return html`<article class="bt-card mb-3"><div class="bt-card__header"><h2>${monthName(r.period)}</h2><div class="d-flex gap-2 align-items-center">${raw(UI.statusBadge(r.status))}${raw(d.canWrite && r.status === 'Draft' ? html`<button type="button" class="btn btn-sm btn-outline-primary" data-edit-report="${r.reportId}">Edit</button>` : '')}</div></div><div class="bt-card__body">
        ${raw(r.sales !== null || r.expenses !== null ? html`<dl class="bt-dl mb-3">${raw(r.sales !== null ? html`<dt>Sales</dt><dd>${Utils.formatMoney(r.sales, r.currency)}</dd>` : '')}${raw(r.expenses !== null ? html`<dt>Expenses</dt><dd>${Utils.formatMoney(r.expenses, r.currency)}</dd>` : '')}${raw(profit !== null ? html`<dt>Difference</dt><dd class="${profit < 0 ? 'text-danger' : ''}">${Utils.formatMoney(profit, r.currency)}</dd>` : '')}</dl>` : '')}
        <h3 class="h6">Summary</h3><p class="small" style="white-space:pre-line">${r.summary}</p>
        ${raw(r.staffUpdates ? html`<h3 class="h6">Staff</h3><p class="small" style="white-space:pre-line">${r.staffUpdates}</p>` : '')}
        ${raw(r.recommendations ? html`<h3 class="h6">Recommendations</h3><p class="small" style="white-space:pre-line">${r.recommendations}</p>` : '')}
        <p class="small text-muted mb-0">${r.author}${r.publishedAt ? ' · published ' + Utils.formatDate(r.publishedAt) : ' · draft, not visible to the client'}</p>
      </div></article>`;
    };
    panel.innerHTML = add + (d.items.length ? d.items.map(card).join('')
      : '<div class="bt-card">' + UI.emptyState({ icon: 'graph-up-arrow', title: 'No reports yet', text: d.canWrite ? 'Write the monthly report: performance, sales and expenses, staff and recommendations.' : 'Monthly reports on your business will appear here.' }) + '</div>');
    const reload = () => renderProject(panel, p);
    const nb = panel.querySelector('[data-act="new-report"]');
    if (nb) nb.addEventListener('click', () => form(p, d, null, reload));
    panel.querySelectorAll('[data-edit-report]').forEach((b) => b.addEventListener('click', () => form(p, d, d.items.find((r) => r.reportId === b.dataset.editReport), reload)));
  }

  function monthName(period) {
    const [y, m] = String(period).split('-').map(Number);
    if (!y || !m) return period;
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }

  function form(p, d, r, reload) {
    const v = r || {};
    const month = new Date().toISOString().substring(0, 7);
    const m = UI.modal({
      title: r ? 'Edit report' : 'New monthly report', size: 'lg',
      body: html`<form id="bt-brep" novalidate>
        <div class="row g-3 mb-3"><div class="col-md-4"><label class="form-label" for="br-period">Month</label><input class="form-control" type="month" id="br-period" name="period" value="${v.period || month}" data-rules="required"></div>
          <div class="col-md-2"><label class="form-label" for="br-cur">Currency</label><input class="form-control" id="br-cur" name="currency" maxlength="3" value="${v.currency || d.defaultCurrency}"></div>
          <div class="col-md-3"><label class="form-label" for="br-sales">Sales <span class="text-muted fw-normal">(optional)</span></label><input class="form-control" type="number" min="0" step="0.01" id="br-sales" name="sales" value="${v.sales === null || v.sales === undefined ? '' : v.sales}"></div>
          <div class="col-md-3"><label class="form-label" for="br-exp">Expenses <span class="text-muted fw-normal">(optional)</span></label><input class="form-control" type="number" min="0" step="0.01" id="br-exp" name="expenses" value="${v.expenses === null || v.expenses === undefined ? '' : v.expenses}"></div></div>
        <div class="mb-3"><label class="form-label" for="br-sum">Performance summary</label><textarea class="form-control" id="br-sum" name="summary" rows="4" maxlength="6000" data-rules="required">${v.summary || ''}</textarea></div>
        <div class="mb-3"><label class="form-label" for="br-staff">Staff updates</label><textarea class="form-control" id="br-staff" name="staffUpdates" rows="2" maxlength="4000">${v.staffUpdates || ''}</textarea></div>
        <div class="mb-0"><label class="form-label" for="br-rec">Recommendations</label><textarea class="form-control" id="br-rec" name="recommendations" rows="2" maxlength="4000">${v.recommendations || ''}</textarea></div>
      </form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="button" class="btn btn-outline-primary" data-save="draft">Save draft</button><button type="button" class="btn btn-primary" data-save="publish">Publish to the client</button>'
    });
    const f = m.el.querySelector('form');
    m.el.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', async () => {
      Validation.clearErrors(f);
      if (!Validation.validateForm(f)) return;
      const params = Object.fromEntries(new FormData(f).entries());
      ['sales', 'expenses', 'currency'].forEach((k) => { if (params[k] === '') delete params[k]; });
      Object.assign(params, { projectId: p.projectId, publish: b.dataset.save === 'publish' });
      if (r) params.reportId = r.reportId;
      const restore = UI.busy(b, 'Saving…');
      try {
        const res = await Api.call('saveBusinessReport', params);
        UI.toast('success', res.message);
        m.close();
        reload();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(f, err.fields)) UI.toast('error', err.message);
      }
    }));
  }

  return { renderProject };
})();
