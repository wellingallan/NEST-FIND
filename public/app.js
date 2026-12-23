(() => {
  const XY = { Westlands: [140, 90], Parklands: [190, 75], Lavington: [80, 130], Kileleshwa: [125, 130], Kilimani: [130, 170],
    "Lang'ata": [95, 235], Rongai: [55, 278], 'South B': [215, 200], 'South C': [180, 225], Embakasi: [300, 195], Roysambu: [265, 50], Kasarani: [320, 80] };
  let users = [], me, listings = [], msgs = [], leases = [], viewRole, thread = null, draft = null;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const ksh = (n) => `KSh ${Number(n).toLocaleString('en-KE')}`;
  const beds = (n) => (n ? `${n} bedroom` : 'Bedsitter');
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });

  async function api(path, body, method) {
    const res = await fetch(`/api${path}`, { method: method || (body ? 'POST' : 'GET'),
      headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (res.status === 401) location.href = 'login.html';
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed. Try again.');
    return data;
  }
  const run = async (fn) => {
    clearMessage();
    try { await fn(); } catch (e) { showMessage(e.message); }
  };

  function goPage(page) {
    document.querySelectorAll('section').forEach((s) => s.classList.toggle('on', s.id === page));
    document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.page === page));
  }
  // Only swaps the role panels; page navigation is untouched. The server still enforces the account role.
  function setRole(role) {
    viewRole = role;
    ['dash', 'prof'].forEach((p) => ['tenant', 'landlord'].forEach((r) => $(`${p}-${r[0]}`).classList.toggle('on', r === role)));
    document.querySelectorAll('[data-role]').forEach((b) => b.classList.toggle('on', b.dataset.role === role));
    $('add').hidden = me.role !== 'landlord';
    render();
  }

  const photo = (l) => (l.has_photo ? `<img src="/api/listings/${l.id}/photo" alt="${esc(l.title)}">` : '');
  const card = (l) => `<article class="item">${photo(l)}<h3>${esc(l.title)}</h3><div class="price">${ksh(l.rent)} a month</div>
    <p>${esc(l.neighbourhood)}, ${beds(l.bedrooms).toLowerCase()}. Listed by ${esc(l.landlord)}${l.verified ? ' (verified)' : ''}.</p><p>${esc(l.description)}</p>
    ${l.status === 'let' ? '<b>Let</b>' : me.role === 'tenant' ? `<button data-chat="${l.id}">Message landlord</button> <button data-rent="${l.id}">Start lease</button>` : ''}</article>`;

  const threadsOf = () => {
    const map = new Map();
    msgs.forEach((m) => {
      const mine = m.sender_id === me.id;
      const other = mine ? m.recipient_id : m.sender_id;
      const key = `${m.listing_id}:${other}`;
      if (!map.has(key)) map.set(key, { key, listingId: m.listing_id, other, label: `${mine ? m.recipient : m.sender}, ${m.title}` });
    });
    if (thread && !map.has(thread.key)) map.set(thread.key, thread);
    return [...map.values()];
  };

  function renderChat() {
    const all = threadsOf();
    thread = all.find((t) => t.key === thread?.key) || all[0] || null;
    $('threads').innerHTML = all.map((t) => `<button data-thread="${t.key}">${t.key === thread.key ? '● ' : ''}${esc(t.label)}</button>`).join('');
    $('send').hidden = !thread;
    $('chat').innerHTML = !thread ? '<p>No messages yet. Choose a home under Browse to write to its landlord.</p>'
      : msgs.filter((m) => m.listing_id === thread.listingId && [m.sender_id, m.recipient_id].includes(thread.other))
        .map((m) => `<p class="${m.sender_id === me.id ? 'me' : ''}">${esc(m.body)}</p>`).join('');
  }

  // Lease signing: 1 terms, 2 dates, 3 signature.
  function renderWizard() {
    const home = draft && listings.find((l) => l.id === draft.listingId);
    if (!home) {
      $('wizard').innerHTML = `<p>${me.role === 'tenant' ? 'Choose “Start lease” on a home under Browse.' : 'Countersign tenant requests below.'}</p>`;
      return;
    }
    const steps = [
      `<p>${esc(home.title)}, ${esc(home.neighbourhood)}. Rent ${ksh(home.rent)} a month, deposit one month, paid by the 5th. Either side gives one month’s notice.</p>
       <label><input type="checkbox" name="agree" required> I accept these terms</label>`,
      `<label>Start date <input type="date" name="startDate" min="${today()}" value="${draft.startDate || ''}" required></label>
       <label>Months <input type="number" name="months" min="1" max="36" value="${draft.months || 12}" required></label>`,
      `<p>${draft.months} months from ${draft.startDate}. Move-in total: ${ksh(home.rent * 2)}.</p>
       <label>Type your full name to sign <input type="text" name="signature" minlength="3" maxlength="80" required></label>`,
    ];
    $('wizard').innerHTML = `<form class="item" id="step"><h2>Step ${draft.step + 1} of 3</h2>${steps[draft.step]}
      <p><button>${draft.step === 2 ? 'Sign lease' : 'Continue'}</button> <button type="button" data-cancel>Cancel</button></p></form>`;
  }

  function render() {
    const hood = $('f-hood').value, max = Number($('f-rent').value) || Infinity;
    const shown = listings.filter((l) => (!hood || l.neighbourhood === hood) && l.rent <= max && l.status === 'available' && !l.hidden &&
      ($('f-beds').value === '' || Math.min(l.bedrooms, 3) === Number($('f-beds').value)));
    $('cards').innerHTML = shown.map(card).join('') || '<p>No homes match. Widen your filters.</p>';

    const roads = '<path d="M0 60 L150 120 L210 160 L360 250"/><path d="M160 0 L200 150 L40 300"/><path d="M360 30 L200 150"/><text x="200" y="145">CBD</text>';
    $('svg').innerHTML = roads + Object.entries(XY).map(([name, [x, y]]) => {
      const n = shown.filter((l) => l.neighbourhood === name).length;
      return `${n ? `<circle cx="${x}" cy="${y}" r="9" tabindex="0" role="button" aria-label="${esc(name)}, ${n} homes" data-pin="${esc(name)}"/>` : ''}<text x="${x - 20}" y="${y + 20}">${esc(name)}${n ? ` (${n})` : ''}</text>`;
    }).join('');

    renderChat();
    renderWizard();
    $('leases').innerHTML = leases.map((x) => `<div class="item"><b>${esc(x.title)}</b> (${x.status})<br>
      ${esc(x.tenant)} and ${esc(x.landlord)}, ${x.months} months from ${x.start_date} at ${ksh(x.rent)}
      ${me.role === 'landlord' && x.status === 'pending' ? `<p><button data-sign="${x.id}">Countersign</button> <button data-decline="${x.id}">Decline</button></p>` : ''}</div>`).join('') || '<p>No leases yet.</p>';

    const wrong = viewRole !== me.role ? `<p>Your account is a ${me.role} account. Register a ${viewRole} account to use these tools.</p>` : '';
    const active = leases.filter((x) => x.status === 'active'), pending = leases.filter((x) => x.status === 'pending');
    $('dash-t').innerHTML = wrong || `<h2>Your renting</h2><p>${active.length} active and ${pending.length} pending leases.</p>
      <p>Monthly rent: ${ksh(active.reduce((s, x) => s + x.rent, 0))}</p>`;
    const own = listings.filter((l) => l.landlord_id === me.id);
    $('mine').innerHTML = wrong || `<h2>Your homes</h2><p>Monthly rent from active leases: ${ksh(active.reduce((s, x) => s + x.rent, 0))}. ${pending.length} waiting for your signature.</p>` +
      own.map((l) => `<div class="item">${esc(l.title)}, ${ksh(l.rent)} (${l.status}) ${l.status === 'available' ? `<button data-remove="${l.id}">Remove</button>` : ''}
        <label>Photo <input type="file" accept="image/*" data-photo="${l.id}"></label>${l.hidden ? '<b>Hidden by admin</b>' : ''}</div>`).join('');
    $('admin').innerHTML = me.role !== 'admin' ? '' : '<h2>Users</h2>' + users.map((u) => `<div class="item">${esc(u.username)} (${u.role})
      ${u.role === 'landlord' ? `<button data-user="${u.id}" data-key="verified" data-value="${!u.verified}">${u.verified ? 'Remove verification' : 'Verify'}</button>` : ''}
      <button data-user="${u.id}" data-key="suspended" data-value="${!u.suspended}">${u.suspended ? 'Restore' : 'Suspend'}</button></div>`).join('') +
      '<h2>Listings</h2>' + listings.map((l) => `<div class="item">${esc(l.title)}, ${esc(l.landlord)} <button data-hide="${l.id}" data-value="${!l.hidden}">${l.hidden ? 'Show' : 'Hide'}</button></div>`).join('');
    $('who').innerHTML = `<h2>${esc(me.username)}</h2><p>${me.role === 'tenant' ? 'Tenant' : 'Landlord'} account, joined ${new Date(me.created_at).toLocaleDateString('en-KE', { dateStyle: 'long' })}.</p>`;
  }

  async function load() {
    [listings, msgs, leases] = await Promise.all([api('/listings'), api('/messages'), api('/leases')]);
    if (me.role === 'admin') users = await api('/admin/users');
    render();
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, circle');
    if (!t) return;
    const d = t.dataset;
    if (d.page) window.goPage(d.page);
    else if (d.role) window.setRole(d.role);
    else if (d.pin) $('pin').innerHTML = listings.filter((l) => l.neighbourhood === d.pin && l.status === 'available' && !l.hidden).map(card).join('');
    else if (d.chat) {
      const l = listings.find((x) => x.id === Number(d.chat));
      thread = { key: `${l.id}:${l.landlord_id}`, listingId: l.id, other: l.landlord_id, label: `${l.landlord}, ${l.title}` };
      renderChat(); goPage('messages');
    } else if (d.thread) { thread = threadsOf().find((x) => x.key === d.thread); renderChat(); }
    else if (d.rent) { draft = { listingId: Number(d.rent), step: 0 }; renderWizard(); goPage('lease'); }
    else if ('cancel' in d) { draft = null; renderWizard(); }
    else if (d.user) run(async () => { await api(`/admin/users/${d.user}`, { [d.key]: d.value === 'true' }); await load(); });
    else if (d.hide) run(async () => { await api(`/admin/listings/${d.hide}`, { hidden: d.value === 'true' }); await load(); });
    else if (d.remove) run(async () => { await api(`/listings/${d.remove}`, undefined, 'DELETE'); await load(); });
    else if (d.decline) run(async () => { await api(`/leases/${d.decline}/decision`, { accept: false }); await load(); });
    else if (d.sign) {
      // Inline signature field rather than a browser prompt.
      t.parentElement.innerHTML = `<form class="row" data-countersign="${d.sign}"><input name="signature" minlength="3" maxlength="80" required placeholder="Your full name" aria-label="Signature"><button>Sign lease</button></form>`;
    } else if (t.id === 'logout') run(async () => { await postJSON('/logout'); location.href = 'login.html'; });
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.dataset?.pin && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target, data = Object.fromEntries(new FormData(form));
    run(async () => {
      if (form.id === 'send') {
        await api('/messages', { listingId: thread.listingId, recipientId: thread.other, body: data.body });
        form.reset();
      } else if (form.id === 'add') {
        await api('/listings', data);
        form.reset();
      } else if (form.id === 'step') {
        Object.assign(draft, data);
        if (draft.step < 2) { draft.step++; return renderWizard(); }
        await api('/leases', draft);
        draft = null;
      } else if (form.id === 'account') {
        const result = await api('/account', data);
        if (result.loggedOut) return (location.href = 'login.html');
        form.reset();
        me = await api('/me');
        showMessage('Changes saved.', false);
      } else if (form.dataset.countersign) {
        await api(`/leases/${form.dataset.countersign}/decision`, { accept: true, signature: data.signature });
      }
      await load();
    });
  });
  // Shrinks a chosen photo to a JPEG (longest side 900px) before upload.
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (!input.dataset.photo || !input.files[0]) return;
    run(async () => {
      const img = await createImageBitmap(input.files[0]);
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width * scale, height: img.height * scale });
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      await api(`/listings/${input.dataset.photo}/photo`, { jpeg: canvas.toDataURL('image/jpeg', 0.75).split(',')[1] });
      await load();
      showMessage('Photo saved.', false);
    });
  });
  $('f-beds').addEventListener('change', render);
  $('f-hood').addEventListener('change', render);
  $('f-rent').addEventListener('input', render);

  window.goPage = goPage;
  window.setRole = setRole;
  run(async () => {
    me = await api('/me');
    const options = me.neighbourhoods.map((n) => `<option>${esc(n)}</option>`).join('');
    $('f-hood').insertAdjacentHTML('beforeend', options);
    $('add').elements.neighbourhood.innerHTML = options;
    goPage('browse');
    viewRole = me.role;
    await load();
    $('admin-tab').hidden = me.role !== 'admin';
    document.querySelector('.roles').hidden = me.role === 'admin';
    setRole(me.role === 'admin' ? 'tenant' : me.role);
    if (me.role === 'admin') goPage('admin');
    // Pick up new messages without disturbing forms in progress.
    setInterval(() => api('/messages').then((m) => { msgs = m; renderChat(); }).catch(() => {}), 10000);
  });
})();
