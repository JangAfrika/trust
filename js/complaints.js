/**
 * Trust Balance — complaints and disputes. Customers raise a complaint and
 * follow it with its reference; complaint handlers assign, investigate (with
 * internal or shared notes), decide and resolve it. Customers only ever see
 * their own complaints and the notes shared with them (checked by the server).
 */
const Complaints = (() => {
  const { html, raw } = Utils;

  async function renderPage(el, complaintId) {
    const actions = '<button type="button" class="btn btn-accent btn-sm" data-act="new-complaint"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Raise a complaint</button>';
    const header = UI.pageHeader({ title: 'Complaints', subtitle: 'Every complaint gets a reference, is investigated and receives a written decision.', actions });
    el.innerHTML = header + UI.loadingState('Loading complaints…');
    let d;
    try {
      ({ data: d } = await Api.call('getComplaints'));
    } catch (err) {
      el.innerHTML = header + UI.errorState(err);
      return;
    }
    const rows = d.items.map((c) => html`<tr>
      <td><strong>${c.reference}</strong><div class="small text-muted">${Utils.formatDate(c.createdAt)}</div></td>
      <td>${c.subject}<div class="small text-muted">${c.category}${c.project ? ' · ' + c.project : ''}</div></td>
      ${raw(d.canManage ? html`<td class="small">${c.customer}<div class="text-muted">${c.assignedTo || 'Not assigned'}</div></td>` : '')}
      <td>${raw(UI.statusBadge(c.status))}${raw(c.priority !== 'Normal' ? ' ' + UI.statusBadge(c.priority === 'Urgent' ? 'Urgent' : 'High priority') : '')}${raw(c.overdue ? ' <span class="bt-badge bt-badge--danger">Overdue</span>' : '')}</td>
      <td class="num"><button type="button" class="btn btn-sm btn-outline-primary" data-open-complaint="${c.complaintId}">Open</button></td></tr>`).join('');
    el.innerHTML = header + (d.items.length
      ? '<div class="bt-card bt-table-wrap"><table class="bt-table"><thead><tr><th>Reference</th><th>Subject</th>' + (d.canManage ? '<th>Customer / investigator</th>' : '') + '<th>Status</th><th class="num">Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="bt-card">' + UI.emptyState({ icon: 'emoji-smile', title: 'No complaints', text: d.canManage ? 'Complaints raised by customers appear here.' : 'If something is not right, raise a complaint: you will get a reference and a written answer.' }) + '</div>');
    const reload = () => renderPage(el);
    el.querySelector('[data-act="new-complaint"]').addEventListener('click', () => newComplaint(d, reload));
    el.querySelectorAll('[data-open-complaint]').forEach((b) => b.addEventListener('click', () => open(b.dataset.openComplaint, d, reload)));
    if (complaintId) open(complaintId, d, reload);
  }

  function newComplaint(d, reload, projectId) {
    const m = UI.modal({
      title: 'Raise a complaint', size: 'lg',
      body: html`<form id="bt-cmp" novalidate>
        <div class="row g-3 mb-3"><div class="col-md-6"><label class="form-label" for="cp-cat">What is it about?</label><select class="form-select" id="cp-cat" name="category">${raw(d.categories.map((c) => html`<option>${c}</option>`).join(''))}</select></div>
          <div class="col-md-6"><label class="form-label" for="cp-prj">Project <span class="text-muted fw-normal">(optional)</span></label><select class="form-select" id="cp-prj" name="projectId"><option value="">Not about a project</option>${raw(d.projects.map((p) => html`<option value="${p.projectId}" ${raw(p.projectId === projectId ? 'selected' : '')}>${p.name} (${p.projectId})</option>`).join(''))}</select></div></div>
        <div class="mb-3"><label class="form-label" for="cp-subj">Subject</label><input class="form-control" id="cp-subj" name="subject" maxlength="150" data-rules="required"></div>
        <div class="mb-0"><label class="form-label" for="cp-desc">What happened?</label><textarea class="form-control" id="cp-desc" name="description" rows="5" maxlength="4000" data-rules="required" placeholder="Dates, people involved and what you would like us to do."></textarea><div class="form-text">You can add photos or documents as evidence after it is opened.</div></div>
      </form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-accent" form="bt-cmp">Submit complaint</button>'
    });
    const form = m.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!Validation.validateForm(form)) return;
      const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Sending…');
      try {
        const res = await Api.call('createComplaint', Object.fromEntries(new FormData(form).entries()));
        UI.toast('success', res.message, 9000);
        m.close();
        reload();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  async function open(complaintId, meta, reload) {
    const dr = UI.drawer({ title: 'Complaint', wide: true, body: UI.loadingState('Loading complaint…'), link: '#/complaints/' + complaintId });
    let c;
    try {
      ({ data: c } = await Api.call('getComplaint', { complaintId }));
    } catch (err) {
      dr.body.innerHTML = UI.errorState(err);
      return;
    }
    dr.setTitle('Complaint ' + c.reference);
    const notes = c.notes.map((n) => html`<li class="bt-msg ${n.mine ? 'is-mine' : ''}"><div class="bt-msg__bubble"><p class="bt-msg__who">${n.author}${raw(n.visibility === 'Internal' ? ' <span class="bt-badge bt-badge--neutral">Internal</span>' : '')}</p><p class="bt-msg__text">${n.body}</p>${raw(n.document ? html`<button type="button" class="btn btn-sm btn-outline-primary mt-1" data-doc="${n.document.documentId}"><i class="bi bi-paperclip me-1" aria-hidden="true"></i>${n.document.name}</button>` : '')}<p class="bt-msg__time">${Utils.formatDate(n.at)}</p></div></li>`).join('');
    const manageForm = c.can.manage ? html`<hr><form id="bt-cmp-upd" novalidate><h3 class="h6">Handle this complaint</h3>
      <div class="row g-3 mb-3">
        <div class="col-md-4"><label class="form-label" for="cu-status">Status</label><select class="form-select" id="cu-status" name="status">${raw(meta.statuses.map((s) => html`<option ${raw(s === c.status ? 'selected' : '')}>${s}</option>`).join(''))}</select></div>
        <div class="col-md-4"><label class="form-label" for="cu-prio">Priority</label><select class="form-select" id="cu-prio" name="priority">${raw(meta.priorities.map((s) => html`<option ${raw(s === c.priority ? 'selected' : '')}>${s}</option>`).join(''))}</select></div>
        <div class="col-md-4"><label class="form-label" for="cu-who">Investigator</label><select class="form-select" id="cu-who" name="assignedTo"><option value="">Not assigned</option></select></div>
      </div>
      <div class="mb-3"><label class="form-label" for="cu-dec">Decision</label><select class="form-select" id="cu-dec" name="decision"><option value="">Not decided yet</option>${raw(meta.decisions.map((s) => html`<option ${raw(s === c.decision ? 'selected' : '')}>${s}</option>`).join(''))}</select></div>
      <div class="mb-3"><label class="form-label" for="cu-res">Resolution (sent to the customer)</label><textarea class="form-control" id="cu-res" name="resolution" rows="3" maxlength="4000">${c.resolution || ''}</textarea></div>
      <button type="submit" class="btn btn-primary btn-sm">Save</button></form>` : '';
    dr.body.innerHTML = html`<div class="d-flex flex-wrap justify-content-between gap-2 mb-2"><h3 class="h5 mb-0">${c.subject}</h3><div>${raw(UI.statusBadge(c.status))}${raw(c.overdue ? ' <span class="bt-badge bt-badge--danger">Overdue</span>' : '')}</div></div>
      <dl class="bt-dl mb-3"><dt>Category</dt><dd>${c.category}</dd><dt>Customer</dt><dd>${c.customer}</dd>${raw(c.project ? html`<dt>Project</dt><dd><a href="${Pages.href('projects/' + c.projectId, App.user())}">${c.project}</a></dd>` : '')}<dt>Raised</dt><dd>${Utils.formatDate(c.createdAt)} by ${c.raisedBy}</dd>${raw(c.dueBy ? html`<dt>Answer due by</dt><dd>${Utils.formatDate(c.dueBy)}</dd>` : '')}<dt>Investigator</dt><dd>${c.assignedTo || 'Not assigned yet'}</dd></dl>
      <p style="white-space:pre-line">${c.description}</p>
      ${raw(c.decision || c.resolution ? html`<div class="bt-alert bt-alert--success"><strong>Decision: ${c.decision || 'pending'}</strong>${c.resolution ? raw(html`<p class="mb-0 mt-1" style="white-space:pre-line">${c.resolution}</p>`) : ''}</div>` : '')}
      <h3 class="h6 mt-3">Notes and replies</h3>
      <ol class="bt-msgs bt-msgs--inline list-unstyled">${raw(notes || '<li class="small text-muted">No notes yet.</li>')}</ol>
      ${raw(c.can.note ? html`<form id="bt-cmp-note" novalidate class="mt-2">
        <label class="form-label" for="cn-body">${c.can.manage ? 'Add a note' : 'Reply or add information'}</label><textarea class="form-control" id="cn-body" name="body" rows="2" maxlength="4000" data-rules="required"></textarea>
        <div class="d-flex flex-wrap gap-2 align-items-center mt-2">
          ${raw(c.can.manage ? '<select class="form-select form-select-sm w-auto" name="visibility" aria-label="Who can see it"><option value="Internal">Internal (staff only)</option><option value="Customer">Shared with the customer</option></select>' : '')}
          ${raw(c.can.attach ? '<label class="btn btn-sm btn-outline-primary mb-0" for="cn-file"><i class="bi bi-paperclip me-1" aria-hidden="true"></i>Evidence</label><input class="visually-hidden" type="file" id="cn-file" name="file"><span class="small text-muted" id="cn-file-name"></span>' : '')}
          <button type="submit" class="btn btn-primary btn-sm ms-auto">Add</button></div></form>` : '')}
      ${raw(manageForm)}`;
    dr.body.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', () => Documents.download(b, b.dataset.doc)));
    const again = () => { reload(); };
    const nf = dr.body.querySelector('#bt-cmp-note');
    if (nf) {
      const fi = nf.querySelector('#cn-file');
      if (fi) fi.addEventListener('change', () => { nf.querySelector('#cn-file-name').textContent = fi.files[0] ? fi.files[0].name : ''; });
      nf.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!Validation.validateForm(nf)) return;
        const restore = UI.busy(nf.querySelector('[type=submit]'), 'Saving…');
        try {
          const params = { complaintId, body: nf.elements.body.value, visibility: nf.elements.visibility ? nf.elements.visibility.value : undefined };
          const f = fi && fi.files[0];
          if (f) params.file = { fileName: f.name, mimeType: f.type || 'application/octet-stream', base64: await Utils.readFileBase64(f) };
          const res = await Api.call('addComplaintNote', params, f ? { timeoutMs: APP_CONFIG.uploadTimeoutMs } : undefined);
          UI.toast('success', res.message);
          open(complaintId, meta, reload);
        } catch (err) {
          restore();
          if (!Validation.applyServerErrors(nf, err.fields)) UI.toast('error', err.message);
        }
      });
    }
    const uf = dr.body.querySelector('#bt-cmp-upd');
    if (uf) {
      Api.call('getComplaintHandlers').then(({ data }) => {
        const sel = uf.elements.assignedTo;
        sel.insertAdjacentHTML('beforeend', data.map((u) => html`<option value="${u.userId}" ${raw(u.userId === c.assignedToId ? 'selected' : '')}>${u.name}</option>`).join(''));
      }).catch(() => {});
      uf.addEventListener('submit', async (e) => {
        e.preventDefault();
        Validation.clearErrors(uf);
        const v = Object.fromEntries(new FormData(uf).entries());
        Object.keys(v).forEach((k) => { if (v[k] === '') delete v[k]; });
        const restore = UI.busy(uf.querySelector('[type=submit]'), 'Saving…');
        try {
          const res = await Api.call('updateComplaint', Object.assign({ complaintId }, v));
          UI.toast('success', res.message);
          again();
          open(complaintId, meta, reload);
        } catch (err) {
          restore();
          if (!Validation.applyServerErrors(uf, err.fields)) UI.toast('error', err.message);
        }
      });
    }
  }

  return { renderPage, newComplaint };
})();
