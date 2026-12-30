// Components OfficeActor hides render nothing. officeactor.overrides.mjs points
// each upstream module here, so this file exports every name those modules are
// imported by. The backend refuses the matching routes as well
// (officeactor.blocked.middleware.ts).
const Hidden = (): null => null;

// components/settings/authentication.component: sign-in belongs to OfficeActor
// components/settings/delete-account.component: so do accounts
// components/launches/polonto: the Polotno design editor needs a paid license
export default Hidden;

// components/settings/delete-account.component, since v2.30.0 also used by the
// deletion link page (components/settings/delete-account.link), since v2.31.0
// under the second name: the confirmation never agrees, so that page deletes
// nothing either
export const useConfirmDeleteAccount = () => async (): Promise<boolean> => false;
export const useDeleteAccountConfirm = () => async (
  _info?: unknown
): Promise<boolean> => false;

// components/layout/impersonate: nobody acts as another user
export const Impersonate = Hidden;

// components/layout/streak.component: the posting streak is not part of the offer
export const StreakComponent = Hidden;
