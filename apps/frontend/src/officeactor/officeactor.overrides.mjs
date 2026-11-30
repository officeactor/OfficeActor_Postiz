// OfficeActor: what replaces upstream modules and public files. The upstream
// files themselves stay untouched, so upstream releases merge without
// conflicts. next.config.js calls applyOfficeActorOverrides(nextConfig).
//
// To replace or hide a component, add one line to `replacedModules`; never edit
// the upstream file. OfficeActor's repository checks both lists and the fork's
// whole footprint with scripts/tests/postizFork.test.js.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// An import of `@gitroom/frontend/<key>` loads the file under
// src/officeactor/overrides instead. An override that only wraps the upstream
// module reaches it through a relative import, which no alias matches.
export const replacedModules = {
  'components/new-layout/logo': 'logo.tsx',
  'components/ui/logo-text.component': 'logo-text.component.tsx',
  'components/settings/teams.component': 'teams.component.tsx',
  // Hidden, because OfficeActor manages them (see OFFICEACTOR-CHANGES.md)
  'components/layout/impersonate': 'hidden.tsx',
  'components/layout/streak.component': 'hidden.tsx',
  'components/settings/authentication.component': 'hidden.tsx',
  'components/settings/delete-account.component': 'hidden.tsx',
  // The Polotno design editor needs a paid license; not part of the offer
  'components/launches/polonto': 'hidden.tsx',
};

// A request for the public file is answered with OfficeActor's file.
export const replacedAssets = {
  '/favicon.ico': '/officeactor/favicon.ico',
  '/postiz.svg': '/officeactor/mark.svg',
  '/no-channels-colors.svg': '/officeactor/no-channels-colors.svg',
  '/peoplemarketplace.svg': '/officeactor/peoplemarketplace.svg',
};

const listedFiles = () => [
  ...Object.entries(replacedModules).flatMap(([upstream, override]) => [
    `src/${upstream}.tsx`,
    `src/officeactor/overrides/${override}`,
  ]),
  ...Object.entries(replacedAssets).flatMap(([upstream, own]) => [
    `public${upstream}`,
    `public${own}`,
  ]),
];

export const applyOfficeActorOverrides = (nextConfig) => {
  // An upstream release that moves a replaced file would bring the hidden
  // feature back without a word; the build stops instead.
  const missing = listedFiles().filter(
    (file) => !existsSync(join(frontend, file))
  );
  if (missing.length) {
    throw new Error(
      `OfficeActor overrides: ${missing.join(', ')} not found. ` +
        'Update src/officeactor/officeactor.overrides.mjs.'
    );
  }

  nextConfig.turbopack = {
    ...nextConfig.turbopack,
    resolveAlias: {
      ...nextConfig.turbopack?.resolveAlias,
      ...Object.fromEntries(
        Object.entries(replacedModules).map(([upstream, override]) => [
          `@gitroom/frontend/${upstream}`,
          `./src/officeactor/overrides/${override}`,
        ])
      ),
    },
  };

  // `beforeFiles` rewrites run before the public folder is checked.
  const upstreamRewrites = nextConfig.rewrites;
  nextConfig.rewrites = async () => {
    const upstream = (await upstreamRewrites?.()) ?? [];
    const {
      beforeFiles = [],
      afterFiles = [],
      fallback = [],
    } = Array.isArray(upstream) ? { afterFiles: upstream } : upstream;
    return {
      beforeFiles: [
        ...Object.entries(replacedAssets).map(([source, destination]) => ({
          source,
          destination,
        })),
        ...beforeFiles,
      ],
      afterFiles,
      fallback,
    };
  };

  // The aliases above only reach Turbopack, which Next uses by default.
  nextConfig.webpack = () => {
    throw new Error(
      'OfficeActor overrides only apply with Turbopack: build without --webpack. ' +
        'With webpack the replaced and hidden components would come back.'
    );
  };
};
