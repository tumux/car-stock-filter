// Single source of truth for which host belongs to which site id.
// Loaded by background.js (importScripts), content.js (manifest) and filter.html.
// BMW: bmw.lt embeds the store from bmwstore-lt.quadratura.se in an iframe.
self.VWSF_HOSTS = {
  'stock.volkswagenbaltic.eu': 'vw',
  'stock.audi.lt': 'audi',
  'www.bmw.lt': 'bmw',
  'bmwstore-lt.quadratura.se': 'bmw'
};
