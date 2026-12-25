// Builds the static site: reads ../site.json and writes the pages into ../dist, next to a copy of ../public.
//
//   node build/build.mjs
//
// No dependencies. The markup here is the one the site used to render on the server (Razor Pages); site.json is the
// old Site section of appsettings.json.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = resolve(root, 'public');
const outDir = resolve(root, 'dist');

import { metadata } from './seo.mjs';
import { persian } from './fa.mjs';
const english = JSON.parse(readFileSync(resolve(root, 'site.json'), 'utf8'));

/* ----- write ---------------------------------------------------------------------------------------------------- */
rmSync(outDir, { recursive: true, force: true });
cpSync(publicDir, outDir, { recursive: true });
// Local servers may serve .mjs as text/plain, blocking the entire module graph.
cpSync(resolve(root, 'build/seo.mjs'), resolve(outDir, 'js/seo.js'));

const write = (file, html) => {
  const target = resolve(outDir, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
};

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);
const origin = new URL(english.SiteUrl).origin;
const urls = [];
const safeJson = value => JSON.stringify(value).replaceAll('<', '\\u003c');
for (const fa of [false, true]) {
const site = fa ? persian(english) : english;
const t = (en, translation) => fa ? translation : en;
const prefix = fa ? '/fa' : '';
const pathFor = section => section === 'home' ? '/' : '/' + section + '/';

/* ----- content, with the defaults the old models had ------------------------------------------------------------ */
const owner = {
  FirstName: '', LastName: '', Role: '', Status: '', Pitch: '', Bio: '', ResumeUrl: '', ShowPhoto: true,
  ...site.Owner,
};
const contact = {
  Subtitle: '', Intro: '', Email: '', Phone: '', Location: '', Availability: '', AvailabilityBadge: 'Available',
  ...site.Contact,
};
const socials = (site.Social ?? []).map((link) => ({ Name: '', Icon: '', Url: '#', Show: [], ...link }));
const skills = (site.Skills ?? []).map((skill) => ({ Name: '', Level: 0, Icon: '', Description: '', ...skill }));
const filters = site.ProjectFilters ?? [];
const clients = new Map(Object.entries(site.Clients ?? {}).map(([key, client]) =>
  [key, {
    name: fa && client.NameFa ? client.NameFa : client.Name,
    url: client.Url,
    icon: client.Icon || '',

  }]));
const clientKeys = new Set(site.Projects?.map(p => p.Client).filter(Boolean));
for (const key of clientKeys) {
  const client = clients.get(key);
  if (!client?.name) throw new Error(`Unknown or unnamed client: ${key}`);
  if (!/^https?:\/\//i.test(client.url) || !URL.canParse(client.url)) {
    throw new Error(`Invalid Clients.${key}.Url: expected an HTTP(S) website`);
  }
}
const clientIcons = [...clientKeys].map(key => clients.get(key)).filter(client => client.icon);
function clientLink(client) {
  const tag = client ? 'a' : 'span';
  return `<${tag} class="client-link"${client ? attr('href', client.url) + ' target="_blank" rel="noopener noreferrer"' : ''}>
    <span class="client-icon" aria-hidden="true">${client?.icon
      ? `<img src="${esc(client.icon)}" alt="">` : ''}</span>
    <bdi class="client-tip">${esc(client?.name ?? '')}</bdi>
  </${tag}>`;
}
const projects = (site.Projects ?? []).map((project) => ({
  Id: '', Title: '', Summary: '', Categories: [], Tags: [], Cover: '', Images: [], Period: '', LiveUrl: '', SourceUrl: '', ...project,
}));

// Visitor stats (GoatCounter, free, no cookies): the site code is the first part of <code>.goatcounter.com. Empty means off.
const goatCounter = (site.Analytics?.GoatCounter ?? '').trim();

const fullName = `${owner.FirstName} ${owner.LastName}`.trim();
const slides = (project) => (project.Images.length > 0 ? project.Images : [project.Cover]);
const showsOn = (link, page) => link.Show.length === 0 || link.Show.some((p) => p.toLowerCase() === page);

/* ----- helpers -------------------------------------------------------------------------------------------------- */

/** A path under public/ with a content hash, so a changed file is never served stale from the browser cache. */
const hashes = new Map();
function v(path) {
  if (!path.startsWith('/')) return path;
  if (!hashes.has(path)) {
    const file = resolve(publicDir, `.${path}`);
    hashes.set(path, existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('base64url').slice(0, 12) : '');
  }
  const hash = hashes.get(path);
  return hash ? `${path}?v=${hash}` : path;
}

const FILLED = new Set(['github', 'telegram', 'linkedin', 'instagram', 'fire']);
const KNOWN = new Set([
  'home', 'user', 'grid', 'call', 'chevron-left', 'chevron-right', 'arrow-up-right', 'check', 'mail', 'phone', 'pin',
  'clock', 'copy', 'download', 'send', 'python', 'css3', 'java', 'code', 'github', 'telegram', 'linkedin', 'instagram',
  'fire', 'terminal', 'git-branch', 'layers', 'database', 'sparkles', 'shield', 'server',
]);

/** An inline SVG that points at a symbol of the sprite; an unknown name falls back to "code". */
function icon(name, cssClass = '') {
  const id = KNOWN.has((name ?? '').toLowerCase()) ? name.toLowerCase() : 'code';
  const classes = `icon${FILLED.has(id) ? ' icon--fill' : ''}${cssClass ? ` ${cssClass}` : ''}`;
  return `<svg class="${classes}" aria-hidden="true" focusable="false"><use href="#i-${id}"></use></svg>`;
}

const attr = (name, value) => (value == null || value === false ? '' : ` ${name}="${esc(value)}"`);
const hasLink = (url) => Boolean(url) && url.trim() !== '' && url !== '#';

const SECTIONS = ['home', 'profile', 'projects', 'contact'];
const config = {
  origin, lang: t('en', 'fa'), name: fullName, role: owner.Role,
  siteName: english.Owner.FirstName + ' ' + english.Owner.LastName,
  profiles: socials.map(link => link.Url).filter(url => /^https?:/.test(url)),
  sections: {
    home: {
      type: 'WebPage', label: t('Home', 'خانه'),
      title: fullName + t(' | Full-Stack .NET Developer', ' | توسعه‌دهنده فول‌استک .NET'),
      description: t(
        'Explore ' + fullName + '’s portfolio of ASP.NET Core applications, online stores, REST APIs and Windows software. Available for freelance development.',
        'نمونه‌کارهای ' + fullName + ' را ببینید: وب‌سایت با .NET، فروشگاه اینترنتی، طراحی API و نرم‌افزار ویندوز. برای همکاری هم پیام بدهید.'),
    },
    profile: {
      type: 'ProfilePage', label: t('Profile', 'درباره من'),
      title: t('About ', 'درباره ') + fullName + t(' | Skills & Resume', ' | مهارت‌ها و رزومه'),
      description: t(
        'Get to know ' + fullName + ' and his approach to software architecture, clean code and web development with ASP.NET Core, Blazor and SQL Server.',
        'با ' + fullName + ' آشنا شوید: مهارت‌هایش در توسعه وب با ASP.NET Core، Blazor و SQL Server و نگاهش به معماری نرم‌افزار و کدنویسی.'),
    },
    projects: {
      type: 'CollectionPage', label: t('Projects', 'پروژه‌ها'),
      title: t('Web, API & Windows Projects | ', 'نمونه‌کارهای وب، API و ویندوز | ') + fullName,
      description: t(
        'Browse projects by ' + fullName + ', from e-commerce and hiring portals to developer tools and REST APIs. View screenshots and the technologies behind each build.',
        'پروژه‌های ' + fullName + ' را ببینید؛ از فروشگاه آنلاین و سامانه استخدام تا ابزارهای توسعه و API، همراه با تصویر و فناوری‌های هر پروژه.'),
    },
    contact: {
      type: 'ContactPage', label: t('Contact', 'تماس'),
      title: t('Contact ', 'تماس با ') + fullName + t(' | Freelance Development', ' | همکاری پروژه‌ای'),
      description: t(
        'Contact ' + fullName + ' about freelance web development, .NET applications and software architecture. Share your project by email or use the contact form.',
        'برای سفارش پروژه وب، نرم‌افزار .NET یا مشاوره معماری، از طریق ایمیل یا فرم تماس با ' + fullName + ' در ارتباط باشید.'),
    },
  },
};

function seoHead(page, id) {
  if (!page) return '<title>' + t('Page not found', 'صفحه پیدا نشد') + '</title><meta name="robots" content="noindex" />';
  const head = metadata(config, data, page, id);
  const tag = (name, attrs) => '<' + name + ' data-seo' +
    Object.entries(attrs).map(([key, value]) => attr(key, value)).join('') + ' />';
  return [
    '<title>' + esc(head.title) + '</title>',
    ...head.links.map(link => tag('link', link)),
    ...head.meta.map(meta => tag('meta', meta)),
    '<script data-seo type="application/ld+json">' + safeJson(head.graph) + '</script>',
    '<script id="seo-config" type="application/json">' + safeJson(config) + '</script>',
  ].join('\n    ');
}

const hiddenAttrs = (active) => (active ? '' : ' hidden="hidden" inert="inert"');

/* ----- pieces --------------------------------------------------------------------------------------------------- */
function sidebar(active) {
  const items = [
    ['home', '/', t('Home', 'خانه'), 'home'],
    ['profile', '/profile/', t('Profile', 'درباره من'), 'user'],
    ['projects', '/projects/', t('projects', 'پروژه‌ها'), 'grid'],
    ['contact', '/contact/', t('Contact', 'تماس'), 'call'],
  ];
  const links = items
    .map(([key, href, label, iconName]) => {
      const on = active === key;
      return `
                <li>
                    <a class="nav__link${on ? ' is-active' : ''}" href="${prefix}${href}" data-alternate="${fa ? '' : '/fa'}${href}" data-page="${key}"
                       ${on ? ' aria-current="page"' : ''}>
                        ${icon(iconName, 'nav__icon')}
                        <span class="nav__label">${label}</span>
                    </a>
                </li>`;
    })
    .join('');

  return `<aside class="sidebar glass-host" data-glass="sidebar">
    <p class="sidebar__brand">${t('Explore', 'فهرست')}</p>

    <nav class="nav" aria-label="${t('Primary', 'منوی اصلی')}">
        <span class="nav__pill" aria-hidden="true"></span>
        <ul class="nav__list">${links}
        </ul>
    </nav>

    <p class="sidebar__copy">Copyright © ${new Date().getFullYear()} - ${esc(english.Owner.FirstName)} ${esc(english.Owner.LastName)}</p>
</aside>`;
}

function socialList(page, extraClass, linkClass) {
  return socials
    .filter((link) => showsOn(link, page))
    .map(
      (link) => `
                    <li>
                        <a class="${linkClass}" href="${esc(link.Url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(link.Name)}">
                            ${icon(link.Icon)}
                        </a>
                    </li>`,
    )
    .join('');
}

function pageHome(active) {
  const latest = projects[0];
  const top = [...skills].sort((a, b) => b.Level - a.Level).slice(0, 3);
  const bars = top
    .map(
      (skill) => `
                <li class="bar" style="--level:${skill.Level}">
                    <span class="bar__fill" aria-hidden="true"></span>
                    ${icon(skill.Icon, 'bar__icon')}
                    <span class="bar__name">${esc(skill.Name)}</span>
                    <span class="bar__pct">${skill.Level} %</span>
                </li>`,
    )
    .join('');

  return `<section class="page page--home" id="page-home" data-page="home" aria-labelledby="home-title"${hiddenAttrs(active)}>

    <h1 class="page__title" id="home-title">${t('Home', 'خانه')}</h1>

    <div class="hero hero--home glass-host${owner.ShowPhoto ? '' : ' hero--no-photo'}" data-glass="card">
        <div class="hero__text">
            <h2 class="hero__name">${esc(owner.FirstName)}</h2>
            <p class="hero__role">${esc(owner.Role)}</p>
            <p class="hero__status"><span class="dot" aria-hidden="true"></span>${esc(owner.Status)}</p>
        </div>${
          owner.ShowPhoto
            ? `
        <img class="hero__portrait" src="${v('/assets/img/portrait-side.png')}"
             alt="${t('Portrait of', 'تصویر')} ${esc(fullName)}" width="187" height="217" decoding="async" />`
            : ''
        }
    </div>

    <div class="home-row">
        <div class="pitch glass-host" data-glass="pill">
            <p>${esc(owner.Pitch)}</p>
            ${clientIcons.length ? `<div class="home-clients">
                <ul aria-label="${t('Clients', 'همکاری‌ها')}">
                    ${clientIcons.map(client => `<li><a href="${esc(client.url)}" target="_blank" rel="noopener noreferrer">
                        <img src="${esc(client.icon)}" alt="${esc(client.name)}">
                        <bdi class="client-tip" aria-hidden="true">${esc(client.name)}</bdi>
                    </a></li>`).join('')}
                </ul>
            </div>` : ''}
        </div>
        <a class="btn btn--primary btn--xl" href="${prefix}/contact/" data-page="contact"><span>${t('Hire Me', 'همکاری')}</span></a>
        <a class="btn btn--glass btn--xl glass-host" data-glass="button" href="${prefix}/projects/" data-page="projects"><span>${t('Projects', 'پروژه‌ها')}</span></a>
    </div>

    <div class="home-skills">
        <h2 class="label">${t('Main Skills', 'مهارت‌های اصلی')}</h2>
        <ul class="bars">${bars}
        </ul>
    </div>
${
  latest
    ? `
    <a class="latest" href="${prefix}/projects/${esc(latest.Id)}/" data-page="projects" data-project="${esc(latest.Id)}">
        <span class="latest__glow" style="--logo:url('${v(latest.Cover)}')" aria-hidden="true"></span>
        <img class="latest__img is-logo" src="${v(latest.Cover)}"
             alt="${esc(latest.Title)}" width="1406" height="889" loading="${active ? 'eager' : 'lazy'}" decoding="async" />
        <span class="latest__title">${t('My Latest Project', 'آخرین پروژه من')} ${icon('fire', 'latest__fire')}</span>
    </a>
`
    : ''
}
    <ul class="socials socials--column" aria-label="${t('Social links', 'شبکه‌های اجتماعی')}">${socialList('home', '', 'social')}
    </ul>
</section>`;
}

function pageProfile(active) {
  const resumeExists =
    owner.ResumeUrl.trim() !== '' && existsSync(resolve(publicDir, `.${owner.ResumeUrl}`));
  const resume = resumeExists
    ? `<a class="btn btn--primary btn--md" href="${esc(owner.ResumeUrl)}" download><span>${t('Download Resume', 'دانلود رزومه')}</span></a>`
    : `<button class="btn btn--primary btn--md" type="button" data-toast="${t('The resume file hasn’t been added yet.', 'فایل رزومه هنوز اضافه نشده است.')}"><span>${t('Download Resume', 'دانلود رزومه')}</span></button>`;

  const tiles = skills
    .map((skill) => {
      const hasTip = skill.Description.trim() !== '';
      return `
                <li class="${hasTip ? 'tile tile--info glass-host' : 'tile glass-host'}" data-glass="tile" style="--level:${skill.Level}"${hasTip ? ' tabindex="0"' : ''}>
                    <svg class="tile__liquid" viewBox="0 0 156 154" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                        <g class="liquid__level">
                            <rect width="156" height="200" fill="url(#liquid-fill)" clip-path="url(#liquid-wave)" />
                        </g>
                    </svg>
                    <span class="tile__name">${esc(skill.Name)}</span>
                    <span class="tile__pct">${skill.Level} %</span>${hasTip ? `
                    <span class="tile__desc">${esc(skill.Description)}</span>` : ''}
                </li>`;
    })
    .join('');

  return `<section class="page page--profile" id="page-profile" data-page="profile" aria-labelledby="profile-title"${hiddenAttrs(active)}>

    <h1 class="page__title" id="profile-title">${t('Profile', 'درباره من')}</h1>

    <div class="hero hero--profile glass-host${owner.ShowPhoto ? '' : ' hero--no-photo'}" data-glass="card">
        <div class="hero__text">
            <h2 class="hero__name">
                <span class="hero__first">${esc(owner.FirstName)}</span>
                <span class="hero__last">${esc(owner.LastName)}</span>
            </h2>
            <p class="hero__role">${esc(owner.Role)}</p>
            <p class="hero__bio">${esc(owner.Bio)}</p>
            ${resume}
        </div>${
          owner.ShowPhoto
            ? `
        <img class="hero__portrait" src="${v('/assets/img/portrait-front.png')}"
             alt="${t('Portrait of', 'تصویر')} ${esc(fullName)}" width="356" height="406" decoding="async" />`
            : ''
        }
    </div>

    <h2 class="label label--skills">${t('Skills', 'مهارت‌ها')}</h2>

    <div class="tray glass-host" data-glass="tray">
        <button class="tray__nav tray__nav--prev" type="button" aria-label="${t('Scroll skills left', 'حرکت مهارت‌ها به چپ')}" disabled>${icon('chevron-left')}</button>
        <svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute">
            <defs>
                <linearGradient id="liquid-fill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="156" y2="0">
                    <stop class="liquid__from" offset="0.0265" />
                    <stop class="liquid__to" offset="1" />
                </linearGradient>
                <clipPath id="liquid-wave">
                    <path class="liquid__wave" d="M0 12Q50.7 0 101.4 12T202.8 12T304.2 12T405.6 12V200H0Z" />
                </clipPath>
            </defs>
        </svg>
        <ul class="tiles">${tiles}
        </ul>
        <button class="tray__nav tray__nav--next" type="button" aria-label="${t('Scroll skills right', 'حرکت مهارت‌ها به راست')}" disabled>${icon('chevron-right')}</button>
    </div>
</section>`;
}

const data = projects.map((p) => ({
  id: p.Id,
  title: p.Title,
  summary: p.Summary,
  categories: p.Categories,
    client: clients.get(p.Client) ?? null,
  tags: p.Tags,
  images: slides(p).map(v),
  period: p.Period,
  liveUrl: p.LiveUrl,
  sourceUrl: p.SourceUrl,
}));

function pageProjects(active, project) {
  const featured = project ?? projects[0];
  const used = new Set(projects.flatMap((p) => p.Categories.map((c) => c.toLowerCase())));
  // the data sits inside a <script>: keep any "</script>" or "<!--" in the text from ending it
  const json = JSON.stringify(data).replace(/[<>&']/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

  function projectAction(role, style, url, label) {
    const attrs = `class="btn btn--${style} btn--sm" data-role="${role}"`;
    if (!hasLink(url)) return `<span ${attrs} aria-disabled="true" hidden>${label}</span>`;
    return `<a ${attrs} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  }

  const featuredBlock = featured
    ? `
    <h2 class="label label--featured">${t('Featured Project', 'پروژه منتخب')}</h2>

    <article class="featured glass-host" data-glass="card" data-featured="${esc(featured.Id)}">
        <div class="featured__info">
            <div class="featured__head">
                <div class="featured__identity">
                    <h3 class="featured__title">${esc(featured.Title)}</h3>
                    <span class="featured__client"${featured.Client ? '' : ' hidden'}>${clientLink(clients.get(featured.Client))}</span>
                </div>
                <span class="featured__period"${featured.Period ? '' : ' hidden'}>${esc(featured.Period)}</span>
            </div>
            <p class="featured__text">${esc(featured.Summary)}</p>
            <ul class="tags">${featured.Tags.map((tag) => `
                <li class="tag">${esc(tag)}</li>`).join('')}
            </ul>
            <div class="featured__actions">
                ${projectAction('live', 'primary', featured.LiveUrl, t('Visit Website', 'دیدن سایت'))}
                ${projectAction('source', 'white', featured.SourceUrl, t('source code', 'سورس کد') + ' ' + icon('github', 'btn__icon'))}
            </div>
        </div>

        <div class="featured__media carousel" data-carousel aria-roledescription="${t('carousel', 'گالری')}" aria-label="${t('Project screenshots', 'تصاویر پروژه')}">
            <ul class="carousel__track">${slides(featured).map((slide, i, all) => `
                <li class="carousel__slide" aria-roledescription="${t('slide', 'اسلاید')}" aria-label="${i + 1} ${t('of', 'از')} ${all.length}">
                    <img src="${v(slide)}" alt="${esc(featured.Title)} ${t('screenshot', 'تصویر')} ${i + 1}" width="1586" height="889"
                         loading="${active && i === 0 ? 'eager' : 'lazy'}" decoding="async" draggable="false" />
                </li>`).join('')}
            </ul>
            <button class="carousel__nav carousel__nav--prev" type="button" aria-label="${t('Previous image', 'تصویر قبلی')}">${icon('chevron-left')}</button>
            <button class="carousel__nav carousel__nav--next" type="button" aria-label="${t('Next image', 'تصویر بعدی')}">${icon('chevron-right')}</button>
            <div class="carousel__dots" role="group" aria-label="${t('Choose image', 'انتخاب تصویر')}"></div>
        </div>
    </article>
`
    : '';

  const chips = filters
    .filter((f) => f.toLowerCase() === 'all' || used.has(f.toLowerCase())) // a filter nobody uses gets no chip
    .map((f) => {
      const all = f.toLowerCase() === 'all';
      return `
            <button class="chip${all ? ' is-active' : ''}" type="button" data-filter="${esc(f)}" aria-pressed="${all}">${esc(fa ? ({ All: 'همه', Web: 'وب', Mobile: 'موبایل', Windows: 'ویندوز' })[f] ?? f : f)}</button>`;
    })
    .join('');

  const cards = projects
    .map((p) => {
      const isFeatured = featured && p.Id === featured.Id;
      return `
            <li class="plist__item" data-category="${esc(p.Categories.join('|'))}">
                <a class="pcard${isFeatured ? ' is-selected' : ''}" href="${prefix}/projects/${esc(p.Id)}/" data-page="projects" data-project="${esc(p.Id)}"
                        aria-current="${project === p ? 'page' : 'false'}">
                    <span class="pcard__glow" style="--logo:url('${v(p.Cover)}')" aria-hidden="true"></span>
                    <img class="pcard__img is-logo" src="${v(p.Cover)}" alt=""
                         loading="lazy" decoding="async" draggable="false" />
                    <span class="pcard__title">${esc(p.Title)}</span>
                    ${icon('arrow-up-right', 'pcard__arrow')}
                </a>
            </li>`;
    })
    .join('');

  return `<section class="page page--projects" id="page-projects" data-page="projects" aria-labelledby="projects-title"${hiddenAttrs(active)}>

    <h1 class="page__title" id="projects-title">${esc(config.sections.projects.label)}</h1>
    <p class="page__sub">${t('Web applications, online stores, REST APIs and Windows software', 'وب‌اپلیکیشن‌ها، فروشگاه‌های آنلاین، سرویس‌های REST و نرم‌افزارهای ویندوز')}</p>
${featuredBlock}
    <div class="plist-head">
        <h2 class="label label--all">${t('All Projects', 'همه پروژه‌ها')}</h2>
        <div class="chips" role="group" aria-label="${t('Filter projects', 'فیلتر پروژه‌ها')}">${chips}
        </div>
    </div>

    <div class="plist" data-plist>
        <button class="plist__nav plist__nav--prev" type="button" aria-label="${t('Scroll projects left', 'حرکت پروژه‌ها به چپ')}">${icon('chevron-left')}</button>
        <ul class="plist__track">${cards}
        </ul>
        <button class="plist__nav plist__nav--next" type="button" aria-label="${t('Scroll projects right', 'حرکت پروژه‌ها به راست')}">${icon('chevron-right')}</button>
    </div>

    <script type="application/json" id="projects-data">${json}</script>
</section>`;
}

function pageContact(active) {
  const details = [
    ['mail', t('E-Mail', 'ایمیل'), contact.Email, 'mailto:', t('Copy e-mail address', 'کپی ایمیل')],
    ['phone', t('Phone', 'تلفن'), contact.Phone, 'tel:', t('Copy phone number', 'کپی شماره تلفن')],
    ['pin', t('Location', 'محل سکونت'), contact.Location, null, t('Copy location', 'کپی محل سکونت')],
  ];
  // A detail left empty in site.json shows as a dimmed "Not available yet" row, with its copy button off.
  const rows = details
    .map(([iconName, label, value, prefix, copyLabel]) => {
      const filled = value.trim() !== '';
      const shown = !filled
        ? `<span class="info__value">${t('Not available yet', 'هنوز ثبت نشده')}</span>`
        : prefix
          ? `<a class="info__value" href="${prefix}${esc(value)}">${esc(value)}</a>`
          : `<span class="info__value">${esc(value)}</span>`;
      const copy = filled
        ? `<button class="copy" type="button" data-copy="${esc(value)}" aria-label="${copyLabel}">${icon('copy')}</button>`
        : `<button class="copy" type="button" disabled aria-label="${copyLabel} ${t('(not available yet)', '(در دسترس نیست)')}">${icon('copy')}</button>`;
      return `
            <li class="info__row${filled ? '' : ' info__row--off'}">
                <span class="info__badge">${icon(iconName)}</span>
                <span class="info__text">
                    <span class="info__label">${label}</span>
                    ${shown}
                </span>
                ${copy}
            </li>`;
    })
    .join('');

  return `<section class="page page--contact" id="page-contact" data-page="contact" aria-labelledby="contact-title"${hiddenAttrs(active)}>

    <h1 class="page__title" id="contact-title">${t('Contact', 'تماس')}</h1>
    <p class="page__sub">${esc(contact.Subtitle)}</p>

    <div class="card card--info glass-host" data-glass="card">
        <h2 class="card__title">${t('Let’s Connect', 'در ارتباط باشیم')}</h2>
        <p class="card__lead">${esc(contact.Intro)}</p>

        <ul class="info">${rows}
            <li class="info__row">
                <span class="info__badge">${icon('clock')}</span>
                <span class="info__text">
                    <span class="info__label">${t('Availability', 'وضعیت همکاری')}</span>
                    <span class="info__value">${esc(contact.Availability)}</span>
                </span>
                <span class="info__status"><span class="dot" aria-hidden="true"></span>${esc(contact.AvailabilityBadge)}</span>
            </li>
        </ul>

        <div class="follow">
            <h3 class="follow__title">${t('Follow Me On Socials', 'در شبکه‌های اجتماعی دنبال کنید')}</h3>
            <ul class="socials socials--row" aria-label="${t('Social links', 'شبکه‌های اجتماعی')}">${socialList('contact', '', 'social social--glass')}
            </ul>
        </div>
    </div>

    <form class="card card--form glass-host" data-glass="card" data-contact-form action="https://formsubmit.co/${esc(contact.Email)}" method="post" novalidate>
        <input type="hidden" name="_subject" value="${t('Message from the portfolio contact form', 'پیام از فرم تماس سایت')}" />
        <input type="hidden" name="_template" value="table" />
        <input type="hidden" name="_captcha" value="false" />
        <h2 class="card__title">${t('Send a Message', 'ارسال پیام')}</h2>

        <div class="field">
            <label class="field__label" for="cf-name">${t('Your Name', 'نام شما')}</label>
            <input class="field__input" id="cf-name" name="name" type="text" placeholder="${t('Write Your Name', 'اسمتان را بنویسید')}" autocomplete="name" maxlength="100" required />
            <p class="field__error" id="cf-name-error" hidden></p>
        </div>
        <div class="field">
            <label class="field__label" for="cf-email">${t('Your E-Mail', 'ایمیل شما')}</label>
            <input class="field__input" id="cf-email" name="email" type="email" placeholder="${t('Write Your E-Mail', 'ایمیلتان را بنویسید')}" autocomplete="email" maxlength="200" required />
            <p class="field__error" id="cf-email-error" hidden></p>
        </div>
        <div class="field">
            <label class="field__label" for="cf-subject">${t('Subject', 'موضوع')}</label>
            <input class="field__input" id="cf-subject" name="subject" type="text" placeholder="${t('What’s This About', 'موضوع پیام چیست؟')}" maxlength="150" required />
            <p class="field__error" id="cf-subject-error" hidden></p>
        </div>
        <div class="field field--area">
            <label class="field__label" for="cf-message">${t('Message', 'پیام')}</label>
            <textarea class="field__input field__input--area" id="cf-message" name="message" placeholder="${t('Tell Me About Your Project', 'از پروژه‌تان برایم بنویسید')}" maxlength="5000" required></textarea>
            <p class="field__error" id="cf-message-error" hidden></p>
        </div>

        <input class="hp" type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" />

        <button class="btn btn--primary btn--send" type="submit"><span class="btn__label">${t('Send Message', 'ارسال پیام')}</span></button>
        <p class="form__status" role="status" aria-live="polite" hidden></p>
    </form>
</section>`;
}

/* ----- documents ------------------------------------------------------------------------------------------------ */
const sprite = readFileSync(resolve(root, 'build/icons.html'), 'utf8').trimEnd();

/**
 * GoatCounter counts the page that was loaded. The site swaps pages without a reload, so every swap is counted here
 * too (the router announces it with "portfolio:page-shown"), with the same trailing-slash path a direct visit has.
 */
function analyticsSnippet() {
  if (!goatCounter) return '';
  return `
    <script data-goatcounter="https://${esc(goatCounter)}.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
    <script>document.addEventListener('portfolio:page-shown', function () { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: location.pathname.endsWith('/') ? location.pathname : location.pathname + '/' }); });</script>`;
}

function document_(body, page, id) {
  const css = ['tokens', 'base', 'glass', 'shell', 'components', 'home', 'profile', 'projects', 'contact', 'motion', 'language']
    .map((name) => `    <link rel="stylesheet" href="${v(`/css/${name}.css`)}" />`)
    .join('\n');
  return `<!DOCTYPE html>
<html lang="${t('en', 'fa')}" dir="${t('ltr', 'rtl')}" class="no-js">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    ${seoHead(page, id)}
    <meta name="theme-color" content="#4a4d55" />
    <meta name="color-scheme" content="dark" />
    <link rel="icon" type="image/png" href="${v('/assets/favicon/favicon-96x96.png')}" sizes="96x96" />
    <link rel="icon" type="image/svg+xml" href="${v('/assets/favicon/favicon.svg')}" />
    <link rel="shortcut icon" href="${v('/assets/favicon/favicon.ico')}" />
    <link rel="apple-touch-icon" sizes="180x180" href="${v('/assets/favicon/apple-touch-icon.png')}" />
    <meta name="apple-mobile-web-app-title" content="${esc(owner.FirstName)}" />
    <link rel="manifest" href="${v('/assets/favicon/site.webmanifest')}" />
    <link rel="preload" href="/assets/fonts/outfit-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin />
    ${fa ? '<link rel="preload" href="/assets/fonts/vazirmatn-arabic-wght-normal.woff2" as="font" type="font/woff2" crossorigin />' : ''}
${css}

    <script>document.documentElement.className = 'js';</script>
    <script type="module" src="${v('/js/main.js')}"></script>${analyticsSnippet()}
</head>
<body>
    ${body}
</body>
</html>
`;
}

function indexPage(active, project) {
  const body = `${sprite}

<div class="bg" aria-hidden="true">
    <img src="${v('/assets/img/bg.webp')}" alt="" width="1926" height="872" decoding="async" fetchpriority="high" />
</div>

<a class="skip-link" href="#main">${t('Skip to content', 'رفتن به محتوا')}</a>

<div class="stage">
    <div class="canvas">
        <div class="app" data-page="${active}">
            ${sidebar(active)}

            <main id="main" class="main glass-host" tabindex="-1" data-glass="main">
                <a class="language" lang="${t('fa', 'en')}" hreflang="${t('fa', 'en')}" dir="ltr"
                   href="${fa ? '' : '/fa'}${pathFor(active)}${project ? esc(project.Id) + '/' : ''}" aria-label="${t('تغییر زبان به فارسی', 'Switch to English')}">
                    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="12" r="9.5" /><ellipse cx="12" cy="12" rx="4" ry="9.5" /><path d="M2.5 12h19" />
                    </svg>
                    ${t('FA', 'EN')}
                </a>
                <button class="sound" type="button" aria-pressed="true" aria-label="${t('Turn sound effects off', 'قطع صدا')}">
                    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="M10.2 6a.7.7 0 0 1 1.1-.6l5.8 3.8H20a.8.8 0 0 1 .8.8v4a.8.8 0 0 1-.8.8h-2.9l-5.8 3.8a.7.7 0 0 1-1.1-.6z" />
                        <path class="sound__wave" d="M7.6 9.2a4 4 0 0 0 0 5.6" />
                        <path class="sound__wave sound__wave--far" d="M5 6.8a7.4 7.4 0 0 0 0 10.4" />
                        <path class="sound__slash" d="M3.6 3.6l16.8 16.8" pathLength="1" />
                    </svg>
                </button>

                ${pageHome(active === 'home')}
                ${pageProfile(active === 'profile')}
                ${pageProjects(active === 'projects', project)}
                ${pageContact(active === 'contact')}
            </main>
        </div>
    </div>
</div>

<div class="toast" role="status" aria-live="polite"></div>`;
  return document_(body, active, project?.Id);
}

function notFoundPage() {
  const body = `<div class="bg" aria-hidden="true">
    <img src="${v('/assets/img/bg.webp')}" alt="" width="1926" height="872" decoding="async" />
</div>

<main class="error-page">
    <div class="error-card glass-host" data-glass="card">
        <p class="error-card__code">404</p>
        <h1 class="error-card__title">${t('This page drifted away', 'صفحه پیدا نشد')}</h1>
        <p class="error-card__text">
            ${t('The page you were looking for doesn’t exist or has moved.', 'صفحه‌ای که دنبال آن هستید وجود ندارد یا جابه‌جا شده است.')}
        </p>
        <a class="btn btn--primary btn--md" href="${prefix}/"><span>${t('Back to Home', 'بازگشت به خانه')}</span></a>
    </div>
</main>`;
  return document_(body);
}

function publish(section, project) {
  const path = prefix + pathFor(section) + (project ? project.Id + '/' : '');
  urls.push(origin + path);
  write(path.slice(1) + 'index.html', indexPage(section, project));
}
for (const section of SECTIONS) publish(section);
for (const project of projects) {
  if (!/^[a-z0-9-]+$/.test(project.Id)) throw Error('Invalid project slug: ' + project.Id);
  publish('projects', project);
}
write(fa ? 'fa/404.html' : '404.html', notFoundPage());
}

write('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + origin + '/sitemap.xml\n');
write('sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(url => '  <url><loc>' + esc(url) + '</loc></url>'),
  '</urlset>', '',
].join('\n'));
console.log('Built ' + urls.length + ' localized pages, 404 pages, robots.txt and sitemap.xml.');
