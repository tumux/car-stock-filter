// Opens (or focuses) the filter page for a site ("vw" or "audi").
const HOST_SITE = { 'stock.volkswagenbaltic.eu': 'vw', 'stock.audi.lt': 'audi' };

async function openFilter(site) {
  const url = chrome.runtime.getURL('filter.html?site=' + (site || 'vw'));
  const tabs = await chrome.tabs.query({ url: chrome.runtime.getURL('filter.html') + '*' });
  const same = tabs.find((t) => t.url === url);
  if (same) {
    await chrome.tabs.update(same.id, { active: true });
    await chrome.windows.update(same.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
}

// Toolbar icon: open the filter for the site in the current tab, VW otherwise.
chrome.action.onClicked.addListener((tab) => {
  let site = 'vw';
  try { site = HOST_SITE[new URL(tab.url).host] || 'vw'; } catch (e) {}
  openFilter(site);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'open-filter') openFilter(msg.site);
});
