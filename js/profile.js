/**
 * Trust Balance — profile and account settings: details, email choice,
 * a request to close the account, appearance and password.
 */
const Profile = (() => {
  const { html } = Utils;

  async function submit(form, action, values, onSuccess) {
    Validation.clearErrors(form);
    if (!Validation.validateForm(form)) return;
    const restore = UI.busy(form.querySelector('[type=submit]'), 'Saving…');
    try {
      const res = await Api.call(action, values);
      UI.toast('success', res.message);
      onSuccess(res.data);
    } catch (err) {
      if (!Validation.applyServerErrors(form, err.fields)) UI.toast('error', err.message);
    } finally {
      restore();
    }
  }

  async function render(el) {
    el.innerHTML = UI.loadingState('Loading profile…');
    let u;
    try {
      ({ data: u } = await Api.call('getUser'));
    } catch (err) {
      el.innerHTML = UI.errorState(err);
      return;
    }
    el.innerHTML = UI.pageHeader({ title: 'Profile', subtitle: 'Your personal details.' }) + html`
      <div class="bt-grid bt-grid--split">
        <section class="bt-card"><div class="bt-card__header"><h2>Personal details</h2></div><div class="bt-card__body">
          <form id="bt-profile" novalidate>
            <div class="mb-3"><label class="form-label" for="p-fullName">Full name</label><input class="form-control" id="p-fullName" name="fullName" value="${u.fullName || ''}" data-rules="required" maxlength="120" autocomplete="name"></div>
            <div class="mb-3"><label class="form-label" for="p-email">Email</label><input class="form-control" id="p-email" value="${u.email}" disabled aria-describedby="p-email-help"><div class="form-text" id="p-email-help">Contact support to change your email address.</div></div>
            <div class="row g-3 mb-4">
              <div class="col-sm-6"><label class="form-label" for="p-phone">Phone</label><input class="form-control" id="p-phone" name="phone" type="tel" value="${u.phone || ''}" maxlength="40" autocomplete="tel"></div>
              <div class="col-sm-6"><label class="form-label" for="p-country">Country</label><input class="form-control" id="p-country" name="country" value="${u.country || ''}" maxlength="80" autocomplete="country-name"></div>
            </div>
            <button class="btn btn-primary" type="submit">Save changes</button>
          </form>
        </div></section>
        <section class="bt-card"><div class="bt-card__header"><h2>Account</h2></div><div class="bt-card__body">
          <dl class="bt-dl"><dt>Status</dt><dd>${Utils.raw(UI.statusBadge(u.status))}</dd><dt>Account type</dt><dd>${u.accountType || '—'}</dd><dt>Roles</dt><dd>${u.roles.map((r) => r.name).join(', ') || '—'}</dd><dt>User ID</dt><dd><code>${u.userId}</code></dd></dl>
        </div></section>
        <section class="bt-card" aria-labelledby="h-emails"><div class="bt-card__header"><h2 id="h-emails">Emails</h2></div><div class="bt-card__body">
          <form id="bt-emailpref" novalidate>
            <div class="form-check"><input class="form-check-input" type="radio" name="preference" id="ep-all" value="All" ${Utils.raw(u.emailPreference !== 'Essential' ? 'checked' : '')}><label class="form-check-label" for="ep-all">All updates by email</label></div>
            <div class="form-check mb-3"><input class="form-check-input" type="radio" name="preference" id="ep-ess" value="Essential" ${Utils.raw(u.emailPreference === 'Essential' ? 'checked' : '')}><label class="form-check-label" for="ep-ess">Only essential emails: money, approvals, security and complaints</label></div>
            <p class="small text-muted">Everything still appears under Notifications in the app.</p>
            <button class="btn btn-outline-primary btn-sm" type="submit">Save email choice</button>
          </form>
        </div></section>
        <section class="bt-card" aria-labelledby="h-delete"><div class="bt-card__header"><h2 id="h-delete">Close my account</h2></div><div class="bt-card__body">
          ${Utils.raw(u.deletionRequestedAt
            ? html`<p class="small">You asked to close your account on ${Utils.formatDate(u.deletionRequestedAt)}. An administrator will close it once your open projects and payments are settled.</p><button type="button" class="btn btn-outline-primary btn-sm" id="bt-del-cancel">Keep my account</button>`
            : html`<p class="small">You can ask us to close your account. We then remove your name and contact details and stop all sign-in. Financial and audit records are kept, because the law requires it.</p>
              <form id="bt-del" novalidate><div class="mb-2"><label class="form-label" for="dl-reason">Reason <span class="text-muted fw-normal">(optional)</span></label><input class="form-control" id="dl-reason" name="reason" maxlength="1000"></div>
              <div class="mb-3"><label class="form-label" for="dl-pw">Your password</label><input class="form-control" type="password" id="dl-pw" name="password" autocomplete="current-password" data-rules="required"></div>
              <button class="btn btn-outline-danger btn-sm" type="submit">Ask to close my account</button></form>`)}
        </div></section>
      </div>`;
    const form = el.querySelector('#bt-profile');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form).entries());
      submit(form, 'updateProfile', v, (data) => App.setUser(data));
    });
    const ep = el.querySelector('#bt-emailpref');
    ep.addEventListener('submit', (e) => { e.preventDefault(); submit(ep, 'saveEmailPreference', { preference: ep.elements.preference.value }, () => {}); });
    const del = el.querySelector('#bt-del');
    if (del) del.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!Validation.validateForm(del)) return;
      if (!(await UI.confirm({ title: 'Close my account', message: 'Send the request to close your account? You can still use it until an administrator closes it.', confirmLabel: 'Send request', danger: true }))) return;
      submit(del, 'requestAccountDeletion', { password: del.elements.password.value, reason: del.elements.reason.value }, () => render(el));
    });
    const keep = el.querySelector('#bt-del-cancel');
    if (keep) keep.addEventListener('click', async () => {
      const restore = UI.busy(keep, 'Saving…');
      try { const res = await Api.call('cancelAccountDeletion'); UI.toast('success', res.message); render(el); } catch (err) { restore(); UI.toast('error', err.message); }
    });
  }

  function renderSettings(el) {
    el.innerHTML = UI.pageHeader({ title: 'Settings', subtitle: 'Appearance and security for your account.' }) + `
      <section class="bt-card mb-4" style="max-width:36rem" aria-labelledby="h-appearance"><div class="bt-card__header"><h2 id="h-appearance">Appearance</h2></div><div class="bt-card__body">
        <p class="text-muted small mb-3">Choose how Trust Balance looks on this device.</p>
        <div class="bt-theme-pick" role="group" aria-label="Colour mode">
          <button type="button" class="btn btn-outline-primary" data-theme-choice="light"><i class="bi bi-sun" aria-hidden="true"></i>Light</button>
          <button type="button" class="btn btn-outline-primary" data-theme-choice="dark"><i class="bi bi-moon-stars" aria-hidden="true"></i>Dark</button>
          <button type="button" class="btn btn-outline-primary" data-theme-choice="system"><i class="bi bi-display" aria-hidden="true"></i>Same as device</button>
        </div>
      </div></section>
      <section class="bt-card" style="max-width:36rem"><div class="bt-card__header"><h2>Change password</h2></div><div class="bt-card__body">
        <form id="bt-password" novalidate>
          <div class="mb-3"><label class="form-label" for="s-current">Current password</label><input class="form-control" id="s-current" name="currentPassword" type="password" autocomplete="current-password" data-rules="required"></div>
          <div class="mb-3"><label class="form-label" for="s-new">New password</label><input class="form-control" id="s-new" name="newPassword" type="password" autocomplete="new-password" data-rules="required password"><div class="form-text">At least 6 characters, including an uppercase letter, a number and a symbol (like ! @ # ?). Other devices will be signed out.</div></div>
          <div class="mb-4"><label class="form-label" for="s-confirm">Confirm new password</label><input class="form-control" id="s-confirm" name="confirm" type="password" autocomplete="new-password" data-rules="required" data-match="newPassword"></div>
          <button class="btn btn-primary" type="submit">Change password</button>
        </form>
      </div></section>`;
    const markChoice = () => el.querySelectorAll('[data-theme-choice]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === Theme.choice())));
    el.querySelectorAll('[data-theme-choice]').forEach((b) => b.addEventListener('click', () => { Theme.set(b.dataset.themeChoice); markChoice(); }));
    document.addEventListener('bt:theme', markChoice);
    markChoice();
    const form = el.querySelector('#bt-password');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form).entries());
      submit(form, 'changePassword', { currentPassword: v.currentPassword, newPassword: v.newPassword }, () => form.reset());
    });
  }

  return { render, renderSettings };
})();
