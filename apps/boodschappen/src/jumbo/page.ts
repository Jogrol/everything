/**
 * Draait in de pagina van jumbo.com, met de login van de gebruiker, en praat met dezelfde
 * dienst als de site zelf. Zelfde verzoeken als het Jumbo-script van Thuis.
 * Wijzigt Jumbo de site, dan is dit de plek om na te kijken.
 */
export const HOME = 'https://www.jumbo.com/'

/** Android geeft bij een bericht alleen de herkomst door, zonder slash; oudere WebViews het hele adres. */
export const fromJumbo = (url: string) => /^https:\/\/www\.jumbo\.com(\/|$)/.test(url)

export const pageScript = `(function () {
  if (location.origin !== 'https://www.jumbo.com' || window.__mini) return
  var HEAD = { 'content-type': 'application/json', 'apollographql-client-name': 'JUMBO_WEB-search', 'apollographql-client-version': 'master-v40.13.0-web', 'x-source': 'JUMBO_WEB-search' }
  var HASH = {
    SearchProducts: 'b2e3c85e521bea5f57517c8a46a91ede79b4078bf2fee46c65134f51490bea6a',
    AddBasketItems: 'b3fa7733c84bcb9c0c4b39772c9d51c0fe3e5308c5088db132c6b1878ef19a2a',
    RemoveBasketItems: 'aa2a512f970e67c0233e3d1856f13e63b89545c7a48cd9dcd947acc309cf2221'
  }
  var post = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)) }
  var log = function (text) { post({ log: text }) }
  var ext = function (op) { return { persistedQuery: { version: 1, sha256Hash: HASH[op] } } }
  function refused(text) { var e = new Error(text); e.refused = true; return e }
  // Een verzoek dat blijft hangen moet zelf zeggen waar het bleef
  async function ask(op, url, init) {
    var stop = new AbortController()
    var timer = setTimeout(function () { stop.abort() }, 20000)
    init.headers = HEAD
    init.signal = stop.signal
    var began = Date.now()
    var status = 'geen antwoord'
    try {
      var r = await fetch(url, init)
      status = 'HTTP ' + r.status
      var answer = await json(r)
      var wrong = answer.errors && answer.errors[0] && answer.errors[0].message
      log(op + ' ' + status + ' ' + (Date.now() - began) + ' ms' + (wrong ? ' fout: ' + wrong : ''))
      return answer
    } catch (e) {
      log(op + ' ' + status + ' ' + (Date.now() - began) + ' ms mislukt: ' + (e && e.message || e))
      if (e && e.name === 'AbortError') throw new Error('Jumbo antwoordt niet op ' + op)
      if (e && e.refused) throw refused(op + ': ' + e.message)
      throw new Error(op + ': ' + (e && e.message || e))
    } finally { clearTimeout(timer) }
  }
  async function json(r) {
    try { return await r.json() } catch (e) { throw refused('HTTP ' + r.status) }
  }
  function read(op, variables) {
    var u = new URL('/api/graphql', location.origin)
    u.searchParams.set('operationName', op)
    u.searchParams.set('variables', JSON.stringify(variables))
    u.searchParams.set('extensions', JSON.stringify(ext(op)))
    return ask(op, u.toString(), {})
  }
  function write(op, input) {
    var variables = { orderChannel: 'WEB', shippingCosts: null, voucherCodes: [], input: input }
    return ask(op, '/api/graphql', { method: 'POST', body: JSON.stringify({ operationName: op, variables: variables, extensions: ext(op) }) })
  }
  // Zoals op de pagina "Eerder gekocht" van de site
  var BOUGHT = 'query productListV2Query($productListV2Id: ID!, $pagination: PaginationInput, $sort: String) { productListV2(id: $productListV2Id, sort: $sort) { productsCount items(pagination: $pagination) { product { sku title subtitle brand image category inAssortment price { price promoPrice } availability { isAvailable } } } } }'
  async function boughtPage(offset) {
    var variables = { productListV2Id: 'mostorearlierbought', sort: 'timesBought', pagination: { limit: 24, offset: offset } }
    return data(await ask('EerderGekocht', '/api/graphql', { method: 'POST', body: JSON.stringify({ operationName: 'productListV2Query', query: BOUGHT, variables: variables }) })).productListV2
  }
  function usable(p) { return p && !p.sponsored && p.inAssortment && !(p.availability && p.availability.isAvailable === false) }
  function product(p) {
    var price = p.price || {}
    return { sku: p.sku, title: p.title, image: p.image || null, size: p.subtitle || p.packSizeDisplay || null, cents: price.promoPrice != null ? price.promoPrice : price.price != null ? price.price : null, category: p.category || null, brand: p.brand || null }
  }
  function data(answer) {
    if ((answer.errors && answer.errors.length) || !answer.data) throw refused((answer.errors && answer.errors[0] && answer.errors[0].message) || 'leeg antwoord')
    return answer.data
  }
  // Zo bepaalt de site het zelf: pas na het inloggen bestaan deze twee cookies
  function isLoggedIn() {
    var has = function (name) { return new RegExp('(^|; )' + name + '=[^;]').test(document.cookie) }
    if (has('CdId') && has('CustomerType')) return true
    try { return document.querySelector('#__nuxt').__vue_app__.$nuxt.$user.isAuthenticated.value === true } catch (e) { return false }
  }
  var ops = {
    async loggedIn() {
      return isLoggedIn()
    },
    async search(terms) {
      var found = data(await read('SearchProducts', {
        input: { searchType: 'keyword', searchTerms: terms, friendlyUrl: '', offSet: 0, currentUrl: location.origin + '/producten/', previousUrl: '', bloomreachCookieId: '' },
        shelfTextInput: { searchType: 'keyword', friendlyUrl: '' },
        withFacetChildren: false
      })).searchProducts.products
      return found.filter(usable).slice(0, 24).map(product)
    },
    async bought() {
      var first = await boughtPage(0)
      var rest = []
      for (var at = 24; at < Math.min(first.productsCount, 192); at += 24) rest.push(boughtPage(at))
      var items = (await Promise.all(rest)).reduce(function (all, p) { return all.concat(p.items) }, first.items)
      return items.map(function (i) { return i.product }).filter(usable).map(product)
    },
    async add(lines) {
      return data(await write('AddBasketItems', { lines: lines, type: 'ECOMMERCE' })).addBasketLines.lines.map(function (l) { return { id: l.id, sku: l.sku } })
    },
    async remove(ids) { data(await write('RemoveBasketItems', { ids: ids, type: 'ECOMMERCE' })) }
  }
  var seen = {}
  window.__mini = function (id, op, arg) {
    post({ id: id, got: true })
    // De app herhaalt een vraag tot hij bevestigd is; uitvoeren doen we hem één keer
    if (seen[id]) return
    seen[id] = true
    ops[op](arg).then(
      function (value) { post({ id: id, value: value === undefined ? null : value }) },
      function (e) { post({ id: id, error: String(e && e.message || e), refused: !!(e && e.refused) }) }
    )
  }
  post({ boot: true, log: 'pagina ' + location.pathname + (isLoggedIn() ? ', ingelogd' : ', niet ingelogd') })
})();
true;`
