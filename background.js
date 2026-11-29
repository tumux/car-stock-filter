// Opens (or focuses) the filter page for a site ("vw" or "audi").
importScripts('hosts.js');

async function openFilter(site) {
  const url = chrome.runtime.getURL('filter.html?site=' + (site || 'vw'));
  // runtime.getContexts sees our own extension tabs without the "tabs" permission
  // (tabs.query would hide their URLs). The filter keeps its state in the #hash.
  const ctx = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
  const same = ctx.find((c) => c.documentUrl && c.documentUrl.split('#')[0] === url);
  if (same) {
    await chrome.tabs.update(same.tabId, { active: true });
    await chrome.windows.update(same.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
}

// Toolbar icon: open the filter for the site in the current tab, VW otherwise.
chrome.action.onClicked.addListener((tab) => {
  let site = 'vw';
  try { site = self.VWSF_HOSTS[new URL(tab.url).host] || 'vw'; } catch (e) {}
  openFilter(site);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'open-filter') openFilter(msg.site);
});
