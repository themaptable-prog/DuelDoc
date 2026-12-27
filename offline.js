(() => {
  const options = document.getElementById('btnOptions');
  const install = document.getElementById('installApp');
  const check = document.getElementById('checkUpdate');
  const apply = document.getElementById('applyUpdate');
  const status = document.getElementById('appStatus');
  const scope = new URL('./', document.baseURI).href;
  const scriptURL = new URL('sw.js', scope).href;
  const manifestURL = new URL('manifest.webmanifest', scope).href;
  const repair = document.getElementById('repairApp');
  if (repair && document.querySelector('meta[name="dueldoc-worker"]')) repair.hidden = false;
  const appId = new URL(document.querySelector('meta[name="dueldoc-worker"]') ? '/' : '/DuelDoc/', scope).href;
  const ownWorker = worker => worker?.scriptURL === scriptURL;
  let installed = false;
  let registration, prompt, checking = false, restarting = false, lastCheck = 0;

  function installState() {
    install.disabled = installed;
    install.textContent = installed ? 'Dual Doc installed' : 'Install Dual Doc';
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installed = false;
    prompt = event;
    installState();
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    installed = true;
    install.disabled = true;
    install.textContent = 'Installed';
    status.textContent = 'Dual Doc is installed.';
  });
  async function checkInstalledApp() {
    if (!navigator.getInstalledRelatedApps) return;
    try {
      const apps = await navigator.getInstalledRelatedApps();
      if (!prompt && apps.some(app => app.platform === 'webapp' &&
          app.url && new URL(app.url, scope).href === manifestURL &&
          (!app.id || new URL(app.id, scope).href === appId))) {
        installed = true;
        installState();
      }
    } catch { /* Chrome can still offer installation through beforeinstallprompt. */ }
  }
  checkInstalledApp();
  installState();
  install.onclick = async () => {
    if (!prompt) {
      status.textContent = location.protocol === 'file:' ? 'Open the hosted app in Chrome to install it.' :
        'Open this DuelDoc address in a regular Chrome tab and choose Install Dual Doc when Chrome offers it.';
      return;
    }
    const event = prompt;
    prompt = null;
    try {
      await event.prompt();
      await event.userChoice;
    } catch { status.textContent = 'Open the Chrome menu to install Dual Doc.'; }
  };

  function offerUpdate() {
    if (registration?.scope !== scope || !ownWorker(registration.active) || !ownWorker(registration.waiting)) return;
    apply.hidden = false;
    check.hidden = true;
    options.textContent = 'App • Update';
    options.classList.add('update-ready');
    status.textContent = 'Update ready. Restart when you’re ready to finish this editing session.';
  }
  function clearOffer() {
    apply.hidden = true;
    check.hidden = false;
    options.textContent = 'App';
    options.classList.remove('update-ready');
  }
  function watch(worker) {
    if (!ownWorker(worker)) return;
    const changed = () => {
      if (worker.state === 'installed' && ownWorker(registration.active)) offerUpdate();
      if (worker.state === 'activated' && apply.hidden) status.textContent = 'Ready offline.';
      if (worker.state === 'redundant' && !registration.waiting) {
        status.textContent = 'Download interrupted. Check again when connected.';
      }
    };
    worker.addEventListener('statechange', changed);
    changed();
  }
  async function checkForUpdates(manual = false) {
    if (!registration || checking) return;
    if (registration.waiting) return offerUpdate();
    if (!navigator.onLine) {
      status.textContent = registration.active ? 'Offline. Updates will be checked when you reconnect.' : 'Connect once to prepare offline use.';
      return;
    }
    if (!manual && Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    checking = check.disabled = true;
    if (manual) status.textContent = 'Checking for updates…';
    try {
      await registration.update();
      if (registration.waiting) offerUpdate();
      else if (registration.installing) status.textContent = 'Downloading app files…';
      else if (registration.active) status.textContent = 'Up to date and ready offline.';
    } catch {
      status.textContent = 'Couldn’t check for updates. Try again when connected.';
    } finally { checking = check.disabled = false; }
  }
  apply.onclick = () => {
    if (registration?.scope !== scope || !ownWorker(registration.waiting) || restarting) return;
    if (!window.dispatchEvent(new Event('beforeapprestart', { cancelable: true }))) {
      status.textContent = 'Save both documents before restarting. Draft storage is unavailable or a file operation is in progress.';
      return;
    }
    restarting = apply.disabled = true;
    registration.waiting.postMessage('APPLY_UPDATE');
  };

  if (!('serviceWorker' in navigator) || !window.isSecureContext || location.protocol === 'file:') {
    check.disabled = true;
    status.textContent = 'Open the HTTPS site in Chrome to enable offline use and updates.';
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!ownWorker(navigator.serviceWorker.controller)) return;
    if (restarting) return location.reload();
    clearOffer();
    status.textContent = 'Ready offline.';
  });
  async function register() {
    check.disabled = true;
    status.textContent = 'Preparing offline use…';
    try {
      const candidate = await navigator.serviceWorker.register(scriptURL, { scope, updateViaCache: 'none' });
      if (candidate.scope !== scope) throw Error('Unexpected service worker scope.');
      registration = candidate;
      registration.addEventListener('updatefound', () => watch(registration.installing));
      watch(registration.installing);
      check.disabled = false;
      if (registration.waiting) offerUpdate();
      else if (registration.active) await checkForUpdates(true);
    } catch {
      status.textContent = 'Offline setup failed. Reconnect and try again.';
      check.disabled = false;
    }
  }
  check.onclick = () => registration ? checkForUpdates(true) : register();
  window.addEventListener('online', () => registration ? checkForUpdates(true) : register());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdates(); });
  setInterval(() => { if (!document.hidden) checkForUpdates(); }, 60 * 60 * 1000);
  register();
})();
