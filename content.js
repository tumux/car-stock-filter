// Adds a floating "Detalus įrangos filtras" button on the supported stock sites.
(function () {
  if (document.getElementById('vwsf-btn')) return;
  const site = { 'stock.volkswagenbaltic.eu': 'vw', 'stock.audi.lt': 'audi' }[location.host] || 'vw';
  const b = document.createElement('button');
  b.id = 'vwsf-btn';
  b.type = 'button';
  b.textContent = '🔍 Detalus įrangos filtras';
  b.style.cssText = [
    'position:fixed', 'right:20px', 'bottom:20px', 'z-index:2147483646',
    'padding:12px 18px', 'border:0', 'border-radius:999px',
    'background:#001e50', 'color:#fff', 'font:600 14px system-ui,sans-serif',
    'box-shadow:0 4px 14px rgba(0,0,0,.3)', 'cursor:pointer'
  ].join(';');
  b.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-filter', site }));
  document.body.appendChild(b);
})();
