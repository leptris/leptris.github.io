export const SITE = {
  name: 'leptris',
  title: 'leptris — the XML parser with hard memory bounds',
  description:
    'libleptris: a C99 XML 1.0 parser, W3C-conformant XPath 1.0 engine, and SAX feed. Fast as hares, contained as a circle — hard memory bounds, zero required dependencies.',
  url: 'https://www.leptris.org',
  githubOrg: 'https://github.com/leptris',
  githubC: 'https://github.com/leptris/leptris',
  securityPolicy: 'https://github.com/leptris/leptris/blob/main/SECURITY.md',
  supportPolicy: 'https://github.com/leptris/leptris/blob/main/SUPPORT.md',
  reproducibleBuilds: 'https://github.com/leptris/leptris/blob/main/docs/REPRODUCIBLE-BUILDS.md',
  memorySafety: 'https://github.com/leptris/leptris/blob/main/docs/MEMORY-SAFETY.md',
  githubYaml: 'https://github.com/leptris/yeptris',
  githubToml: 'https://github.com/leptris/teptris',
  githubRuby: 'https://github.com/leptris/leptris-ruby',
  githubPy: 'https://github.com/leptris/leptris-py',
  githubRs: 'https://github.com/leptris/leptris-rs',
  githubTs: 'https://github.com/leptris/leptris-ts',
  rubygems: 'https://rubygems.org/gems/leptris',
  githubTomlRuby: 'https://github.com/leptris/teptris-ruby',
  githubTomlPy: 'https://github.com/leptris/teptris-py',
  githubTomlTs: 'https://github.com/leptris/teptris-ts',
  githubTomlRs: 'https://github.com/leptris/teptris-rs',
  rubygemsTeptris: 'https://rubygems.org/gems/teptris',
  pypiTeptris: 'https://pypi.org/project/teptris/',
  githubYamlRuby: 'https://github.com/leptris/yeptris-ruby',
  githubYamlPy: 'https://github.com/leptris/yeptris-py',
  githubYamlRs: 'https://github.com/leptris/yeptris-rs',
  githubYamlTs: 'https://github.com/leptris/yeptris-ts',
  rubygemsYeptris: 'https://rubygems.org/gems/yeptris',
  pypiYeptris: 'https://pypi.org/project/yeptris/',
} as const;

export const VERSIONS = {
  lib: '1.10.32',
  libDate: '2026-12-31',
  gem: '1.10.45.0',
  gemDate: '2027-01-02',
  py: '1.10.45.0',
  pyDate: '2027-01-02',
  rs: '1.10.48',
  rsDate: '2027-01-02',
  js: '0.1.151',
  jsDate: '2027-01-02',
  toml: '0.3.46',
  tomlDate: '2027-01-02',
  tomlRuby: '0.3.46.0',
  tomlRubyDate: '2027-01-02',
  tomlPy: '0.3.46.0',
  tomlPyDate: '2027-01-02',
  tomlJs: '0.3.55',
  tomlJsDate: '2027-01-02',
  tomlRs: '0.4.14',
  tomlRsDate: '2027-01-02',
  yaml: '0.6.131',
  yamlDate: '2027-01-02',
  yamlRuby: '0.6.129.0',
  yamlRubyDate: '2027-01-01',
  yamlPy: '0.6.129.0',
  yamlPyDate: '2027-01-02',
  yamlRs: '0.6.132',
  yamlRsDate: '2027-01-01',
  yamlJs: '0.6.129',
  yamlJsDate: '2027-01-01',
} as const;

export interface NavEntry {
  href: string;
  label: string;
}

export const NAV: NavEntry[] = [
  { href: '/', label: 'Home' },
  { href: '/use-cases', label: 'Use cases' },
  { href: '/teptris', label: 'Teptris' },
  { href: '/yeptris', label: 'Yeptris' },
  { href: '/compare', label: 'Compare' },
  { href: '/docs', label: 'Docs' },
  { href: '/benchmarks', label: 'Benchmarks' },
  { href: '/blog', label: 'Blog' },
  { href: '/changelog', label: 'Changelog' },
  { href: '/about', label: 'About' },
];

export interface DocsEntry {
  href: string;
  label: string;
  blurb: string;
}

export const DOCS_NAV: DocsEntry[] = [
  {
    href: '/docs/getting-started',
    label: 'Getting started — C',
    blurb: 'Build, install, and link libleptris from source or vcpkg.',
  },
  {
    href: '/docs/ruby',
    label: 'Ruby',
    blurb: 'The leptris gem — Nokogiri-compatible parsing, XPath, SAX, C14N.',
  },
  {
    href: '/docs/python',
    label: 'Python',
    blurb: 'The leptris package via cffi — parse, navigate, query, serialize.',
  },
  {
    href: '/docs/leptris-rust',
    label: 'Rust',
    blurb: 'The leptris crate — a safe wrapper over the engine: XML and HTML parse, XPath/XQuery, serialization, vendored or engine-linked builds.',
  },
  {
    href: '/docs/leptris-javascript',
    label: 'JavaScript/TypeScript',
    blurb: 'The leptris npm package — the engine compiled to WebAssembly: load, xml, xpath, tree snapshots, XSD and Schematron, C14N, diff, descriptor plans.',
  },
  {
    href: '/docs/cli',
    label: 'CLI',
    blurb: 'leptris parse · xpath · format — man pages and completions.',
  },
  {
    href: '/docs/xpath',
    label: 'XPath 1.0',
    blurb: 'All 13 axes, 27 functions, 15 operators — W3C-conformant.',
  },
  {
    href: '/docs/internals',
    label: 'Internals & FFI',
    blurb: 'Memory model, ABI stability, the binding contract.',
  },

  {
    href: '/docs/leptris-schema',
    label: 'Leptris — schema surfaces',
    blurb: 'XSD, RelaxNG, Schematron, DTD — the four schema surfaces behind the capability flags, from C and Ruby.',
  },

  {
    href: '/docs/parsing',
    label: 'Parsing models',
    blurb: 'DOM, SAX, StAX-style pull, iterparse — when to pick each.',
  },

  {
    href: '/docs/teptris-getting-started',
    label: 'Teptris — getting started (C)',
    blurb: 'Build libteptris, install it via CMake or pkg-config, parse and emit TOML from C.',
  },
  {
    href: '/docs/teptris-ruby',
    label: 'Teptris — Ruby',
    blurb: 'The teptris gem — tomlib-shaped TOML with Time/Date datetimes, Ractor-safe, batch, lazy, schema plans.',
  },
  {
    href: '/docs/teptris-python',
    label: 'Teptris — Python',
    blurb: 'The teptris package — tomllib-shaped loads/dumps, version-specific wheels (macOS universal2, manylinux2014, musllinux_1_2), batch and lazy paths.',
  },
  {
    href: '/docs/teptris-javascript',
    label: 'Teptris — JavaScript/TypeScript',
    blurb: 'The teptris npm package — WebAssembly TOML with first-class types, no fallback.',
  },
  {
    href: '/docs/teptris-rust',
    label: 'Teptris — Rust',
    blurb: 'The teptris crate — hand-maintained FFI over the C engine (or vendored), dump_with emit options, 9/9 loads at 2.2–10.9× the toml crate.',
  },
  {
    href: '/docs/teptris-schema',
    label: 'Teptris — schema validation',
    blurb: 'JSON Schema 2020-12 for TOML documents — compile once, validate many, from every surface; 1789/1789 on the official suite.',
  },
  {
    href: '/migrate',
    label: 'Teptris — migrate from incumbents',
    blurb: 'Quick-starts from smol-toml, tomllib/tomli/tomlkit, toml/toml_edit and tomlrb/tomlib — install, API maps, differences, and what teptris adds.',
  },
  {
    href: '/toml-1.1',
    label: 'TOML 1.1.0 — status matrix',
    blurb: 'Which parsers and versions implement TOML 1.1.0 — multi-line inline tables, trailing commas, \\e, \\xHH, optional seconds — dated 2026-12-31.',
  },

  {
    href: '/docs/yeptris-getting-started',
    label: 'Yeptris — getting started (C)',
    blurb: 'Build libyeptris, install it via CMake or pkg-config, parse and emit YAML from C.',
  },
  {
    href: '/docs/yeptris-ruby',
    label: 'Yeptris — Ruby',
    blurb: 'The yeptris gem — Psych-compatible YAML, strict JSON, Document node API, platform gems.',
  },
  {
    href: '/docs/yeptris-python',
    label: 'Yeptris — Python',
    blurb: 'The yeptris package — PyYAML-shaped safe_load/safe_dump, ctypes FFI, no compilation.',
  },
  {
    href: '/docs/yeptris-rust',
    label: 'Yeptris — Rust',
    blurb: 'The yeptris crate — Document, value views, the event iterator and the serde bridge over libyeptris, with an opt-in vendored engine.',
  },
  {
    href: '/docs/yeptris-javascript',
    label: 'Yeptris — JavaScript/TypeScript',
    blurb: 'The yeptris npm package — libyeptris compiled to WebAssembly: load, loadAll, dump, events, validate, the JSON tape and the CBOR codec.',
  },
  {
    href: '/docs/yeptris-validation',
    label: 'Yeptris — validation and schemas',
    blurb: 'The four faces kept apart: parse-time schema modes, the spec-conformance validation walk, the JSON productions family, and typed schema descriptors.',
  },
];
