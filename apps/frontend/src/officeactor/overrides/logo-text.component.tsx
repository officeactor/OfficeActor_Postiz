import React from 'react';
// Replaces components/ui/logo-text.component.tsx (officeactor.overrides.mjs):
// OfficeActor's oA* mark instead of the Postiz logo and name.
import { OfficeActorMark } from '@gitroom/frontend/officeactor/officeactor.logo';

export const LogoTextComponent = () => {
  return <OfficeActorMark />;
};
