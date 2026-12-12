const DISTRICTS = [
  { slug: "lara", name: "Lara", area: "Güzeloba, Şirinyalı, Fener, Çağlayan" },
  { slug: "konyaalti", name: "Konyaaltı", area: "Liman, Hurma, Gürsu, Arapsuyu" },
  { slug: "muratpasa", name: "Muratpaşa", area: "Işıklar, Meltem, Kırcami, Yüksekalan" },
  { slug: "kepez", name: "Kepez", area: "Kültür, Varsak, Dokuma, Özdilek Hattı" },
  { slug: "alanya", name: "Alanya", area: "Mahmutlar, Oba, Tosmur, Kleopatra" },
  { slug: "kemer", name: "Kemer", area: "Göynük, Beldibi, Çamyuva, Tekirova" },
  { slug: "belek", name: "Belek", area: "Kadriye, Boğazkent, Merkez" },
  { slug: "kundu", name: "Kundu", area: "Özlü, Kemerağzı, Sahil Bulvarı" },
  { slug: "side", name: "Side", area: "Kumköy, Evrenseki, Sorgun, Çolaklı" },
  { slug: "manavgat", name: "Manavgat", area: "Bahçelievler, Yukarı Hisar, Şelale" },
  { slug: "kaleici", name: "Kaleiçi", area: "Selçuk, Barbaros, Kılınçarslan" },
  { slug: "serik", name: "Serik", area: "Merkez, Gedik, Orta Mahalle" },
  { slug: "aksu", name: "Aksu", area: "Altıntaş, Macun, Pınarlı, Havalimanı" },
  { slug: "dosemealti", name: "Döşemealtı", area: "Yeniköy, Yeşilbayır, Çıplaklı" },
  { slug: "kas", name: "Kaş", area: "Kalkan, Andifli, Çukurbağ" },
  { slug: "kumluca", name: "Kumluca", area: "Mavikent, Adrasan, Olimpos" },
  { slug: "finike", name: "Finike", area: "Sahilkent, Kum, Turunçova" },
  { slug: "gazipasa", name: "Gazipaşa", area: "Pazarcı, Koru, Havalimanı Hattı" },
];

const SITE_TITLE = "Akdeniz Kent Dergisi";
const SITE_TAGLINE = "Antalya Bölge, Semt ve Güncel Yaşam Notları";
const DEFAULT_TARGET_DOMAIN = "https://www.escort.ltd";

function getSiteOrigin(req) {
  const envUrl = (process.env.SITE_URL || "").trim().replace(/\/+$/, "");
  if (envUrl) return envUrl;
  const host = (req && req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) || "akdeniz-kent-dergisi.vercel.app";
  const proto = (req && req.headers && req.headers["x-forwarded-proto"]) || "https";
  return proto + "://" + host;
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTrDate(iso) {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Europe/Istanbul",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function districtNameBySlug(slug) {
  const found = DISTRICTS.find((d) => d.slug === slug);
  return found ? found.name : "Antalya";
}

function resolveTargetDomain(feed) {
  const raw = (feed && typeof feed.activeDomain === "string" ? feed.activeDomain : "").trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(raw) ? raw : DEFAULT_TARGET_DOMAIN;
}

// Follows 301/302/307/308 redirects across domain switches while preserving x-feed-secret
async function fetchFeed(params = {}) {
  const baseUrl = (process.env.FEED_API_URL || "").trim();
  const secret = (process.env.FEED_SECRET || "").trim();
  if (!baseUrl || !secret) return { ok: false, activeDomain: DEFAULT_TARGET_DOMAIN, posts: [] };
  const u = new URL(baseUrl);
  if (params.slug) u.searchParams.set("slug", params.slug);
  if (params.limit) u.searchParams.set("limit", String(params.limit));

  let currentUrl = u.toString();
  try {
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        headers: { "x-feed-secret": secret, Accept: "application/json" },
        signal: AbortSignal.timeout(9000),
      });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get("location");
        if (!loc) break;
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
      if (!res.ok) return { ok: false, status: res.status, activeDomain: DEFAULT_TARGET_DOMAIN, posts: [] };
      return await res.json();
    }
    return { ok: false, activeDomain: DEFAULT_TARGET_DOMAIN, posts: [] };
  } catch {
    return { ok: false, activeDomain: DEFAULT_TARGET_DOMAIN, posts: [] };
  }
}

function renderLayout({ origin, targetDomain, title, description, canonicalPath, ogType = "website", jsonLd = null, bodyHtml, activeNav = "home" }) {
  const td = (targetDomain || DEFAULT_TARGET_DOMAIN).replace(/\/+$/, "");
  const canonical = origin + canonicalPath;
  const fullTitle = title.includes(SITE_TITLE) ? title : title + " | " + SITE_TITLE;
  const ldScript = jsonLd ? '<script type="application/ld+json">' + JSON.stringify(jsonLd) + "</script>" : "";
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <meta property="og:locale" content="tr_TR" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:site_name" content="${SITE_TITLE}" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  ${ldScript}
  <style>
    :root { --bg:#f8f6f1; --paper:#fff; --ink:#1a2428; --muted:#5a6970; --brand:#0f4c5c; --brand-deep:#09323d; --accent:#b85c38; --border:#e3ded4; }
    * { box-sizing:border-box; }
    html,body { margin:0; padding:0; background:var(--bg); color:var(--ink); font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; line-height:1.68; overflow-x:clip; }
    a { color:var(--brand); text-decoration:none; }
    a:hover { color:var(--accent); text-decoration:underline; }
    .wrap { max-width:1080px; margin:0 auto; padding:0 20px; }
    header.masthead { background:var(--paper); border-bottom:1px solid var(--border); }
    .masthead-top { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:18px 0; flex-wrap:wrap; }
    .brand { display:flex; align-items:center; gap:12px; color:var(--ink); text-decoration:none; }
    .brand-mark { width:42px; height:42px; border-radius:10px; background:var(--brand); color:#f8f6f1; display:grid; place-items:center; font-family:Georgia,serif; font-weight:700; font-size:18px; }
    .brand-name { font-family:Georgia,serif; font-size:21px; font-weight:700; line-height:1.15; color:var(--brand-deep); }
    .brand-sub { font-size:12px; color:var(--muted); }
    nav.main-nav { display:flex; gap:18px; flex-wrap:wrap; font-size:14px; font-weight:600; }
    nav.main-nav a { color:var(--muted); padding:6px 2px; border-bottom:2px solid transparent; }
    nav.main-nav a.active, nav.main-nav a:hover { color:var(--brand); border-bottom-color:var(--accent); text-decoration:none; }
    .region-strip { background:var(--brand-deep); color:#dce8eb; font-size:12.5px; }
    .region-strip .wrap { display:flex; gap:14px; overflow-x:auto; padding-top:9px; padding-bottom:9px; white-space:nowrap; }
    .region-strip a { color:#e8f1f3; font-weight:500; }
    main { padding:30px 0 48px; }
    .hero-card { background:var(--paper); border:1px solid var(--border); border-radius:14px; padding:28px; margin-bottom:26px; border-top:4px solid var(--brand); }
    .kicker { display:inline-block; font-size:11.5px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--accent); margin-bottom:8px; }
    h1,h2,h3 { font-family:Georgia,serif; color:var(--brand-deep); line-height:1.28; margin-top:0; }
    .hero-card h1 { font-size:clamp(24px,3.2vw,34px); margin-bottom:12px; }
    .lead { color:var(--muted); font-size:16px; margin:0 0 18px; }
    .btn { display:inline-block; background:var(--brand); color:#fff; padding:10px 18px; border-radius:8px; font-size:14px; font-weight:600; }
    .btn:hover { background:var(--brand-deep); color:#fff; text-decoration:none; }
    .grid-layout { display:grid; grid-template-columns:minmax(0,1fr) 310px; gap:28px; align-items:start; }
    .posts-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
    .post-card { background:var(--paper); border:1px solid var(--border); border-radius:12px; padding:20px; display:flex; flex-direction:column; gap:10px; }
    .post-meta { font-size:12px; color:var(--muted); display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
    .badge { background:#edf4f6; color:var(--brand); padding:2px 8px; border-radius:999px; font-weight:600; font-size:11.5px; }
    .post-card h2 { font-size:18px; margin:0; }
    .post-card h2 a { color:var(--ink); }
    .post-card p { margin:0; font-size:14px; color:var(--muted); flex:1; }
    .read-link { font-size:13.5px; font-weight:600; color:var(--accent); }
    .sidebar { display:flex; flex-direction:column; gap:18px; }
    .side-box { background:var(--paper); border:1px solid var(--border); border-radius:12px; padding:18px; }
    .side-box h3 { font-size:16px; margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid var(--border); }
    .side-list { list-style:none; margin:0; padding:0; display:grid; gap:9px; font-size:13.5px; }
    .side-list a { color:var(--ink); }
    .pill-cloud { display:flex; flex-wrap:wrap; gap:7px; }
    .pill-cloud a { background:#f3f0e8; color:var(--brand-deep); border:1px solid var(--border); padding:4px 10px; border-radius:999px; font-size:12.5px; }
    article.article-box { background:var(--paper); border:1px solid var(--border); border-radius:14px; padding:30px; }
    .article-body { font-size:16px; margin-top:22px; }
    .article-body h2 { font-size:21px; margin:26px 0 10px; }
    .article-body h3 { font-size:18px; margin:22px 0 10px; }
    .article-body p { margin:0 0 16px; }
    .article-body ul { padding-left:20px; margin:0 0 18px; }
    .article-body li { margin-bottom:8px; }
    .article-body a { color:var(--brand); font-weight:600; text-decoration:underline; }
    .breadcrumb { font-size:13px; color:var(--muted); margin-bottom:16px; }
    .tag-row { display:flex; flex-wrap:wrap; gap:8px; margin-top:22px; padding-top:16px; border-top:1px solid var(--border); }
    .tag-row span { background:#f3f0e8; color:var(--muted); font-size:12px; padding:4px 10px; border-radius:999px; }
    .district-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
    .district-item { background:var(--paper); border:1px solid var(--border); border-radius:10px; padding:16px; }
    .district-item h3 { font-size:17px; margin-bottom:6px; }
    .district-item p { margin:0 0 10px; font-size:13.5px; color:var(--muted); }
    footer.site-footer { background:var(--brand-deep); color:#d6e4e8; padding:36px 0 26px; margin-top:20px; }
    .footer-grid { display:grid; grid-template-columns:1.3fr 1fr 1fr; gap:24px; padding-bottom:24px; border-bottom:1px solid rgba(255,255,255,.12); }
    footer h4 { font-family:Georgia,serif; color:#fff; font-size:15px; margin:0 0 10px; }
    footer p { margin:0; font-size:13.5px; color:#bfd2d8; }
    footer ul { list-style:none; margin:0; padding:0; display:grid; gap:7px; font-size:13.5px; }
    footer a { color:#e4f0f3; }
    .footer-bottom { padding-top:16px; font-size:12.5px; color:#9ab5bd; display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; }
    @media (max-width:880px) { .grid-layout,.posts-grid,.footer-grid { grid-template-columns:1fr; } .district-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media (max-width:540px) { .district-grid { grid-template-columns:1fr; } article.article-box,.hero-card { padding:20px; } }
  </style>
</head>
<body>
  <header class="masthead">
    <div class="wrap masthead-top">
      <a class="brand" href="/"><span class="brand-mark">AK</span><span><span class="brand-name">${SITE_TITLE}</span><br /><span class="brand-sub">${SITE_TAGLINE}</span></span></a>
      <nav class="main-nav">
        <a href="/" class="${activeNav === "home" ? "active" : ""}">Ana Sayfa</a>
        <a href="/bolgeler" class="${activeNav === "bolgeler" ? "active" : ""}">Antalya 18 İlçe</a>
        <a href="/hakkimizda" class="${activeNav === "hakkimizda" ? "active" : ""}">Hakkımızda</a>
        <a href="/gizlilik" class="${activeNav === "gizlilik" ? "active" : ""}">Gizlilik</a>
      </nav>
    </div>
    <div class="region-strip"><div class="wrap">
      <a href="${escapeHtml(td)}/">Antalya Escort</a>
      <a href="${escapeHtml(td)}/ilceler/lara">Lara</a>
      <a href="${escapeHtml(td)}/ilceler/konyaalti">Konyaaltı</a>
      <a href="${escapeHtml(td)}/ilceler/muratpasa">Muratpaşa</a>
      <a href="${escapeHtml(td)}/ilceler/kepez">Kepez</a>
      <a href="${escapeHtml(td)}/ilceler/alanya">Alanya</a>
      <a href="${escapeHtml(td)}/ilceler/kemer">Kemer</a>
      <a href="${escapeHtml(td)}/ilceler/belek">Belek</a>
      <a href="${escapeHtml(td)}/ilceler/kundu">Kundu</a>
      <a href="${escapeHtml(td)}/ilceler/side">Side</a>
    </div></div>
  </header>
  <main class="wrap">${bodyHtml}</main>
  <footer class="site-footer"><div class="wrap">
    <div class="footer-grid">
      <div><h4>${SITE_TITLE}</h4><p>Antalya merkez ve 18 ilçede güncel yaşam dinamikleri, doğrudan iletişim kültürü ve semt bazlı bağımsız notları her gün yenileyen yerel dijital dergi.</p></div>
      <div><h4>Antalya Ana Bağlantılar</h4><ul>
        <li><a href="${escapeHtml(td)}/">Antalya Escort İlanları</a></li>
        <li><a href="${escapeHtml(td)}/">Antalya VIP Escort</a></li>
        <li><a href="${escapeHtml(td)}/">Antalya Escort Bayan</a></li>
        <li><a href="${escapeHtml(td)}/ilceler">Antalya 18 İlçe Dizini</a></li>
        <li><a href="${escapeHtml(td)}/blog">Antalya İtimat Blog</a></li>
      </ul></div>
      <div><h4>Önerilen Yayınlar</h4><ul>
        <li><a href="https://www.makrofinans.com/">MakroFinans Antalya Portalı</a></li>
        <li><a href="https://www.seninmedyan.org/">Senin Medyan Bölge Dergisi</a></li>
        <li><a href="/bolgeler">Antalya Bölge Haritası</a></li>
        <li><a href="/sitemap.xml">XML Site Haritası</a></li>
      </ul></div>
    </div>
    <div class="footer-bottom"><span>© ${new Date().getFullYear()} ${SITE_TITLE} — Bağımsız Antalya Dijital Yayını</span><span>+18 Bilgilendirme Amaçlı Bölge Yayınıdır</span></div>
  </div></footer>
</body>
</html>`;
}

module.exports = async function handler(req, res) {
  const origin = getSiteOrigin(req);
  const route = String((req.query && req.query.route) || "home").trim();

  if (route === "robots") {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600");
    return res.status(200).send("User-agent: *\nAllow: /\n\nSitemap: " + origin + "/sitemap.xml\n");
  }

  if (route === "sitemap") {
    const feed = await fetchFeed({ limit: 500 });
    const posts = Array.isArray(feed.posts) ? feed.posts : [];
    const todayIso = new Date().toISOString();
    const urls = [
      { loc: origin + "/", lastmod: (posts[0] && posts[0].publishedAt) || todayIso, priority: "1.0", changefreq: "daily" },
      { loc: origin + "/bolgeler", lastmod: todayIso, priority: "0.9", changefreq: "weekly" },
      { loc: origin + "/hakkimizda", lastmod: todayIso, priority: "0.5", changefreq: "monthly" },
      { loc: origin + "/gizlilik", lastmod: todayIso, priority: "0.4", changefreq: "monthly" },
      ...posts.map((p) => ({
        loc: origin + "/yazi/" + encodeURIComponent(p.slug),
        lastmod: p.publishedAt || todayIso,
        priority: "0.8",
        changefreq: "weekly",
      })),
    ];
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls
        .map(
          (u) =>
            "  <url><loc>" +
            escapeHtml(u.loc) +
            "</loc><lastmod>" +
            escapeHtml(u.lastmod) +
            "</lastmod><changefreq>" +
            u.changefreq +
            "</changefreq><priority>" +
            u.priority +
            "</priority></url>"
        )
        .join("\n") +
      "\n</urlset>";
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return res.status(200).send(xml);
  }

  if (route === "bolgeler") {
    const feed = await fetchFeed({ limit: 1 });
    const td = resolveTargetDomain(feed);
    const itemsHtml = DISTRICTS.map(
      (d) =>
        '<div class="district-item"><h3>' +
        escapeHtml(d.name) +
        " Escort</h3><p>Öne çıkan semtler: " +
        escapeHtml(d.area) +
        '</p><a class="read-link" href="' +
        escapeHtml(td) +
        "/ilceler/" +
        escapeHtml(d.slug) +
        '">' +
        escapeHtml(d.name) +
        " Güncel İlanları →</a></div>"
    ).join("");
    const html = renderLayout({
      origin,
      targetDomain: td,
      title: "Antalya 18 İlçe Dizini | " + SITE_TITLE,
      description: "Lara, Konyaaltı, Muratpaşa, Kepez, Alanya, Kemer, Belek, Kundu, Side ve tüm 18 Antalya ilçesi için güncel profil erişim haritası.",
      canonicalPath: "/bolgeler",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Antalya 18 İlçe Dizini",
        numberOfItems: DISTRICTS.length,
        itemListElement: DISTRICTS.map((d, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: d.name + " Escort",
          url: td + "/ilceler/" + d.slug,
        })),
      },
      activeNav: "bolgeler",
      bodyHtml:
        '<section class="hero-card"><span class="kicker">Bölge Dizini</span><h1>Antalya 18 İlçe &amp; Semt Erişim Haritası</h1><p class="lead">Antalya merkezden sahil hattına kadar tüm 18 ilçedeki aktif profillere tek ekrandan ulaşabilirsiniz. Genel liste için <a href="' +
        escapeHtml(td) +
        '/">Antalya escort</a> ana sayfasını ziyaret edin.</p></section><section class="district-grid">' +
        itemsHtml +
        "</section>",
    });
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).send(html);
  }

  if (route === "hakkimizda" || route === "gizlilik") {
    const feed = await fetchFeed({ limit: 1 });
    const td = resolveTargetDomain(feed);
    const isGiz = route === "gizlilik";
    const html = renderLayout({
      origin,
      targetDomain: td,
      title: (isGiz ? "Gizlilik ve Yayın İlkeleri" : "Hakkımızda") + " | " + SITE_TITLE,
      description: isGiz
        ? SITE_TITLE + " gizlilik politikası ve +18 bilgilendirme."
        : SITE_TITLE + " hakkında: Antalya 18 ilçede güncel yaşam ve yerel bölge yazıları.",
      canonicalPath: isGiz ? "/gizlilik" : "/hakkimizda",
      activeNav: isGiz ? "gizlilik" : "hakkimizda",
      bodyHtml: isGiz
        ? '<article class="article-box"><span class="kicker">Yayın İlkeleri</span><h1>Gizlilik Politikası ve +18 Bilgilendirme</h1><div class="article-body"><p>' +
          SITE_TITLE +
          ', Antalya merkez ve ilçelerine yönelik bağımsız bilgilendirme amaçlı bir dijital dergidir. Üyelik veya ödeme işlemi alınmaz.</p><h2>Güvenli İletişim</h2><p>Antalya genelindeki ilanlarda aracısız iletişim esastır; ön ödeme veya kapora yapılmaması önerilir. Detaylar için <a href="' +
          escapeHtml(td) +
          '/gizlilik">Antalya İtimat gizlilik sayfasını</a> inceleyebilirsiniz.</p></div></article>'
        : '<article class="article-box"><span class="kicker">Editoryal</span><h1>' +
          SITE_TITLE +
          " Hakkında</h1><div class=\"article-body\"><p>" +
          SITE_TITLE +
          ', Antalya\'nın 18 ilçesindeki güncel dinamikleri, doğrudan iletişim kültürünü ve semt bazlı notları sade bir Türkçe ile sunan bağımsız bir bölge yayınıdır.</p><p>Güncel profiller için <a href="' +
          escapeHtml(td) +
          '/">Antalya escort ilanları</a> ana dizinine veya <a href="/bolgeler">Antalya 18 ilçe haritamıza</a> göz atabilirsiniz.</p></div></article>',
    });
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).send(html);
  }

  if (route === "post") {
    const slug = String((req.query && req.query.slug) || "").trim();
    if (!slug) return res.status(302).setHeader("Location", "/").end();
    const data = await fetchFeed({ slug });
    const td = resolveTargetDomain(data);
    if (!data || !data.ok || !data.post) {
      const html404 = renderLayout({
        origin,
        targetDomain: td,
        title: "Yazı Bulunamadı",
        description: "Aradığınız yazı bulunamadı.",
        canonicalPath: "/yazi/" + encodeURIComponent(slug),
        bodyHtml: '<section class="hero-card"><h1>Aradığınız Yazı Bulunamadı</h1><p class="lead">Güncel tüm yazılar için ana sayfaya dönebilirsiniz.</p><a class="btn" href="/">Ana Sayfaya Dön</a></section>',
      });
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      return res.status(404).send(html404);
    }
    const post = data.post;
    const related = Array.isArray(data.related) ? data.related : [];
    const districtName = districtNameBySlug(post.districtSlug);
    const readingMins = Math.max(2, Math.round((post.wordCount || 320) / 180));
    const canonicalPath = "/yazi/" + encodeURIComponent(post.slug);
    const tagsHtml =
      Array.isArray(post.tags) && post.tags.length > 0
        ? '<div class="tag-row">' + post.tags.map((t) => "<span>#" + escapeHtml(t) + "</span>").join("") + "</div>"
        : "";
    const relatedHtml =
      related.length > 0
        ? '<div class="side-box"><h3>Son Eklenen Yazılar</h3><ul class="side-list">' +
          related.map((r) => '<li><a href="/yazi/' + escapeHtml(r.slug) + '">' + escapeHtml(r.title) + "</a></li>").join("") +
          "</ul></div>"
        : "";
    const sidebarHtml =
      '<aside class="sidebar">' +
      relatedHtml +
      '<div class="side-box"><h3>Antalya Hızlı Erişim</h3><ul class="side-list"><li><a href="' +
      escapeHtml(td) +
      '/">Antalya Escort İlanları</a></li><li><a href="' +
      escapeHtml(td) +
      '/">Antalya VIP Escort</a></li>' +
      (post.districtSlug
        ? '<li><a href="' + escapeHtml(td) + "/ilceler/" + escapeHtml(post.districtSlug) + '">' + escapeHtml(districtName) + " Escort Profilleri</a></li>"
        : "") +
      '<li><a href="https://www.makrofinans.com/">MakroFinans Antalya</a></li><li><a href="https://www.seninmedyan.org/">Senin Medyan 18 İlçe</a></li></ul></div><div class="side-box"><h3>Diğer İlçeler</h3><div class="pill-cloud">' +
      DISTRICTS.slice(0, 10)
        .map((d) => '<a href="' + escapeHtml(td) + "/ilceler/" + escapeHtml(d.slug) + '">' + escapeHtml(d.name) + "</a>")
        .join("") +
      "</div></div></aside>";
    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          headline: post.title,
          description: post.excerpt,
          datePublished: post.publishedAt,
          dateModified: post.publishedAt,
          inLanguage: "tr-TR",
          mainEntityOfPage: origin + canonicalPath,
          author: { "@type": "Organization", name: SITE_TITLE },
          publisher: { "@type": "Organization", name: SITE_TITLE },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Ana Sayfa", item: origin + "/" },
            { "@type": "ListItem", position: 2, name: districtName, item: origin + "/bolgeler" },
            { "@type": "ListItem", position: 3, name: post.title, item: origin + canonicalPath },
          ],
        },
      ],
    };
    const bodyHtml =
      '<div class="breadcrumb"><a href="/">Ana Sayfa</a> / <a href="/bolgeler">' +
      escapeHtml(districtName) +
      "</a> / <span>" +
      escapeHtml(post.title) +
      '</span></div><div class="grid-layout"><article class="article-box"><div class="post-meta" style="margin-bottom:10px"><span class="badge">' +
      escapeHtml(districtName) +
      '</span><time datetime="' +
      escapeHtml(post.publishedAt) +
      '">' +
      escapeHtml(formatTrDate(post.publishedAt)) +
      "</time><span>•</span><span>" +
      readingMins +
      " dk okuma</span></div><h1>" +
      escapeHtml(post.title) +
      '</h1><p class="lead">' +
      escapeHtml(post.excerpt) +
      '</p><div class="article-body">' +
      post.contentHtml +
      "</div>" +
      tagsHtml +
      "</article>" +
      sidebarHtml +
      "</div>";
    const html = renderLayout({
      origin,
      targetDomain: td,
      title: post.title,
      description: (post.excerpt || post.title).slice(0, 156),
      canonicalPath,
      ogType: "article",
      jsonLd,
      activeNav: "home",
      bodyHtml,
    });
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=600");
    return res.status(200).send(html);
  }

  // Default: home
  const feed = await fetchFeed({ limit: 40 });
  const td = resolveTargetDomain(feed);
  const posts = Array.isArray(feed.posts) ? feed.posts : [];
  const lead = posts[0] || null;
  const rest = posts.slice(1);
  const heroHtml = lead
    ? '<section class="hero-card"><span class="kicker">Güncel Manşet • ' +
      escapeHtml(districtNameBySlug(lead.districtSlug)) +
      '</span><h1><a href="/yazi/' +
      escapeHtml(lead.slug) +
      '" style="color:inherit;text-decoration:none">' +
      escapeHtml(lead.title) +
      '</a></h1><p class="lead">' +
      escapeHtml(lead.excerpt) +
      '</p><div class="post-meta" style="margin-bottom:16px"><span>' +
      escapeHtml(formatTrDate(lead.publishedAt)) +
      "</span><span>•</span><span>" +
      Math.max(2, Math.round((lead.wordCount || 320) / 180)) +
      ' dk okuma</span></div><a class="btn" href="/yazi/' +
      escapeHtml(lead.slug) +
      '">Yazının Tamamını Oku →</a></section>'
    : '<section class="hero-card"><span class="kicker">Antalya Bölge &amp; Güncel Yaşam</span><h1>Antalya Merkez ve 18 İlçede Güncel İlan &amp; Doğrudan İletişim Notları</h1><p class="lead">Lara, Konyaaltı, Muratpaşa, Kepez, Alanya, Kemer, Belek, Kundu ve Side başta olmak üzere Antalya\'nın tüm ilçelerinde güncel profiller ve aracısız iletişim kültürü üzerine günlük yazılar.</p><a class="btn" href="' +
      escapeHtml(td) +
      '/">Antalya Escort İlanlarını İncele →</a></section>';
  const cardsHtml =
    rest.length > 0
      ? rest
          .map(
            (p) =>
              '<article class="post-card"><div class="post-meta"><span class="badge">' +
              escapeHtml(districtNameBySlug(p.districtSlug)) +
              "</span><span>" +
              escapeHtml(formatTrDate(p.publishedAt)) +
              '</span></div><h2><a href="/yazi/' +
              escapeHtml(p.slug) +
              '">' +
              escapeHtml(p.title) +
              "</a></h2><p>" +
              escapeHtml(p.excerpt) +
              '</p><a class="read-link" href="/yazi/' +
              escapeHtml(p.slug) +
              '">Devamını Oku →</a></article>'
          )
          .join("")
      : '<div class="post-card" style="grid-column:1/-1"><h2>Yeni Yayınlar Hazırlanıyor</h2><p>Antalya merkez ve sahil ilçeleri için günlük güncel yazılar düzenli olarak yayınlanmaktadır. Tüm aktif profiller için <a href="' +
        escapeHtml(td) +
        '/">Antalya escort</a> ana dizinini inceleyebilirsiniz.</p></div>';
  const sidebarHtml =
    '<aside class="sidebar"><div class="side-box"><h3>Antalya Hızlı Bağlantılar</h3><ul class="side-list"><li><a href="' +
    escapeHtml(td) +
    '/"><strong>Antalya Escort</strong> — Güncel İlanlar</a></li><li><a href="' +
    escapeHtml(td) +
    '/"><strong>Antalya VIP Escort</strong> Profilleri</a></li><li><a href="' +
    escapeHtml(td) +
    '/"><strong>Antalya Escort Bayan</strong> Listesi</a></li><li><a href="' +
    escapeHtml(td) +
    '/ilceler">Antalya 18 İlçe Dizini</a></li><li><a href="' +
    escapeHtml(td) +
    '/blog">Antalya İtimat Blog</a></li></ul></div><div class="side-box"><h3>Öne Çıkan Bölgeler</h3><div class="pill-cloud">' +
    DISTRICTS.slice(0, 12)
      .map((d) => '<a href="' + escapeHtml(td) + "/ilceler/" + escapeHtml(d.slug) + '">' + escapeHtml(d.name) + " Escort</a>")
      .join("") +
    '</div></div><div class="side-box"><h3>Bölgesel Yayın Ağı</h3><ul class="side-list"><li><a href="https://www.makrofinans.com/">MakroFinans — Antalya Ana Kelimeler</a></li><li><a href="https://www.seninmedyan.org/">Senin Medyan — Antalya 18 İlçe</a></li><li><a href="/bolgeler">Tüm Antalya İlçeleri (18 Bölge)</a></li></ul></div></aside>';
  const html = renderLayout({
    origin,
    targetDomain: td,
    title: SITE_TITLE + " — Antalya Escort, Semt ve Güncel İlan Notları",
    description: "Antalya merkez ve 18 ilçede güncel escort ilanları, VIP profiller, semt bazlı doğrudan iletişim ve bölge notları her gün yenilenen dijital dergide.",
    canonicalPath: "/",
    jsonLd: { "@context": "https://schema.org", "@type": "WebSite", name: SITE_TITLE, url: origin + "/", inLanguage: "tr-TR" },
    activeNav: "home",
    bodyHtml:
      heroHtml +
      '<div class="grid-layout"><section><h2 style="font-size:21px;margin-bottom:14px">Son Yayınlanan Yazılar</h2><div class="posts-grid">' +
      cardsHtml +
      "</div></section>" +
      sidebarHtml +
      "</div>",
  });
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return res.status(200).send(html);
};
