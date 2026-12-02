// Single source of truth for which host belongs to which site id.
// Loaded by background.js (importScripts), content.js (manifest) and filter.html.
// Toyota: tokvila.lt is one Toyota dealer's site.
// BMW: bmw.lt embeds the store from bmwstore-lt.quadratura.se in an iframe.
self.CSF_HOSTS = {
  'stock.volkswagenbaltic.eu': 'vw',
  'stock.audi.lt': 'audi',
  'sandelis.skoda.lt': 'skoda',
  'www.bmw.lt': 'bmw',
  'bmwstore-lt.quadratura.se': 'bmw',
  'www.tokvila.lt': 'toyota'
};
