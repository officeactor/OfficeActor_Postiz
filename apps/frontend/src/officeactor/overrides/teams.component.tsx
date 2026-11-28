'use client';

// Replaces components/settings/teams.component.tsx (officeactor.overrides.mjs).
// Members come from OfficeActor's projects, so the list is read-only: the
// upstream list stays as it is, and officeactor.theme.scss hides its
// invitation text and buttons inside .oa-team-readonly. The relative import
// reaches the upstream file; the alias only matches `@gitroom/frontend/...`.
import { TeamsComponent as UpstreamTeamsComponent } from '../../components/settings/teams.component';

export const TeamsComponent = () => {
  return (
    <div className="oa-team-readonly">
      <UpstreamTeamsComponent />
    </div>
  );
};
