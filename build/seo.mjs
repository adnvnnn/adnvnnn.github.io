// Identical metadata for static HTML and History API navigation.
export function metadata(config, projects, page, id) {
  const { origin, lang, name, role, profiles, sections } = config;
  const fa = lang === 'fa';
  const project = projects.find(item => item.id === id);
  const path = page === 'home' ? '/' : '/' + page + '/' + (project ? project.id + '/' : '');
  const en = origin + path;
  const persian = origin + '/fa' + path;
  const url = fa ? persian : en;
  const title = project ? project.title + ' | ' + name : sections[page].title;
  const description = project?.summary || sections[page].description;
  const image = project ? new URL(project.images[0], origin).href : origin + '/assets/share-' + lang + '.jpg';
  const alt = project ? (fa ? 'تصویر پروژهٔ ' : 'Screenshot of ') + project.title : name + ' · ' + role;
  const person = {
    '@type': 'Person', '@id': origin + '/#person', name, jobTitle: role,
    url: origin + (fa ? '/fa/' : '/') + 'profile/', sameAs: profiles,
  };
  const author = { '@id': person['@id'] };
  const website = {
    '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/',
    name: config.siteName, inLanguage: ['en', 'fa'], publisher: author,
  };
  const current = {
    '@type': project ? 'ItemPage' : sections[page].type,
    '@id': url + '#page', url, name: title, description, inLanguage: lang,
    isPartOf: { '@id': website['@id'] }, author, image,
  };
  if (project) {
    current.mainEntity = {
      '@type': 'CreativeWork', '@id': url + '#work', name: project.title, description,
      creator: author, image, keywords: project.tags, url,
      sameAs: [project.liveUrl, project.sourceUrl].filter(link => /^https?:/.test(link)),
    };
  } else if (page === 'projects') {
    current.mainEntity = {
      '@type': 'ItemList', itemListElement: projects.map((item, index) => ({
        '@type': 'ListItem', position: index + 1, name: item.title, url: url + item.id + '/',
      })),
    };
  } else current.mainEntity = author;
  if (page !== 'home') {
    const home = origin + (fa ? '/fa/' : '/');
    const trail = [[sections.home.label, home], [sections[page].label, home + page + '/']];
    if (project) trail.push([project.title, url]);
    current.breadcrumb = {
      '@type': 'BreadcrumbList', itemListElement: trail.map(([name, item], index) =>
        ({ '@type': 'ListItem', position: index + 1, name, item })),
    };
  }
  return {
    title,
    links: [
      { rel: 'canonical', href: url },
      ...[['en', en], ['fa', persian], ['x-default', en]].map(([hreflang, href]) =>
        ({ rel: 'alternate', hreflang, href })),
    ],
    meta: [
      ...Object.entries({
        description, author: name, robots: 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1',
        'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
        'twitter:image': image, 'twitter:image:alt': alt,
      }).map(([name, content]) => ({ name, content })),
      ...Object.entries({
        title, description, url, type: page === 'profile' ? 'profile' : 'website', site_name: config.siteName,
        locale: fa ? 'fa_IR' : 'en_US', 'locale:alternate': fa ? 'en_US' : 'fa_IR', image, 'image:alt': alt,
      }).map(([property, content]) => ({ property: 'og:' + property, content })),
    ],
    graph: { '@context': 'https://schema.org', '@graph': [website, person, current] },
  };
}
