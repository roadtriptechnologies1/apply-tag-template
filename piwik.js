  /* RX-PORT-BODY v32: port of the GTM template Roadtrip Explorer (TEMPLATE_VERSION 32).
   * Fixed for every client and every tag: do not edit per client. Everything per client is in CONFIG above.
   * Piwik PRO parses this code with simple patterns before it runs. So in this file: no quote
   * characters inside comments, no double curly braces anywhere, and never the closing script tag
   * except as the very last line. */
  var PORT_VERSION = 32;

  // Piwik PRO fills a variable that is not a text as the word undefined or null: never send that.
  function val(s) {
    if (s == null) return '';
    s = String(s).replace(/^\s+|\s+$/g, '');
    if (s === 'undefined' || s === 'null' || s === 'false' || s === 'NaN') return '';
    return s;
  }

  // Once per page (apply start / complete): a second data layer event or click must not send again.
  if (CONFIG.oncePerPage) {
    window._rxFired = window._rxFired || {};
    var guardKey = CONFIG.type + '|' + window.location.pathname;
    if (window._rxFired[guardKey]) return;
    window._rxFired[guardKey] = true;
  }

  var ENDPOINT = 'https://events.explorerdash.com/?';
  var LINKER_SCRIPT_URL = 'https://cdn.explorerdash.com/rx-linker.js';

  var COOKIE = {
    SESSION: 'rx_session',
    PARAMS: 'rx_params',
    LINKEDIN: 'li_fat_id',
    FACEBOOK: '_fbc',
    GOOGLE_ADS: '_gcl_aw',
    BILLY: '__BillyPix_uid',
    MICROSOFT_ADS: '_uetmsclkid',
    REDDIT_ADS: '_rdt_cid'
  };

  /* ---------- helpers: replace the GTM sandbox APIs ---------- */

  function getCookie(name) {
    var parts = document.cookie.split(';');
    for (var i = 0; i < parts.length; i++) {
      var c = parts[i];
      while (c.charAt(0) === ' ') c = c.substring(1);
      var eq = c.indexOf('=');
      if (eq > -1 && c.substring(0, eq) === name) {
        return safeDecode(c.substring(eq + 1));
      }
    }
    return undefined;
  }

  function setCookie(name, value, maxAgeSeconds) {
    document.cookie = name + '=' + encodeURIComponent(value) +
      '; path=/; max-age=' + maxAgeSeconds + '; SameSite=Lax; Secure';
  }

  function safeDecode(str) {
    try { return decodeURIComponent(str); } catch (e) { return str; }
  }

  function parseQuery(query) {
    var result = {};
    if (!query) return result;
    if (query.charAt(0) === '?') query = query.substring(1);
    var pairs = query.split('&');
    for (var i = 0; i < pairs.length; i++) {
      var parts = pairs[i].split('=');
      if (!parts[0]) continue;
      var rawKey = parts[0].split('+').join('%20');
      var rawVal = parts.length > 1 ? parts[1].split('+').join('%20') : '';
      result[safeDecode(rawKey).toLowerCase()] = safeDecode(rawVal);
    }
    return result;
  }

  function buildQuery(obj) {
    var parts = [];
    for (var key in obj) {
      if (obj.hasOwnProperty(key) && obj[key] != null && obj[key] !== '') {
        parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(obj[key]));
      }
    }
    return parts.join('&');
  }

  function randomBetween(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function randomId() {
    return randomBetween(1000000, 9999999) + '.' + randomBetween(1000000, 9999999);
  }

  // UTF-8-safe base64, like toBase64 and fromBase64 in GTM
  function toBase64Utf8(str) {
    try { return btoa(unescape(encodeURIComponent(str))); } catch (e) { return ''; }
  }
  function fromBase64Utf8(b64) {
    try { return decodeURIComponent(escape(atob(b64))); } catch (e) { return ''; }
  }

  function base64UrlEncode(str) {
    var b64 = toBase64Utf8(str);
    if (!b64) return '';
    return b64.split('+').join('-').split('/').join('_').split('=').join('');
  }

  function base64UrlDecode(str) {
    if (!str) return '';
    var b64 = str.split('-').join('+').split('_').join('/');
    while (b64.length % 4 !== 0) b64 += '=';
    return fromBase64Utf8(b64);
  }

  /* ---------- consent state and CMP: recorded only, never used to gate ---------- */

  var CONSENT_TYPES = {
    consentAdStorage: 'ad_storage',
    consentAnalyticsStorage: 'analytics_storage',
    consentAdUserData: 'ad_user_data',
    consentAdPersonalization: 'ad_personalization'
  };

  // Replaces isConsentGranted(): reads Google Consent Mode from the google tag state of the page.
  // Like GTM, a type that was never set counts as granted.
  function isConsentGranted(type) {
    try {
      var entries = window.google_tag_data && window.google_tag_data.ics && window.google_tag_data.ics.entries;
      var e = entries && entries[type];
      if (!e) return true;
      if (typeof e.update === 'boolean') return e.update;
      if (typeof e.initial === 'boolean') return e.initial;
      if (typeof e['default'] === 'boolean') return e['default'];
    } catch (err) {}
    return true;
  }

  var CMP_SIGNATURES = [
    { name: 'cookiebot',          globals: ['Cookiebot'],           cookies: ['CookieConsent'] },
    { name: 'onetrust',           globals: ['OneTrust'],            cookies: ['OptanonConsent'] },
    { name: 'usercentrics',       globals: ['UC_UI', '__ucCmp'],    cookies: [] },
    { name: 'didomi',             globals: ['Didomi'],              cookies: ['didomi_token'] },
    { name: 'cookieyes',          globals: ['getCkyConsent'],       cookies: ['cookieyes-consent'] },
    { name: 'cookiehub',          globals: ['cookiehub'],           cookies: ['cookiehub'] },
    { name: 'cookie_information', globals: ['CookieInformation'],   cookies: ['CookieInformationConsent'] },
    { name: 'cookiefirst',        globals: ['CookieFirst'],         cookies: ['cookiefirst-consent'] },
    { name: 'cookie_script',      globals: ['CookieScript'],        cookies: ['CookieScriptConsent'] },
    { name: 'complianz',          globals: [],                      cookies: ['cmplz_banner-status'] },
    { name: 'borlabs',            globals: ['BorlabsCookie'],       cookies: ['borlabs-cookie'] },
    { name: 'axeptio',            globals: ['axeptioSettings'],     cookies: ['axeptio_cookies'] },
    { name: 'osano',              globals: ['Osano'],               cookies: ['osano_consentmanager'] },
    { name: 'trustarc',           globals: ['truste'],              cookies: ['notice_behavior'] },
    { name: 'iubenda',            globals: ['_iub'],                cookies: [] },
    { name: 'klaro',              globals: ['klaro'],               cookies: ['klaro'] },
    { name: 'sourcepoint',        globals: ['_sp_'],                cookies: [] },
    { name: 'tcf_other',          globals: ['__tcfapi'],            cookies: ['euconsent-v2'] }
  ];

  function detectCmp() {
    for (var i = 0; i < CMP_SIGNATURES.length; i++) {
      var cmp = CMP_SIGNATURES[i];
      for (var c = 0; c < cmp.cookies.length; c++) {
        if (getCookie(cmp.cookies[c]) !== undefined) return cmp.name;
      }
      for (var g = 0; g < cmp.globals.length; g++) {
        if (window[cmp.globals[g]]) return cmp.name;
      }
    }
    return 'none';
  }

  /* ---------- main logic: 1:1 with the GTM template ---------- */

  var storageDays = Number(CONFIG.urlParamsStorageDurationDays) || 90;
  var SESSION_MAX_AGE = 30 * 60;
  var PARAMS_MAX_AGE = storageDays * 24 * 60 * 60;

  var urlParams = parseQuery(window.location.search);
  var cookies = {
    session: getCookie(COOKIE.SESSION),
    params: getCookie(COOKIE.PARAMS),
    linkedin: getCookie(COOKIE.LINKEDIN),
    facebook: getCookie(COOKIE.FACEBOOK),
    googleAds: getCookie(COOKIE.GOOGLE_ADS),
    billy: getCookie(COOKIE.BILLY),
    microsoftAds: getCookie(COOKIE.MICROSOFT_ADS),
    redditAds: getCookie(COOKIE.REDDIT_ADS)
  };

  var sessionId = cookies.session;
  var storedParams = cookies.params ? parseQuery(cookies.params) : {};

  // Cross-domain receiver: take _rx_linker from the raw query, then validate its structure
  var rawQuery = window.location.search.replace(/^\?/, '');
  var linkerEncoded = '';
  var rawPairs = rawQuery.split('&');
  for (var li = 0; li < rawPairs.length; li++) {
    if (rawPairs[li].indexOf('_rx_linker=') === 0) {
      linkerEncoded = rawPairs[li].split('=')[1];
    }
  }

  if (linkerEncoded && linkerEncoded.length < 4000) {
    var linkerDecoded = base64UrlDecode(safeDecode(linkerEncoded));
    if (linkerDecoded && linkerDecoded.charAt(0) === '{' &&
        linkerDecoded.charAt(linkerDecoded.length - 1) === '}') {
      var parsedLinker = null;
      try { parsedLinker = JSON.parse(linkerDecoded); } catch (e) {}
      if (parsedLinker && typeof parsedLinker === 'object') {
        if (parsedLinker.s && typeof parsedLinker.s === 'string') sessionId = parsedLinker.s;
        if (parsedLinker.p && typeof parsedLinker.p === 'object') storedParams = parsedLinker.p;
      }
    }
  }

  if (!sessionId) sessionId = randomId();
  setCookie(COOKIE.SESSION, sessionId, SESSION_MAX_AGE);

  if (urlParams.gclid) {
    urlParams.utm_source = 'google';
    urlParams.utm_medium = 'cpc';
  }

  var rawReferrer = document.referrer || '';
  var referrerQuery = rawReferrer.indexOf('?') > -1 ? rawReferrer.split('?')[1] : '';
  var referrerParams = parseQuery(referrerQuery);

  if (referrerParams.gclid) {
    referrerParams.utm_source = 'google';
    referrerParams.utm_medium = 'cpc';
  }

  // UTMs: current URL > referrer > stored. A new utm_source is a new touch: clear all stored UTM keys.
  // jm_id (Jobmatix click id) and rdt_cid (Reddit Ads click id) belong to the same touch.
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'jm_id', 'rdt_cid'];

  if (urlParams.utm_source || referrerParams.utm_source) {
    for (var c = 0; c < UTM_KEYS.length; c++) {
      delete storedParams[UTM_KEYS[c]];
    }
  }

  for (var i = 0; i < UTM_KEYS.length; i++) {
    var key = UTM_KEYS[i];
    if (urlParams[key]) {
      storedParams[key] = urlParams[key];
    } else if (referrerParams[key]) {
      storedParams[key] = referrerParams[key];
    }
  }

  setCookie(COOKIE.PARAMS, buildQuery(storedParams), PARAMS_MAX_AGE);
  var utm = storedParams;

  var postData = {
    type: CONFIG.type,
    templateVersion: PORT_VERSION,
    roadtripClientUuid: CONFIG.roadtripClientUuid,
    roadtripUniqueId: randomId(),
    atsJobId: val(CONFIG.atsJobId),
    atsJobTitle: val(CONFIG.atsJobTitle),
    atsApplicationId: val(CONFIG.atsApplicationId),
    facebookId: cookies.facebook,
    linkedInId: cookies.linkedin,
    googleAdsGclid: cookies.googleAds,
    billyPixUid: cookies.billy,
    microsoftAdsMsclkid: cookies.microsoftAds,
    // The Reddit pixel keeps rdt_cid in _rdt_cid; without the pixel, use the rdt_cid stored with the UTMs.
    redditAdsRdtCid: cookies.redditAds || utm.rdt_cid,
    utmSource: utm.utm_source,
    utmMedium: utm.utm_medium,
    utmCampaign: utm.utm_campaign,
    utmTerm: utm.utm_term,
    utmContent: utm.utm_content,
    utmId: utm.utm_id,
    clientApplicationTimestamp: Date.now(),
    jobmatixId: val(CONFIG.jobmatixId) || utm.jm_id,
    sessionId: sessionId,
    currentUrl: window.location.href,
    pageTitle: document.title,
    referrer: rawReferrer,
    cmp: detectCmp()
  };

  for (var cKey in CONSENT_TYPES) {
    if (CONSENT_TYPES.hasOwnProperty(cKey)) {
      postData[cKey] = isConsentGranted(CONSENT_TYPES[cKey]) ? 'granted' : 'denied';
    }
  }

  // Search term is only meaningful on search events
  if (CONFIG.type === 'search' && val(CONFIG.searchTerm)) {
    postData.searchTerm = val(CONFIG.searchTerm);
  }

  // rxMatch: the value from CONFIG when filled in. Without one, apply events send the session id and
  // job id joined by a dash, the same value an rx_match push tag gives the ATS. Unlike the GTM template.
  var rxMatch = val(CONFIG.rxMatch);
  if (!rxMatch && (CONFIG.type === 'apply_start' || CONFIG.type === 'apply_complete') && sessionId && postData.atsJobId) {
    rxMatch = sessionId + '-' + postData.atsJobId;
  }
  if (rxMatch) postData.rxMatch = rxMatch;

  // Visitor country and region are optional: only sent when CONFIG fills them in.
  if (val(CONFIG.visitorCountry)) postData.visitorCountry = val(CONFIG.visitorCountry);
  if (val(CONFIG.visitorRegion)) postData.visitorRegion = val(CONFIG.visitorRegion);

  // Event name and value are only meaningful on custom events
  if (CONFIG.type === 'custom') {
    if (val(CONFIG.eventName)) postData.eventName = val(CONFIG.eventName);
    if (val(CONFIG.eventValue)) postData.eventValue = val(CONFIG.eventValue);
  }

  for (var jKey in CONFIG.jobVariables) {
    if (CONFIG.jobVariables.hasOwnProperty(jKey) && val(CONFIG.jobVariables[jKey])) {
      postData[jKey] = val(CONFIG.jobVariables[jKey]);
    }
  }

  // An image request can be cancelled when the page navigates right after the event (apply
  // complete followed by a redirect). When rx-linker.js is loaded it exposes _rxSend, which sends
  // the same GET with fetch keepalive. Otherwise the pixel. transport records which path was used.
  var pixelUrl = ENDPOINT + buildQuery(postData);
  var sentWithKeepalive = false;
  try {
    if (typeof window._rxSend === 'function') {
      sentWithKeepalive = window._rxSend(pixelUrl + '&transport=keepalive') === true;
    }
  } catch (e) {}
  if (!sentWithKeepalive) {
    var pixel = new Image(1, 1);
    pixel.src = pixelUrl + '&transport=pixel';
  }

  /* ---------- cross-domain sender ---------- */

  var linkedDomainsStr = CONFIG.linkedDomains || 'auto';
  var domains = [];
  if (linkedDomainsStr === 'auto') {
    domains.push(window.location.hostname);
  } else {
    var splitDomains = linkedDomainsStr.split(',');
    for (var k = 0; k < splitDomains.length; k++) {
      domains.push(splitDomains[k].replace(/^\s+|\s+$/g, ''));
    }
  }

  window._rxConfig = {
    domains: domains,
    payload: base64UrlEncode(JSON.stringify({ s: sessionId, p: storedParams }))
  };

  if (!document.getElementById('rxLinkerScript')) {
    var linker = document.createElement('script');
    linker.id = 'rxLinkerScript';
    linker.async = true;
    linker.src = LINKER_SCRIPT_URL;
    (document.head || document.body).appendChild(linker);
  }
})();
</script>
