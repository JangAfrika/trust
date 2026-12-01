/**
 * Trust Balance — the verified professional network (administration) and
 * the professionals on a project (Team tab). Only verified professionals
 * (identity, qualifications and references checked) can be assigned.
 * Credential files stay private; clients only see name, profession and role.
 */
const Professionals = (() => {
  const { html, raw } = Utils;
  let meta = null;

  const checksText = (x) => [x.checks.identity ? 'identity' : '', x.checks.qualifications ? 'qualifications' : '', x.checks.references ? 'references' : ''].filter(Boolean).join(', ') || 'none yet';
  const stars = (r) => (r === null || r === undefined ? '—' : r + ' / 5');

  async function renderPage(el) {
    const actions = '<button type="button" class="btn btn-primary btn-sm" data-act="add-pro"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Add a professional</button>';
    const header = UI.pageHeader({ title: 'Professionals', subtitle: 'Engineers, contractors, accountants and other partners. Verify them before assigning work.', actions });
    el.innerHTML = header + UI.loadingState('Loading professionals…');
    try {
      ({ data: meta } = await Api.call('getProfessionals'));
    } catch (err) {
      el.innerHTML = header + UI.errorState(err);
      return;
    }
    const rows = meta.items.map((x) => html`<tr>
      <td><strong>${x.name}</strong><div class="small text-muted">${x.profession}${x.company ? ' · ' + x.company : ''}</div></td>
      <td class="small">${x.phone || ''}${raw(x.email ? html`<div>${x.email}</div>` : '')}${raw(x.serviceArea ? html`<div class="text-muted">${x.serviceArea}</div>` : '')}</td>
      <td>${raw(UI.statusBadge(x.status))}<div class="small text-muted">Checked: ${checksText(x)}</div></td>
      <td class="small">${x.jobs} jobs · ${x.completedJobs} done<div>Rating ${stars(x.rating)}</div></td>
      <td class="num"><button type="button" class="btn btn-sm btn-outline-primary" data-open-pro="${x.professionalId}">Open</button></td></tr>`).join('');
    el.innerHTML = header + (meta.items.length
      ? '<div class="bt-card bt-table-wrap"><table class="bt-table"><thead><tr><th>Professional</th><th>Contact</th><th>Verification</th><th>Track record</th><th class="num">Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="bt-card">' + UI.emptyState({ icon: 'person-badge', title: 'No professionals yet', text: 'Add the people and firms you work with, then record their verification.' }) + '</div>');
    const reload = () => renderPage(el);
    el.querySelector('[data-act="add-pro"]').addEventListener('click', () => editForm(null, reload));
    el.querySelectorAll('[data-open-pro]').forEach((b) => b.addEventListener('click', () => open(b.dataset.openPro, reload)));
  }

  function editForm(x, reload) {
    const v = x || {};
    const m = UI.modal({
      title: x ? 'Edit ' + x.name : 'Add a professional', size: 'lg',
      body: html`<form id="bt-pro" novalidate><div class="row g-3">
        <div class="col-md-6"><label class="form-label" for="pr-name">Full name</label><input class="form-control" id="pr-name" name="name" maxlength="120" data-rules="required" value="${v.name || ''}"></div>
        <div class="col-md-6"><label class="form-label" for="pr-prof">Profession</label><select class="form-select" id="pr-prof" name="profession">${raw(meta.professions.map((p) => html`<option ${raw(p === v.profession ? 'selected' : '')}>${p}</option>`).join(''))}</select></div>
        <div class="col-md-6"><label class="form-label" for="pr-co">Company <span class="text-muted fw-normal">(optional)</span></label><input class="form-control" id="pr-co" name="company" maxlength="120" value="${v.company || ''}"></div>
        <div class="col-md-6"><label class="form-label" for="pr-years">Years of experience</label><input class="form-control" type="number" min="0" max="70" id="pr-years" name="experienceYears" value="${v.experienceYears === null || v.experienceYears === undefined ? '' : v.experienceYears}"></div>
        <div class="col-md-6"><label class="form-label" for="pr-phone">Phone</label><input class="form-control" id="pr-phone" name="phone" maxlength="40" value="${v.phone || ''}"></div>
        <div class="col-md-6"><label class="form-label" for="pr-email">Email</label><input class="form-control" type="email" id="pr-email" name="email" data-rules="email" value="${v.email || ''}"></div>
        <div class="col-12"><label class="form-label" for="pr-area">Service area</label><input class="form-control" id="pr-area" name="serviceArea" maxlength="200" value="${v.serviceArea || ''}" placeholder="Towns or regions they cover"></div>
      </div></form>`,
      footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-pro">Save</button>'
    });
    const form = m.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!Validation.validateForm(form)) return;
      const params = Object.fromEntries(new FormData(form).entries());
      if (params.experienceYears === '') delete params.experienceYears;
      if (x) params.professionalId = x.professionalId;
      const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Saving…');
      try {
        const res = await Api.call('saveProfessional', params);
        UI.toast('success', res.message);
        m.close();
        reload();
        open(res.data.professionalId, reload);
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  async function open(id, reload) {
    const dr = UI.drawer({ title: 'Professional', wide: true, body: UI.loadingState('Loading…') });
    let x;
    try {
      ({ data: x } = await Api.call('getProfessional', { professionalId: id }));
    } catch (err) {
      dr.body.innerHTML = UI.errorState(err);
      return;
    }
    dr.setTitle(x.name);
    const chk = (name, label, on) => html`<div class="form-check"><input class="form-check-input" type="checkbox" id="pv-${name}" name="${name}" value="true" ${raw(on ? 'checked' : '')}><label class="form-check-label" for="pv-${name}">${label}</label></div>`;
    dr.body.innerHTML = html`<div class="d-flex flex-wrap justify-content-between gap-2 mb-2"><div><p class="small text-muted mb-1">${x.profession}${x.company ? ' · ' + x.company : ''}</p></div><div class="d-flex gap-2 align-items-start">${raw(UI.statusBadge(x.status))}<button type="button" class="btn btn-sm btn-outline-primary" data-act="edit">Edit</button></div></div>
      <dl class="bt-dl mb-3"><dt>Phone</dt><dd>${x.phone || '—'}</dd><dt>Email</dt><dd>${x.email || '—'}</dd><dt>Service area</dt><dd>${x.serviceArea || '—'}</dd><dt>Experience</dt><dd>${x.experienceYears === null ? '—' : x.experienceYears + ' years'}</dd><dt>Rating</dt><dd>${stars(x.rating)} (${x.jobs} jobs)</dd>${raw(x.verifiedAt ? html`<dt>Verified</dt><dd>${Utils.formatDate(x.verifiedAt)} by ${x.verifiedBy}</dd>` : '')}</dl>
      <section class="mb-3"><h3 class="h6">Verification</h3><form id="bt-pro-ver" novalidate>
        ${raw(chk('identity', 'Identity checked (ID card or passport seen)', x.checks.identity))}${raw(chk('qualifications', 'Qualifications or licences checked', x.checks.qualifications))}${raw(chk('references', 'References or past work checked', x.checks.references))}
        <div class="row g-2 mt-1"><div class="col-md-5"><label class="form-label small" for="pv-status">Status</label><select class="form-select form-select-sm" id="pv-status" name="status">${raw(meta.statuses.map((s) => html`<option ${raw(s === x.status ? 'selected' : '')}>${s}</option>`).join(''))}</select></div>
          <div class="col-md-7"><label class="form-label small" for="pv-notes">Notes</label><input class="form-control form-control-sm" id="pv-notes" name="notes" maxlength="3000" value="${x.verificationNotes || ''}"></div></div>
        <button type="submit" class="btn btn-sm btn-primary mt-2">Save verification</button></form></section>
      <section class="mb-3"><h3 class="h6">Credential files <span class="small text-muted fw-normal">(private)</span></h3>
        ${raw(x.files.length ? '<ul class="list-unstyled small">' + x.files.map((f) => html`<li class="d-flex justify-content-between align-items-center gap-2 mb-1"><span><strong>${f.label}</strong> · ${f.fileName} · ${Utils.formatDate(f.at)}</span><button type="button" class="btn btn-sm btn-outline-primary" data-file="${f.fileId}">Download</button></li>`).join('') + '</ul>' : '<p class="small text-muted">No files yet.</p>')}
        <form id="bt-pro-file" class="row g-2 align-items-end" novalidate><div class="col-md-5"><label class="form-label small" for="pf-label">What is it</label><input class="form-control form-control-sm" id="pf-label" name="label" maxlength="120" data-rules="required" placeholder="e.g. Engineering licence"></div>
          <div class="col-md-5"><label class="form-label small" for="pf-file">File</label><input class="form-control form-control-sm" type="file" id="pf-file" name="file" accept="image/*,application/pdf" data-rules="required"></div><div class="col-md-2 d-grid"><button class="btn btn-sm btn-primary" type="submit">Upload</button></div></form></section>
      <section><h3 class="h6">Assignments</h3>${raw(x.assignments.length ? '<ul class="list-unstyled small">' + x.assignments.map((a) => html`<li class="mb-1"><a href="${Pages.href('projects/' + a.projectId + '/team', App.user())}">${a.project}</a> · ${a.role} · ${a.status}${a.rating ? ' · ' + a.rating + '/5' : ''}${a.note ? ': ' + a.note : ''}</li>`).join('') + '</ul>' : '<p class="small text-muted">Not assigned to any project yet.</p>')}</section>`;
    const again = () => { reload(); open(id, reload); };
    dr.body.querySelector('[data-act="edit"]').addEventListener('click', () => { dr.close(); editForm(x, reload); });
    dr.body.querySelectorAll('[data-file]').forEach((b) => b.addEventListener('click', async () => {
      const restore = UI.busy(b, 'Downloading…');
      try { const { data } = await Api.call('downloadProfessionalFile', { fileId: b.dataset.file }, { timeoutMs: APP_CONFIG.uploadTimeoutMs }); Utils.saveBase64(data.fileName, data.mimeType, data.base64); } catch (err) { UI.toast('error', err.message); } finally { restore(); }
    }));
    const vf = dr.body.querySelector('#bt-pro-ver');
    vf.addEventListener('submit', async (e) => {
      e.preventDefault();
      Validation.clearErrors(vf);
      const restore = UI.busy(vf.querySelector('[type=submit]'), 'Saving…');
      try {
        const res = await Api.call('verifyProfessional', { professionalId: id, identity: vf.elements.identity.checked, qualifications: vf.elements.qualifications.checked, references: vf.elements.references.checked, status: vf.elements.status.value, notes: vf.elements.notes.value });
        UI.toast('success', res.message);
        again();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(vf, err.fields)) UI.toast('error', err.message);
      }
    });
    const ff = dr.body.querySelector('#bt-pro-file');
    ff.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!Validation.validateForm(ff)) return;
      const f = ff.elements.file.files[0];
      const restore = UI.busy(ff.querySelector('[type=submit]'), 'Uploading…');
      try {
        const res = await Api.call('uploadProfessionalFile', { professionalId: id, label: ff.elements.label.value, file: { fileName: f.name, mimeType: f.type || 'application/octet-stream', base64: await Utils.readFileBase64(f) } }, { timeoutMs: APP_CONFIG.uploadTimeoutMs });
        UI.toast('success', res.message);
        again();
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(ff, err.fields)) UI.toast('error', err.message);
      }
    });
  }

  /** Professionals on a project, for the Team tab. Staff with professional.manage can assign and rate. */
  function projectSection(p) {
    const list = (p.professionals || []).map((a) => html`<li class="bt-list__item"><span class="bt-avatar" aria-hidden="true"><i class="bi bi-person-badge"></i></span><div class="bt-list__body"><p class="bt-list__title">${a.name}${raw(a.verified ? ' <span class="bt-badge bt-badge--success"><i class="bi bi-patch-check" aria-hidden="true"></i>Verified</span>' : '')}</p><p class="bt-list__text">${a.profession} · ${a.role} · ${a.status}${a.rating ? ' · rated ' + a.rating + '/5' : ''}${a.phone ? ' · ' + a.phone : ''}</p></div>${raw(p.can.manageProfessionals && a.status === 'Assigned' ? html`<button type="button" class="btn btn-sm btn-outline-primary" data-finish-pro="${a.assignmentId}" data-name="${a.name}">Finish and rate</button>` : '')}</li>`).join('');
    if (!list && !p.can.manageProfessionals) return '';
    return html`<section class="bt-card mt-4" aria-labelledby="h-pros"><div class="bt-card__header"><h2 id="h-pros">Professionals</h2>${raw(p.can.manageProfessionals ? '<button type="button" class="btn btn-sm btn-primary" data-act="assign-pro">Assign a professional</button>' : '')}</div>
      ${raw(list ? `<ul class="bt-list">${list}</ul>` : '<div class="bt-card__body"><p class="small text-muted mb-0">No outside professionals on this project yet.</p></div>')}</section>`;
  }

  function wireProject(p, panel, refresh) {
    const btn = panel.querySelector('[data-act="assign-pro"]');
    if (btn) btn.addEventListener('click', async () => {
      let d;
      try { ({ data: d } = await Api.call('getProfessionals')); } catch (err) { UI.toast('error', err.message); return; }
      const verified = d.items.filter((x) => x.status === 'Verified');
      if (!verified.length) { UI.toast('info', 'No verified professionals yet. Add and verify them under Administration → Professionals.', 8000); return; }
      const m = UI.modal({ title: 'Assign a professional', body: html`<form id="bt-assign-pro" novalidate><div class="mb-3"><label class="form-label" for="ap-who">Professional</label><select class="form-select" id="ap-who" name="professionalId">${raw(verified.map((x) => html`<option value="${x.professionalId}">${x.name} (${x.profession}${x.rating ? ', ' + x.rating + '/5' : ''})</option>`).join(''))}</select></div><div><label class="form-label" for="ap-role">Role on this project</label><input class="form-control" id="ap-role" name="role" maxlength="120" data-rules="required" placeholder="e.g. Structural engineer"></div></form>`, footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-assign-pro">Assign</button>' });
      const form = m.el.querySelector('form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!Validation.validateForm(form)) return;
        const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Assigning…');
        try { const res = await Api.call('assignProfessional', { projectId: p.projectId, professionalId: form.elements.professionalId.value, role: form.elements.role.value }); UI.toast('success', res.message); m.close(); refresh(); } catch (err) { restore(); if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message); }
      });
    });
    panel.querySelectorAll('[data-finish-pro]').forEach((b) => b.addEventListener('click', () => {
      const m = UI.modal({ title: 'Finish assignment: ' + b.dataset.name, body: html`<form id="bt-finish-pro" novalidate><div class="mb-3"><label class="form-label" for="fp-rate">Performance (1 to 5)</label><select class="form-select" id="fp-rate" name="rating"><option value="5">5 – excellent</option><option value="4">4 – good</option><option value="3">3 – acceptable</option><option value="2">2 – poor</option><option value="1">1 – unacceptable</option></select></div><div><label class="form-label" for="fp-note">Note <span class="text-muted fw-normal">(staff only)</span></label><textarea class="form-control" id="fp-note" name="note" rows="2" maxlength="2000"></textarea></div></form>`, footer: '<button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" form="bt-finish-pro">Save</button>' });
      const form = m.el.querySelector('form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const restore = UI.busy(m.el.querySelector('[type=submit]'), 'Saving…');
        try { const res = await Api.call('updateProfessionalAssignment', { assignmentId: b.dataset.finishPro, status: 'Completed', rating: Number(form.elements.rating.value), note: form.elements.note.value }); UI.toast('success', res.message); m.close(); refresh(); } catch (err) { restore(); UI.toast('error', err.message); }
      });
    }));
  }

  return { renderPage, projectSection, wireProject };
})();
