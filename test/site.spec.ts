import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOCS_NAV, NAV, SITE, VERSIONS } from '../src/data/site';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('site data', () => {
  it('versions are semver (4-part allowed for lockstep releases)', () => {
    expect(VERSIONS.lib).toMatch(/^\d+(\.\d+){2,3}$/);
    expect(VERSIONS.gem).toMatch(/^\d+(\.\d+){2,3}$/);
    expect(VERSIONS.py).toMatch(/^\d+(\.\d+){2,3}$/);
    expect(VERSIONS.rs).toMatch(/^\d+(\.\d+){2,3}$/);
    expect(VERSIONS.js).toMatch(/^\d+(\.\d+){2,3}$/);
    expect(VERSIONS.yamlRs).toMatch(/^\d+(\.\d+){2,3}$/);
    expect(VERSIONS.yamlJs).toMatch(/^\d+(\.\d+){2,3}$/);
  });

  it('github links point at the leptris org', () => {
    for (const url of [
      SITE.githubC,
      SITE.githubRuby,
      SITE.githubPy,
      SITE.githubRs,
      SITE.githubTs,
      SITE.githubYamlRs,
      SITE.githubYamlTs,
    ]) {
      expect(url).toMatch(/^https:\/\/github\.com\/leptris\//);
    }
  });
});

describe('binding coverage', () => {
  // One guide per binding repository. Each row names the repository, the SITE
  // key that carries its URL, and the curated page that documents it: the
  // repositories are canonical, so every guide has to link back to its own.
  const BINDING_GUIDES = [
    { repo: 'leptris-ruby', siteKey: 'githubRuby', page: '/docs/ruby' },
    { repo: 'leptris-py', siteKey: 'githubPy', page: '/docs/python' },
    { repo: 'leptris-rs', siteKey: 'githubRs', page: '/docs/leptris-rust' },
    { repo: 'leptris-ts', siteKey: 'githubTs', page: '/docs/leptris-javascript' },
    { repo: 'teptris-ruby', siteKey: 'githubTomlRuby', page: '/docs/teptris-ruby' },
    { repo: 'teptris-py', siteKey: 'githubTomlPy', page: '/docs/teptris-python' },
    { repo: 'teptris-rs', siteKey: 'githubTomlRs', page: '/docs/teptris-rust' },
    { repo: 'teptris-ts', siteKey: 'githubTomlTs', page: '/docs/teptris-javascript' },
    { repo: 'yeptris-ruby', siteKey: 'githubYamlRuby', page: '/docs/yeptris-ruby' },
    { repo: 'yeptris-py', siteKey: 'githubYamlPy', page: '/docs/yeptris-python' },
    { repo: 'yeptris-rs', siteKey: 'githubYamlRs', page: '/docs/yeptris-rust' },
    { repo: 'yeptris-ts', siteKey: 'githubYamlTs', page: '/docs/yeptris-javascript' },
  ] as const;

  const pageSource = (href: string) =>
    readFileSync(join(root, 'src/pages', `${href.replace(/^\//, '')}.astro`), 'utf8');

  it('every binding repository has a guide, and the guide is in the docs nav', () => {
    const navHrefs = new Set(DOCS_NAV.map((entry) => entry.href));
    for (const guide of BINDING_GUIDES) {
      expect(
        navHrefs.has(guide.page),
        `${guide.repo}: guide ${guide.page} is missing from DOCS_NAV`,
      ).toBe(true);
    }
  });

  it('every binding guide links back to the repository that owns it', () => {
    for (const guide of BINDING_GUIDES) {
      const source = pageSource(guide.page);
      expect(
        source.includes(`SITE.${guide.siteKey}`) || source.includes(SITE[guide.siteKey]),
        `${guide.page} should link ${guide.repo}`,
      ).toBe(true);
    }
  });

  it('each of the three engines has a getting-started guide', () => {
    for (const page of [
      '/docs/getting-started',
      '/docs/yeptris-getting-started',
      '/docs/teptris-getting-started',
    ]) {
      expect(
        DOCS_NAV.some((entry) => entry.href === page),
        `${page} missing from the docs nav`,
      ).toBe(true);
    }
  });
});

describe('navigation resolves to pages', () => {
  const pageExists = (href: string) => {
    const rel = href === '/' ? 'index' : href.replace(/^\//, '');
    return [`${rel}.astro`, `${rel}/index.astro`].some((candidate) =>
      existsSync(join(root, 'src/pages', candidate)),
    );
  };

  it('every nav entry has a page', () => {
    for (const item of [...NAV, ...DOCS_NAV]) {
      expect(pageExists(item.href), `${item.href} should have a page`).toBe(true);
    }
  });

  it('every docs entry has a blurb', () => {
    for (const entry of DOCS_NAV) {
      expect(entry.blurb.length).toBeGreaterThan(10);
    }
  });
});

describe('blog posts', () => {
  const blogDir = join(root, 'src/content/blog');
  const DATE_PREFIX = /^\d{4}-\d{2}-\d{2}-[\w-]+\.(md|mdx)$/;

  it('filenames follow the {date}-{slug}.md(x) pattern', () => {
    for (const file of readdirSync(blogDir)) {
      expect(DATE_PREFIX.test(file), `${file} should match ${'{date}-{slug}.md(x)'}`).toBe(true);
    }
  });
});
