// Components OfficeActor hides render nothing. officeactor.overrides.mjs points
// each upstream module here, so this file exports every name those modules are
// imported by. The backend refuses the matching routes as well
// (officeactor.blocked.middleware.ts).
const Hidden = (): null => null;

// components/settings/authentication.component: sign-in belongs to OfficeActor
// components/settings/delete-account.component: so do accounts
// components/launches/polonto: the Polotno design editor needs a paid license
export default Hidden;

// components/layout/impersonate: nobody acts as another user
export const Impersonate = Hidden;

// components/layout/streak.component: the posting streak is not part of the offer
export const StreakComponent = Hidden;
