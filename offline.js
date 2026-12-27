(() => {
  const el = id => document.getElementById(id);
  const options = el('btnOptions'), install = el('installApp'), check = el('checkUpdate');
  const apply = el('applyUpdate'), status = el('appStatus');
  const hosted = !!document.querySelector('meta[name="dueldoc-worker"]');
  const scope = new URL('./', document.baseURI).href;
  const scriptURL = new URL('sw.js', scope).href;
  const manifestURL = new URL('manifest.webmanifest', scope).href;
  const appId = new URL(hosted ? '/' : '/DuelDoc/', scope).href;
  const installedHere = app => {
    if (app.platform !== 'webapp' || !app.id || !app.url) return false;
    try {
      return new URL(app.url, scope).href === manifestURL && new URL(app.id, location.origin).href === appId;
    } catch { return false; }
  };
  const ownWorker = worker => worker?.scriptURL === scriptURL;
  const ownRegistration = reg => reg?.scope === scope &&
    [reg.active, reg.waiting, reg.installing].every(worker => !worker || ownWorker(worker));
  let registration, prompt, offered, checking = false, restarting = false, lastCheck = 0;
  let installed = false, verified = false;
  const source = el('appSource');
  source.textContent = location.protocol === 'file:' ? 'Local file' : 'Install and updates · ' + scope;
  if (hosted) el('repairApp').hidden = false;

  function installState() {
    install.disabled = installed || !verified;
    install.textContent = installed ? 'Dual Doc installed' : 'Install Dual Doc';
  }
  installState();
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installed = false;
    prompt = event;
    installState();
  });
  window.addEventListener('appinstalled', () => {
    if (!verified) return;
    prompt = null;
    installed = true;
    installState();
    status.textContent = 'Dual Doc is installed.';
  });
  async function checkInstalledApp() {
    if (!navigator.getInstalledRelatedApps) return;
    try {
      const apps = await navigator.getInstalledRelatedApps();
      if (!prompt && apps.some(installedHere)) {
        installed = true;
        installState();
      }
    } catch { /* A native install prompt can still be available. */ }
  }
  install.onclick = async () => {
    if (!verified || installed) return;
    if (!prompt) {
      status.textContent = 'Open ' + scope + ' in a regular Chrome tab. Choose Install Dual Doc only if Chrome shows this app.';
      return;
    }
    const event = prompt;
    prompt = null;
    try {
      await event.prompt();
      await event.userChoice;
    } catch { status.textContent = 'Open the Chrome menu to install Dual Doc.'; }
  };

  function clearOffer() {
    offered = null;
    apply.hidden = true;
    check.hidden = false;
    options.textContent = 'App';
    options.classList.remove('update-ready');
  }
  // A waiting registration alone is insufficient. Ask that exact worker
  // which application, install address and release it is about to activate.
  function identify(worker) {
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const timer = setTimeout(() => finish(null), 4000);
      function finish(data) {
        clearTimeout(timer);
        channel.port1.close();
        resolve(data);
      }
      channel.port1.onmessage = event => finish(event.data);
      try { worker.postMessage('DUELDOC_IDENTITY', [channel.port2]); }
      catch { finish(null); }
    });
  }
  const matches = info => info?.app === 'dueldoc' && info.scope === scope && info.appId === appId &&
    /^\d{4}\.\d{2}\.\d{2}\.\d+$/.test(info.release);
  function refuseUpdate() {
    clearOffer();
    status.textContent = 'Could not verify a Dual Doc update for this address. No restart was requested.';
  }
  async function offerUpdate() {
    if (!ownRegistration(registration) || !registration.active || !registration.waiting) return refuseUpdate();
    const worker = registration.waiting;
    const info = await identify(worker);
    if (worker !== registration.waiting || restarting) return;
    if (!ownRegistration(registration) || !matches(info)) return refuseUpdate();
    offered = {worker, release: info.release};
    apply.hidden = false;
    check.hidden = true;
    options.textContent = 'App • Update';
    options.classList.add('update-ready');
    status.textContent = 'Dual Doc v' + info.release + ' is ready. Restart when you finish editing.';
  }
  function watch(worker) {
    if (!ownWorker(worker)) return;
    const changed = () => {
      if (worker.state === 'installed' && registration.active) offerUpdate();
      if (worker.state === 'activated' && apply.hidden) status.textContent = 'Dual Doc is ready offline.';
      if (worker.state === 'redundant' && !registration.waiting) {
        status.textContent = 'Download interrupted. Check again when connected.';
      }
    };
    worker.addEventListener('statechange', changed);
    changed();
  }
  async function checkForUpdates(manual = false) {
    if (!registration || checking) return;
    if (!ownRegistration(registration)) return refuseUpdate();
    if (registration.waiting) return offerUpdate();
    if (!navigator.onLine) {
      status.textContent = registration.active ? 'Offline. Updates will be checked when you reconnect.' : 'Connect once to prepare offline use.';
      return;
    }
    if (!manual && Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    checking = check.disabled = true;
    if (manual) status.textContent = 'Checking for Dual Doc updates…';
    try {
      await registration.update();
      if (!ownRegistration(registration)) return refuseUpdate();
      if (registration.waiting) await offerUpdate();
      else if (registration.installing) status.textContent = 'Downloading Dual Doc files…';
      else if (registration.active) status.textContent = 'Dual Doc is up to date and ready offline.';
    } catch {
      status.textContent = 'Couldn’t check for updates. Try again when connected.';
    } finally { checking = check.disabled = false; }
  }
  apply.onclick = () => {
    if (restarting) return;
    if (!offered || !ownRegistration(registration) || offered.worker !== registration.waiting) return refuseUpdate();
    if (!window.dispatchEvent(new Event('beforeapprestart', { cancelable: true }))) {
      status.textContent = 'Save both documents before restarting. Draft storage is unavailable or a file operation is in progress.';
      return;
    }
    restarting = apply.disabled = true;
    offered.worker.postMessage({type:'DUELDOC_APPLY', appId, release:offered.release});
  };
  if (!('serviceWorker' in navigator) || !window.isSecureContext || location.protocol === 'file:') {
    check.disabled = true;
    status.textContent = 'Open the HTTPS site in Chrome to enable offline use and updates.';
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!ownWorker(navigator.serviceWorker.controller)) return;
    if (restarting && offered?.worker === navigator.serviceWorker.controller) return location.reload();
    restarting = apply.disabled = false;
    clearOffer();
    status.textContent = 'Dual Doc is ready offline.';
  });
  async function register() {
    check.disabled = true;
    status.textContent = 'Preparing offline use…';
    try {
      if (scope !== appId || document.querySelector('link[rel="manifest"]')?.href !== manifestURL) {
        throw Error('Unexpected app address.');
      }
      const existing = await navigator.serviceWorker.getRegistration(scope);
      if (existing?.scope === scope && !ownRegistration(existing)) return refuseUpdate();
      const response = await fetch(manifestURL, {cache:'no-store', redirect:'error', credentials:'omit'});
      if (!response.ok) throw Error('Manifest unavailable.');
      const manifest = await response.json();
      const launch = new URL(manifest.start_url, manifestURL);
      if (new URL(manifest.id, launch.origin).href !== appId ||
          launch.href !== scope || new URL(manifest.scope, manifestURL).href !== scope ||
          manifest.name !== 'Dual Doc') throw Error('Unexpected install identity.');
      const candidate = await navigator.serviceWorker.register(scriptURL, { scope, updateViaCache: 'none' });
      if (!ownRegistration(candidate)) return refuseUpdate();
      registration = candidate;
      verified = true;
      installState();
      checkInstalledApp();
      registration.addEventListener('updatefound', () => watch(registration.installing));
      watch(registration.installing);
      if (registration.waiting) await offerUpdate();
      else if (registration.active) await checkForUpdates(true);
    } catch {
      status.textContent = 'Could not verify Dual Doc at this address. Reconnect and check for updates.';
    } finally { check.disabled = false; }
  }
  check.onclick = () => registration ? checkForUpdates(true) : register();
  window.addEventListener('online', () => registration ? checkForUpdates(true) : register());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdates(); });
  setInterval(() => { if (!document.hidden) checkForUpdates(); }, 60 * 60 * 1000);
  register();
})();
