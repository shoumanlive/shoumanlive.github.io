/* Dec 21, 2026 (owner picked "1" after seeing Al Jazeera's footer): a fuller footer for shoumanlive.com
   (Arabic and English): logo, a row of follow icons, and short sections that open and close.
   Same id (#about) so menu links keep working. Free, no tracking. */
(function () {
  'use strict';
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var foot = en ? document.querySelector('body > footer, footer.wrap') : document.getElementById('about');
  if (!foot || foot.dataset.slFoot) return;
  foot.dataset.slFoot = '1';

  var icons = [
    ['Telegram', 'https://t.me/shoumanm', 'M9.8 15.6 9.6 19c.4 0 .6-.2.8-.4l2-1.9 4.1 3c.8.4 1.3.2 1.5-.7l2.7-12.7c.3-1.1-.4-1.6-1.2-1.3L3.7 11.1c-1.1.4-1.1 1-.2 1.3l4.1 1.3 9.6-6c.5-.3.9-.1.5.2z'],
    ['TikTok', 'https://www.tiktok.com/@mustafa.shouman8', 'M16.6 2h-3.4v13.4a2.9 2.9 0 1 1-2.1-2.8V9.1a6.3 6.3 0 1 0 5.5 6.3V8.6a8 8 0 0 0 4.6 1.5V6.7a4.6 4.6 0 0 1-4.6-4.7z'],
    ['X', 'https://x.com/ShoumanLive', 'M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8zM16.7 19.2h1.7L7.3 4.7H5.5z'],
    ['Facebook', 'https://www.facebook.com/profile.php?id=61576618283696', 'M14 8.5V6.6c0-.9.6-1.1 1-1.1h2.5V2H14c-3.6 0-4.4 2.7-4.4 4.4v2.1H7.5V12h2.1v10H14V12h3l.4-3.5z']
  ];

  var L = en ? {
    name: 'Shouman Live', follow: 'Follow Shouman Live on:',
    about: 'News from Jordan, Palestine and the region, with video and live coverage.',
    groups: [
      ['About us', [['Latest news', '#latest'], ['News videos', '#videos'], ['Interviews', '#mustafa'], ['Library', '#library'], ['العربية', '/']]],
      ['Contact us', [['Message us on Telegram', 'https://t.me/shoumanm'], ['Message us on X', 'https://x.com/ShoumanLive']]],
      ['Our platforms', [['Telegram channel', 'https://t.me/shoumanm'], ['TikTok', 'https://www.tiktok.com/@mustafa.shouman8'], ['Facebook', 'https://www.facebook.com/profile.php?id=61576618283696'], ['X', 'https://x.com/ShoumanLive']]]
    ],
    top: 'Back to top ↑'
  } : {
    name: 'شومان لايف', follow: 'تابع شومان لايف على:',
    about: 'أخبار الأردن وفلسطين والمنطقة، بالفيديو والتغطية المباشرة.',
    groups: [
      ['من نحن', [['آخر الأخبار', '#latest'], ['فلسطين', '#palestine'], ['الأردن', '#jordan'], ['اللقاءات', '#interviews'], ['المكتبة', '#books'], ['الأرشيف والخريطة', '#news-desk'], ['English', '/en/']]],
      ['تواصل معنا', [['راسلنا على تلغرام', 'https://t.me/shoumanm'], ['راسلنا على X', 'https://x.com/ShoumanLive']]],
      ['منصاتنا', [['قناة تلغرام', 'https://t.me/shoumanm'], ['تيك توك', 'https://www.tiktok.com/@mustafa.shouman8'], ['فيسبوك', 'https://www.facebook.com/profile.php?id=61576618283696'], ['X', 'https://x.com/ShoumanLive']]]
    ],
    top: 'العودة إلى الأعلى ↑'
  };

  // English keeps its translation note, in small print.
  var note = '';
  if (en) { var p = foot.querySelector('p'); if (p) note = p.innerHTML; }

  var css =
    '.sl-foot{display:block!important;text-align:center;background:#0b0e13;border-top:2px solid #d6ae5c;padding:34px 0 calc(110px + env(safe-area-inset-bottom));margin-top:40px;color:#e8ebf0;font-family:Tajawal,system-ui,sans-serif}' +
    '.sl-foot .sl-f-in{max-width:760px;margin:0 auto;padding:0 18px}' +
    '.sl-foot img.sl-f-logo{width:64px;height:64px;display:block;margin:0 auto 10px;opacity:.9}' +
    '.sl-foot .sl-f-name{display:block;font-size:22px;font-weight:900;color:#f3dca5;margin-bottom:6px}' +
    '.sl-foot .sl-f-about{margin:0 auto 22px;color:#aab2bf;font-size:15px;line-height:1.7}' +
    '.sl-foot .sl-f-follow{margin:0 0 14px;font-size:16px;font-weight:800}' +
    '.sl-foot .sl-f-icons{display:flex;justify-content:center;gap:14px;flex-wrap:wrap;margin-bottom:26px}' +
    '.sl-foot .sl-f-icons a{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:#ffffff0d;border:1px solid #ffffff22;color:#cfd4dc}' +
    '.sl-foot .sl-f-icons a:hover{background:#c8102e;color:#fff;border-color:#c8102e}' +
    '.sl-foot .sl-f-icons svg{width:22px;height:22px;fill:currentColor;stroke:none}' +
    '.sl-foot details{border-top:1px solid #ffffff1f;text-align:start}' +
    '.sl-foot details:last-of-type{border-bottom:1px solid #ffffff1f}' +
    '.sl-foot summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:16px 2px;font-size:18px;font-weight:800}' +
    '.sl-foot summary::-webkit-details-marker{display:none}' +
    '.sl-foot summary:after{content:"";width:8px;height:8px;border:solid #d6ae5c;border-width:0 2px 2px 0;transform:rotate(45deg);margin-top:-4px;transition:transform .2s}' +
    '.sl-foot details[open] summary:after{transform:rotate(225deg);margin-top:4px}' +
    '.sl-foot .sl-f-links{display:flex;flex-direction:column;padding:0 14px 14px}' +
    '.sl-foot .sl-f-links a{color:#cfd4dc;text-decoration:none;padding:9px 0;font-size:16px;font-weight:600}' +
    '.sl-foot .sl-f-links a:hover{color:#f3dca5}' +
    '.sl-foot .sl-f-top{display:inline-block;margin-top:22px;color:#f3dca5;text-decoration:none;font-weight:800}' +
    '.sl-foot .sl-f-note{margin-top:18px;color:#8b93a1;font-size:12px;line-height:1.6}.sl-foot .sl-f-note a{color:#aab2bf}' +
    '@media(min-width:900px){.sl-foot{padding-bottom:40px}}';

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  var st = el('style'); st.textContent = css; document.head.appendChild(st);

  var box = el('div', 'sl-f-in');
  var logo = el('img', 'sl-f-logo'); logo.src = '/assets/mark.svg'; logo.alt = ''; logo.onerror = function () { logo.remove(); };
  box.appendChild(logo);
  box.appendChild(el('b', 'sl-f-name', L.name));
  box.appendChild(el('p', 'sl-f-about', L.about));
  box.appendChild(el('p', 'sl-f-follow', L.follow));
  var row = el('div', 'sl-f-icons');
  icons.forEach(function (i) {
    var a = el('a'); a.href = i[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', i[0]); a.title = i[0];
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + i[2] + '"/></svg>';
    row.appendChild(a);
  });
  box.appendChild(row);
  // Dec 22, 2026 (owner): the opening sections (من نحن / تواصل معنا / منصاتنا) were removed; logo, follow icons and back-to-top stay.
  [].forEach(function (g) {
    var d = el('details'); d.appendChild(el('summary', '', g[0]));
    var links = el('div', 'sl-f-links');
    g[1].forEach(function (l) {
      var a = el('a', '', l[0]); a.href = l[1];
      if (l[1].charAt(0) !== '#' && l[1].charAt(0) !== '/') { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      links.appendChild(a);
    });
    d.appendChild(links); box.appendChild(d);
  });
  var top = el('a', 'sl-f-top', L.top); top.href = en ? '#watch' : '#top'; box.appendChild(top);
  // Dec 29, 2026 (owner): short legal line in small print.
  box.appendChild(el('p', 'sl-f-note', en
    ? 'Shouman Live is a digital media platform for news, live broadcasts and commentary. Views expressed by broadcasters, guests and users are their own. Threats, incitement to violence, harassment and unlawful content are not allowed and may be removed.'
    : 'شومان لايف منصة إعلامية رقمية للأخبار والبث المباشر والتعليق. آراء المذيعين والضيوف والمستخدمين تعبّر عن أصحابها. يُمنع التهديد والتحريض على العنف والمضايقة وأي محتوى مخالف للقانون، ويجوز حذفه.'));
  if (note) { var n = el('p', 'sl-f-note'); n.innerHTML = note; box.appendChild(n); }

  foot.className = (foot.className ? foot.className + ' ' : '') + 'sl-foot';
  foot.classList.remove('wrap');
  foot.dir = en ? 'ltr' : 'rtl';
  foot.replaceChildren(box);
})();
