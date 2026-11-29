// Adds a floating "Detalus įrangos filtras" button on the supported stock sites.
// The ✕ hides it for good (the toolbar icon keeps working); the filter page can show it again.
(async function () {
  if (document.getElementById('vwsf-btn')) return;
  const { vwsf_hide_btn } = await chrome.storage.local.get('vwsf_hide_btn');
  if (vwsf_hide_btn) return;
  const site = self.VWSF_HOSTS[location.host] || 'vw';

  const wrap = document.createElement('div');
  wrap.id = 'vwsf-btn';
  wrap.style.cssText = [
    'position:fixed', 'right:20px', 'bottom:20px', 'z-index:2147483646', 'display:flex',
    'border-radius:999px', 'background:#001e50', 'box-shadow:0 4px 14px rgba(0,0,0,.3)', 'overflow:hidden'
  ].join(';');
  const btnCss = 'border:0;background:transparent;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer;';

  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = '🔍 Detalus įrangos filtras';
  b.style.cssText = btnCss + 'padding:12px 6px 12px 18px';
  b.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-filter', site }));

  const x = document.createElement('button');
  x.type = 'button';
  x.textContent = '✕';
  x.title = 'Paslėpti mygtuką (filtras lieka pasiekiamas per plėtinio piktogramą)';
  x.setAttribute('aria-label', x.title);
  x.style.cssText = btnCss + 'padding:12px 14px 12px 8px;opacity:.7';
  x.addEventListener('click', async () => {
    await chrome.storage.local.set({ vwsf_hide_btn: true });
    wrap.remove();
  });

  wrap.append(b, x);
  document.body.appendChild(wrap);
})();
