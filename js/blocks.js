/**
 * Trust Balance — Services: the service catalogue in its four divisions and
 * the request form. Services, prices and terms come from the database;
 * nothing is hard-coded here. A request starts as "Submitted"; the team
 * reviews it and sends a quotation before any work or payment.
 */
const Blocks = (() => {
  const { html, raw } = Utils;
  const ICONS = { BUILD: 'bricks', SUPERVISE: 'clipboard-check', BUILD_TO_PLAN: 'rulers', MANAGE: 'house-gear' };
  const DIVISION_ICONS = { 'Property & Construction': 'buildings', 'Business Development & Management': 'briefcase', 'Business Rescue & Advisory': 'life-preserver', 'Errands & Technical Services': 'tools' };
  const iconOf = (b) => ICONS[b.key] || DIVISION_ICONS[b.division] || 'box';

  function price(b) {
    return b.price === null
      ? html`<p class="bt-block__price bt-block__price--unset">${b.priceNote || 'Price on quotation'}</p>`
      : html`<p class="bt-block__price">${Utils.formatMoney(b.price, b.currency)}</p>`;
  }

  function card(b) {
    const asks = b.fields.filter((f) => f.filledBy === 'Client').length;
    return html`<article class="bt-card bt-block">
      <div class="bt-block__icon"><i class="bi bi-${iconOf(b)}" aria-hidden="true"></i></div>
      <h3>${b.name}</h3>
      <p class="bt-block__desc">${b.description}</p>
      ${b.features.length ? raw('<ul class="bt-block__features">' + b.features.map((f) => html`<li>${f}</li>`).join('') + '</ul>') : ''}
      ${b.duration ? raw(html`<p class="small mb-0"><i class="bi bi-clock me-1" aria-hidden="true"></i>${b.duration}</p>`) : ''}
      ${b.responseTime ? raw(html`<p class="small mb-0"><i class="bi bi-stopwatch me-1" aria-hidden="true"></i>Response: ${b.responseTime}</p>`) : ''}
      ${asks ? raw(html`<p class="small text-muted mb-0"><i class="bi bi-card-checklist me-1" aria-hidden="true"></i>${asks} details asked once, when you request it</p>`) : ''}
      ${raw(price(b))}
      ${b.status !== 'Active' ? raw(UI.statusBadge(b.status)) : ''}
      <a class="btn btn-primary" href="#/blocks/${encodeURIComponent(b.blockId)}">${App.can('block.purchase') ? 'See details and request' : 'See details'}</a>
    </article>`;
  }

  function fieldList(fields) {
    return BlockDetails.groups(fields).map(([section, list]) => html`<h3 class="h6 mt-3">${section}</h3><ul class="bt-checklist">${raw(list.map((f) => html`<li>${f.label}${raw(f.type === 'document' ? ' <span class="text-muted small">(file)</span>' : '')}${raw(f.required ? '' : ' <span class="text-muted small">(optional)</span>')}</li>`).join(''))}</ul>`).join('');
  }

  /** One block on its own page: everything about it, what it will ask, and the request form. */
  function page(el, b) {
    const today = new Date().toISOString().substring(0, 10);
    const clientFields = b.fields.filter((f) => f.filledBy === 'Client');
    const staffFields = b.fields.filter((f) => f.filledBy === 'Staff');
    const canBuy = App.can('block.purchase') && b.status === 'Active';
    el.innerHTML = UI.pageHeader({ title: b.name, subtitle: b.description, actions: '<a class="btn btn-outline-primary btn-sm" href="#/blocks"><i class="bi bi-arrow-left me-1" aria-hidden="true"></i>All services</a>' }) + html`
      <div class="bt-grid bt-grid--split mb-4">
        <section class="bt-card" aria-labelledby="h-bk-about"><div class="bt-card__header"><h2 id="h-bk-about">About this service</h2>${raw(b.status !== 'Active' ? UI.statusBadge(b.status) : '')}</div><div class="bt-card__body">
          <dl class="bt-dl mb-3"><dt>Division</dt><dd>${b.division || '—'}</dd><dt>Price</dt><dd>${b.price === null ? (b.priceNote || 'Price on quotation') : Utils.formatMoney(b.price, b.currency)}</dd><dt>Duration</dt><dd>${b.duration || 'To be agreed'}</dd>${raw(b.responseTime ? html`<dt>Response time</dt><dd>${b.responseTime}</dd>` : '')}<dt>Stages</dt><dd>${b.stages.length ? b.stages.length + ' stages, each authorized by you' : 'Agreed with you after review'}</dd></dl>
          ${raw(b.features.length ? '<h3 class="h6">Included</h3><ul class="bt-checklist">' + b.features.map((f) => html`<li>${f}</li>`).join('') + '</ul>' : '')}
          ${raw(b.stages.length ? '<h3 class="h6 mt-3">Stages of the work</h3><ol class="small ps-3 mb-0">' + b.stages.map((s) => html`<li>${s}</li>`).join('') + '</ol>' : '')}
          ${raw(b.terms ? html`<h3 class="h6 mt-3">Terms</h3><p class="small text-muted mb-0" style="white-space:pre-line">${b.terms}</p>` : '')}
        </div></section>
        <section class="bt-card" aria-labelledby="h-bk-need"><div class="bt-card__header"><h2 id="h-bk-need">What to prepare</h2></div><div class="bt-card__body">
          ${raw(clientFields.length ? '<p class="small text-muted mb-0">We ask for these once, in the form below, so the work can start without back-and-forth.</p>' + fieldList(clientFields) : '<p class="small text-muted mb-0">Nothing to prepare: we will contact you after your request.</p>')}
          ${raw(staffFields.length ? '<hr><p class="small text-muted mb-0">Our team then records, on the same page:</p>' + fieldList(staffFields) : '')}
        </div></section>
      </div>
      ${raw(canBuy ? html`<section class="bt-card" aria-labelledby="h-bk-req"><div class="bt-card__header"><h2 id="h-bk-req">Request this service</h2></div><div class="bt-card__body">
        <form id="bt-purchase" novalidate>
          <fieldset class="bt-fieldset"><legend>Your request</legend><div class="row g-3">
            <div class="col-sm-6"><label class="form-label" for="pb-name">Name for this request</label><input class="form-control" id="pb-name" name="projectName" maxlength="150" data-rules="required" placeholder="${b.isBusiness ? 'e.g. Shop business plan' : 'e.g. Family house'}"></div>
            <div class="col-sm-6"><label class="form-label" for="pb-location">Town or area</label><input class="form-control" id="pb-location" name="location" maxlength="200" data-rules="required" placeholder="Town, area or plot reference"></div>
            <div class="col-sm-6"><label class="form-label" for="pb-start">Preferred start date <span class="text-muted fw-normal">(optional)</span></label><input class="form-control" id="pb-start" name="preferredStartDate" type="date" min="${today}"></div>
            <div class="col-sm-6"><label class="form-label" for="pb-urgency">How urgent is it?</label><select class="form-select" id="pb-urgency" name="urgency"><option>Normal</option><option>Urgent</option><option>Emergency</option></select></div>
            <div class="col-12"><label class="form-label" for="pb-desc">What do you need? <span class="text-muted fw-normal">(optional)</span></label><textarea class="form-control" id="pb-desc" name="description" rows="3" maxlength="2000" placeholder="Describe the work, the place and anything we should know."></textarea></div>
          </div></fieldset>
          ${raw(BlockDetails.formSections(clientFields))}
          <div class="form-check mb-3"><input class="form-check-input" type="checkbox" id="pb-consent" name="mediaConsent" value="true"><label class="form-check-label" for="pb-consent">I agree that the team may take photos and videos of the work, and install site cameras where needed, to show me progress. <span class="text-muted">(optional; you can change this later)</span></label></div>
          ${raw(b.terms ? '<div class="form-check mb-3"><input class="form-check-input" type="checkbox" id="pb-terms" name="acceptTerms" value="true" data-rules="required"><label class="form-check-label" for="pb-terms">I accept the terms of this service.</label></div>' : '')}
          <p class="small text-muted">Trust Balance reviews every request and sends you a quotation (scope, price, timeline and terms) for your approval before any work or payment. You will get a reference number now, and can follow it under My Projects.</p>
          <button type="submit" class="btn btn-accent">Send request</button>
        </form></div></section>` : '')}`;
    const form = el.querySelector('#bt-purchase');
    if (!form) return;
    // When subscriptions are required, the form waits until the client has one (the server checks again).
    Subscription.blockNotice().then((notice) => {
      if (notice && form.isConnected) form.closest('.bt-card__body').innerHTML = notice;
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Validation.clearErrors(form);
      if (!Validation.validateForm(form)) return;
      const got = BlockDetails.collect(form, clientFields);
      if (!got) return;
      const v = Object.fromEntries(new FormData(form).entries());
      const btn = form.querySelector('[type=submit]');
      const restore = UI.busy(btn, 'Sending request…');
      let data;
      let message;
      try {
        ({ data, message } = await Api.call('purchaseBlock', {
          blockId: b.blockId, projectName: v.projectName, location: v.location,
          description: v.description, preferredStartDate: v.preferredStartDate, urgency: v.urgency, mediaConsent: !!v.mediaConsent, acceptTerms: !!v.acceptTerms, details: got.values
        }));
      } catch (err) {
        restore();
        if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
        return;
      }
      const failed = await BlockDetails.uploadFiles(data.projectId, got.files, (i, n) => { btn.lastChild.textContent = ` Uploading file ${i} of ${n}…`; });
      if (failed.length) UI.toast('error', 'Your request was sent, but these files did not upload: ' + failed.join('; ') + '. Add them on the Details tab.', 12000);
      else UI.toast('success', message);
      location.hash = '#/projects/' + encodeURIComponent(data.projectId) + '/details';
    });
  }

  async function render(el, blockId) {
    el.innerHTML = UI.pageHeader({ title: 'Services', subtitle: 'Choose the service you need.' }) + UI.skeletonCards(4, '18rem');
    let blocks;
    try {
      ({ data: blocks } = await Api.call('getBlocks'));
    } catch (err) {
      el.innerHTML = UI.errorState(err, 'bt-retry');
      el.querySelector('#bt-retry').addEventListener('click', () => render(el, blockId));
      return;
    }
    if (blockId) {
      const b = blocks.find((x) => x.blockId === blockId);
      if (b) { page(el, b); return; }
    }
    const header = UI.pageHeader({ title: 'Services', subtitle: 'Choose the service you need. Every request gets a reference number, a quotation for your approval and its own workspace where you follow the work.' });
    if (!blocks.length) {
      el.innerHTML = header + '<div class="bt-card">' + UI.emptyState({ icon: 'boxes', title: 'No services available', text: 'Services have not been published yet. Please check back soon.' }) + '</div>';
      return;
    }
    // Grouped by division, in the order the services are listed.
    const groups = [];
    blocks.forEach((b) => {
      const name = b.division || 'Other services';
      let g = groups.find((x) => x.name === name);
      if (!g) groups.push(g = { name, items: [] });
      g.items.push(b);
    });
    const jump = groups.length > 1 ? '<nav class="bt-dash-switch mb-3" aria-label="Divisions">' + groups.map((g, i) => html`<a class="btn btn-sm btn-outline-primary" href="#bt-div-${i}" data-jump="bt-div-${i}">${g.name}</a>`).join('') + '</nav>' : '';
    el.innerHTML = header + jump + groups.map((g, i) => html`<section class="mb-4" aria-labelledby="bt-div-${i}"><h2 class="h5 mb-3" id="bt-div-${i}" tabindex="-1"><i class="bi bi-${DIVISION_ICONS[g.name] || 'box'} me-2" aria-hidden="true"></i>${g.name}</h2><div class="bt-grid bt-grid--cards">${raw(g.items.map(card).join(''))}</div></section>`).join('');
    // The router uses the hash, so jump links scroll instead of navigating.
    el.querySelectorAll('[data-jump]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const t = el.querySelector('#' + a.dataset.jump); t.scrollIntoView({ behavior: 'smooth' }); t.focus({ preventScroll: true }); }));
  }

  return { render };
})();
