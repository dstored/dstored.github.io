/* Cookie consent and Google Tag Manager.
 *
 * Loaded first in every page's <head>. Nothing that sets a non-essential
 * cookie runs until the visitor says yes:
 *  - Google Consent Mode v2 starts with every type of storage denied.
 *  - Google Tag Manager (GTM-K4QHX44G) only loads once the visitor has
 *    accepted Analytics or Marketing, now or on an earlier visit.
 *  - The choice is kept in the cookie_consent cookie for 12 months (as the
 *    cookie policy says), then the banner asks again. The cookie carries the
 *    date of the choice, and our server (functions/api/consent.js) sets it
 *    again for the time that's left: Safari deletes cookies set from the page
 *    after 7 days, but keeps ones the server sets.
 *  - On storedpayments.com the choice is saved for every storedpayments.com
 *    address, so one choice covers the website and portal.storedpayments.com.
 *    The portal runs its own copy of this banner: keep the cookie's name,
 *    format and VERSION the same in both.
 *
 * Categories match cookie-policy.html: Analytics (analytics_storage) and
 * Marketing (ad_storage, ad_user_data, ad_personalization). Tags added in
 * Tag Manager that aren't Google's own must be given a consent check there.
 * The footer gets a "Cookie preferences" link that reopens the choices.
 */
// HubSpot chat (loaded by Tag Manager) opens inside our own panel instead of
// HubSpot's round bubble: see the chat block at the end of this file. This
// has to be set before HubSpot's script arrives, so it sits at the very top.
window.hsConversationsSettings = { loadImmediately: false, inlineEmbedSelector: '#stored-chat-frame' };

(function () {
  var GTM_ID = 'GTM-K4QHX44G';
  var COOKIE = 'cookie_consent';
  // Bump when the cookie policy changes materially, so everyone is asked again
  // (2: HubSpot added, 18 Nov 2026).
  var VERSION = '2';
  var MAX_AGE = 60 * 60 * 24 * 365; // 12 months
  // Share the choice with the portal (see above). Previews keep their own.
  var SHARED = /(^|\.)storedpayments\.com$/.test(location.hostname);

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'url_passthrough', false);

  // The newest choice wins. For a while a visitor can have two copies: one
  // saved for www only (before 16 Dec 2026) and one for all of storedpayments.com.
  function read() {
    var best = null;
    document.cookie.split(/;\s*/).forEach(function (c) {
      if (c.indexOf(COOKIE + '=') !== 0) return;
      var parts = decodeURIComponent(c.slice(COOKIE.length + 1)).split('|');
      if (parts[0] !== 'v' + VERSION) return;
      var date = /^d\d{8}$/.test(parts[3] || '') ? parts[3] : null;
      if (best && (date || '') < (best.date || '')) return;
      best = { analytics: parts[1] === 'a1', marketing: parts[2] === 'm1', date: date };
    });
    return best;
  }

  function today() {
    return 'd' + new Date().toISOString().slice(0, 10).replace(/-/g, '');
  }

  // Ask our server to set the same cookie, so Safari keeps it for the full
  // 12 months from the choice. Quietly does nothing where there's no server
  // (a local preview) or if the request fails: the page's own copy stands.
  function keep(value) {
    if (location.protocol !== 'https:' || !window.fetch) return;
    try {
      fetch('/api/consent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ value: value }),
        credentials: 'same-origin',
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  function value(choice, date) {
    return ['v' + VERSION, choice.analytics ? 'a1' : 'a0', choice.marketing ? 'm1' : 'm0', date].join('|');
  }

  function store(v, maxAge) {
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    // Remove the old www-only copy, or it would sit alongside the shared one
    if (SHARED) document.cookie = COOKIE + '=; Max-Age=0; Path=/';
    document.cookie = COOKIE + '=' + encodeURIComponent(v) + '; Max-Age=' + maxAge + '; Path=/; SameSite=Lax' + (SHARED ? '; Domain=storedpayments.com' : '') + secure;
    keep(v);
  }

  function write(choice) {
    store(value(choice, today()), MAX_AGE);
  }

  // What's left of the 12 months, in seconds, for a choice made on this date.
  function timeLeft(date) {
    var made = Date.UTC(+date.slice(1, 5), +date.slice(5, 7) - 1, +date.slice(7, 9));
    return Math.min(MAX_AGE, Math.floor((made + MAX_AGE * 1000 - Date.now()) / 1000));
  }

  // Withdrawing consent also clears the cookies the tags left behind.
  function clearTracking(choice) {
    var names = document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); });
    var host = location.hostname.replace(/^www\./, '');
    names.forEach(function (name) {
      var analytics = /^_ga($|_)|^_gid$/.test(name);
      var marketing = /^_gcl_|^_fbp$|^_uet|^_li_|^li_/.test(name);
      if ((analytics && !choice.analytics) || (marketing && !choice.marketing)) {
        ['', '; Domain=' + host, '; Domain=.' + host].forEach(function (d) {
          document.cookie = name + '=; Max-Age=0; Path=/' + d;
        });
      }
    });
  }

  var gtmLoaded = false;
  function loadGtm() {
    if (gtmLoaded) return;
    gtmLoaded = true;
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(s);
  }

  function apply(choice, isUpdate) {
    gtag('consent', 'update', {
      analytics_storage: choice.analytics ? 'granted' : 'denied',
      ad_storage: choice.marketing ? 'granted' : 'denied',
      ad_user_data: choice.marketing ? 'granted' : 'denied',
      ad_personalization: choice.marketing ? 'granted' : 'denied'
    });
    if (isUpdate) {
      window.dataLayer.push({ event: 'consent_update', consent_analytics: choice.analytics, consent_marketing: choice.marketing });
    }
    if (choice.analytics || choice.marketing) loadGtm();
  }

  var saved = read();
  if (saved) {
    apply(saved, false);
    // Save it again for the time that's left, which also moves a choice saved
    // for www only over to the shared cookie. A choice saved before the server
    // kept it has no date: date it today. Once per visit is enough.
    var kept = false;
    try { kept = sessionStorage.getItem('consent_kept') === '1'; sessionStorage.setItem('consent_kept', '1'); } catch (e) {}
    var date = saved.date || today();
    if (!kept && timeLeft(date) > 0) store(value(saved, date), timeLeft(date));
  }

  // ---------- Banner ----------

  var banner, panel, analyticsBox, marketingBox;

  function save(choice) {
    write(choice);
    clearTracking(choice);
    apply(choice, true);
    hide();
  }

  function hide() {
    if (banner) banner.hidden = true;
  }

  function show(openPanel) {
    if (!banner) build();
    var current = read() || { analytics: false, marketing: false };
    analyticsBox.checked = current.analytics;
    marketingBox.checked = current.marketing;
    setPanel(!!openPanel);
    banner.hidden = false;
    if (openPanel) analyticsBox.focus();
  }

  function setPanel(open) {
    panel.hidden = !open;
    banner.querySelector('[data-consent="manage"]').setAttribute('aria-expanded', String(open));
    banner.querySelector('[data-consent="save"]').hidden = !open;
    banner.querySelector('[data-consent="manage"]').hidden = open;
  }

  function build() {
    banner = document.createElement('section');
    banner.className = 'consent';
    banner.setAttribute('aria-labelledby', 'consent-title');
    banner.hidden = true;
    banner.innerHTML =
      '<div class="consent__inner">' +
        '<div class="consent__text">' +
          '<h2 class="consent__title" id="consent-title">Cookies.</h2>' +
          '<p class="consent__body">We use essential cookies to run this site. With your permission we&rsquo;d also like to use analytics cookies to see how the site is used, and marketing cookies to measure our advertising. You can change your mind at any time from the footer. <a href="/cookie-policy">Cookie policy</a></p>' +
        '</div>' +
        '<div class="consent__panel" id="consent-panel" hidden>' +
          '<label class="consent__option consent__option--locked">' +
            '<input type="checkbox" checked disabled>' +
            '<span><strong>Strictly necessary</strong> Needed for the site to work. Always on.</span>' +
          '</label>' +
          '<label class="consent__option">' +
            '<input type="checkbox" data-consent-category="analytics">' +
            '<span><strong>Analytics</strong> Shows us how visitors use the site so we can improve it.</span>' +
          '</label>' +
          '<label class="consent__option">' +
            '<input type="checkbox" data-consent-category="marketing">' +
            '<span><strong>Marketing</strong> Measures how well our advertising works.</span>' +
          '</label>' +
        '</div>' +
        '<div class="consent__actions">' +
          '<button type="button" class="consent__btn consent__btn--accept" data-consent="accept">Accept all</button>' +
          '<button type="button" class="consent__btn" data-consent="reject">Reject all</button>' +
          '<button type="button" class="consent__btn" data-consent="manage" aria-controls="consent-panel" aria-expanded="false">Manage</button>' +
          '<button type="button" class="consent__btn" data-consent="save" hidden>Save choices</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(banner);

    panel = banner.querySelector('.consent__panel');
    analyticsBox = banner.querySelector('[data-consent-category="analytics"]');
    marketingBox = banner.querySelector('[data-consent-category="marketing"]');

    banner.addEventListener('click', function (e) {
      var action = e.target.closest('[data-consent]');
      if (!action) return;
      switch (action.getAttribute('data-consent')) {
        case 'accept': save({ analytics: true, marketing: true }); break;
        case 'reject': save({ analytics: false, marketing: false }); break;
        case 'manage': setPanel(true); analyticsBox.focus(); break;
        case 'save': save({ analytics: analyticsBox.checked, marketing: marketingBox.checked }); break;
      }
    });
  }

  function addFooterLink() {
    var cookies = document.querySelector('.footer__legal a[href$="/cookie-policy"]');
    if (!cookies || document.querySelector('[data-consent-open]')) return;
    var link = document.createElement('button');
    link.type = 'button';
    link.className = 'footer__legal-link consent-open';
    link.setAttribute('data-consent-open', '');
    link.textContent = 'Cookie preferences';
    link.addEventListener('click', function () { show(true); });
    cookies.insertAdjacentElement('afterend', link);
  }

  function start() {
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/css/consent.css?v=2';
    document.head.appendChild(css);
    addFooterLink();
    if (!saved) show(false);
  }

  window.storedConsent = { open: function () { show(true); } };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

/* Conversion events for Tag Manager.
 *
 * Tells Tag Manager when a visitor clicks a key button or sends a lead form.
 * The events wait in the dataLayer and only reach Google Analytics, Google Ads
 * or Microsoft Ads if the visitor has accepted cookies (GTM isn't loaded
 * otherwise). Buttons are recognised by where they go, so new ones are
 * tracked without any change here.
 *  - cta_click:     cta (sign_up, book_a_demo, pricing, custom_quote),
 *                   cta_text and cta_location (header, menu, mobile_menu,
 *                   hero, page, bottom_banner, footer)
 *  - generate_lead: form (book_a_demo, sign_up, contact_sales,
 *                   contact_press, partner). Contact form Support messages
 *                   are not leads. Fired only once HubSpot has accepted the
 *                   form (see js/forms.js).
 */
(function () {
  window.dataLayer = window.dataLayer || [];

  function page(path) {
    return path.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  }

  function ctaFor(link) {
    var url = new URL(link.href, location.href);
    // Sign up buttons go straight to the portal's registration page (at its old
    // address, or portal.storedpayments.com from January 2027)
    if (/^(portal\.storedpayments|s\.joinstored)\.com$/.test(url.hostname) && /\/initialregistration\//.test(url.pathname)) return 'sign_up';
    if (url.origin !== location.origin) return null;
    var path = page(url.pathname);
    if (/custom quote/i.test(link.textContent) || (path === '/contact' && url.searchParams.get('topic') === 'sales')) return 'custom_quote';
    return { '/book-a-demo': 'book_a_demo', '/pricing': 'pricing' }[path] || null;
  }

  function locationOf(el) {
    if (el.closest('.mega-menu')) return 'menu';
    if (el.closest('.mobile-nav')) return 'mobile_menu';
    if (el.closest('header')) return 'header';
    if (el.closest('footer')) return 'footer';
    if (el.closest('.cta-band')) return 'bottom_banner';
    if (el.closest('.hero, .solution-hero')) return 'hero';
    return 'page';
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[href]');
    if (!link) return;
    var cta = ctaFor(link);
    if (!cta) return;
    window.dataLayer.push({
      event: 'cta_click',
      cta: cta,
      cta_text: link.textContent.replace(/\s+/g, ' ').trim(),
      cta_location: locationOf(link)
    });
  }, true);

  // js/forms.js fires stored:lead once HubSpot has accepted a form.
  var leads = {
    'book-a-demo': 'book_a_demo',
    'contact-sales': 'contact_sales',
    'contact-press': 'contact_press',
    'partner': 'partner'
  };
  document.addEventListener('stored:lead', function (e) {
    var name = leads[e.detail && e.detail.form];
    if (name) window.dataLayer.push({ event: 'generate_lead', form: name });
  });
})();

/* Chat button (Danny, 29 Nov 2026).
 * A blurple pressed-paper "Chat" button, bottom right. It only appears once
 * HubSpot's chat is ready (HubSpot loads through Tag Manager, so after the
 * visitor accepts cookies). Clicking it opens HubSpot's chat inside our
 * panel; conversations land in HubSpot's inbox as before. Styles:
 * css/chat.css. */
(function () {
  var ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  var built = false, loaded = false, button, panel;

  function build() {
    if (built) return;
    built = true;
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/css/chat.css?v=4';
    document.head.appendChild(css);

    panel = document.createElement('div');
    panel.className = 'stored-chat-panel';
    panel.id = 'stored-chat-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Chat with Stored');
    panel.hidden = true;
    panel.innerHTML = '<div class="stored-chat-panel__bar"><span>Chat with Stored</span>' +
      '<button type="button" class="stored-chat-panel__close" aria-label="Close chat">' +
      '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>' +
      '<div class="stored-chat-panel__body">' +
      '<div class="stored-chat-panel__status" role="status"><span class="stored-chat-dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<b>Connecting you to our team…</b><span>This only takes a moment.</span></div>' +
      '<div class="stored-chat-panel__frame" id="stored-chat-frame"></div></div>';

    button = document.createElement('button');
    button.type = 'button';
    button.className = 'stored-chat';
    button.setAttribute('aria-controls', 'stored-chat-panel');
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = ICON + '<span>Chat to the team</span>';

    document.body.appendChild(panel);
    document.body.appendChild(button);
    document.documentElement.classList.add('has-stored-chat');
    // Start loading HubSpot's chat straight away, out of sight, so it's
    // ready (or nearly) by the time someone clicks Chat
    setTimeout(startLoading, 1500);

    button.addEventListener('click', function () { toggle(panel.hidden); });
    panel.querySelector('.stored-chat-panel__close').addEventListener('click', function () { toggle(false); button.focus(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { toggle(false); button.focus(); } });
  }

  function toggle(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    button.classList.toggle('is-open', open);
    if (open) startLoading();
  }

  function startLoading() {
    if (loaded || !window.HubSpotConversations) return;
    loaded = true;
    watchLoading();
    window.HubSpotConversations.widget.load();
  }

  // The "connecting" message stays until HubSpot's chat has drawn inside the
  // panel; if it takes too long, it says so and offers email instead
  function watchLoading() {
    var status = panel.querySelector('.stored-chat-panel__status');
    var frame = panel.querySelector('#stored-chat-frame');
    var done = false;
    var finish = function () {
      if (done) return;
      done = true;
      status.classList.add('is-done');
      setTimeout(function () { status.hidden = true; }, 300);
    };
    try { window.HubSpotConversations.on('widgetLoaded', function () { setTimeout(finish, 400); }); } catch (e) {}
    var seen = function () {
      var iframe = frame.querySelector('iframe');
      if (!iframe) return false;
      iframe.addEventListener('load', function () { setTimeout(finish, 600); }, { once: true });
      return true;
    };
    if (!seen() && 'MutationObserver' in window) {
      var mo = new MutationObserver(function () { if (seen()) mo.disconnect(); });
      mo.observe(frame, { childList: true, subtree: true });
    }
    var slow = function () {
      if (done) return;
      status.innerHTML = '<b>Chat is taking longer than usual.</b>' +
        '<span>Keep this open, or email <a href="mailto:hello@joinstored.com">hello@joinstored.com</a> and we&rsquo;ll get back to you.</span>';
    };
    if (!panel.hidden) setTimeout(slow, 12000);
    else button.addEventListener('click', function () { setTimeout(slow, 12000); }, { once: true });
  }

  function ready() {
    if (document.body) build();
    else document.addEventListener('DOMContentLoaded', build);
  }

  if (window.HubSpotConversations) ready();
  else (window.hsConversationsOnReady = window.hsConversationsOnReady || []).push(ready);
})();
