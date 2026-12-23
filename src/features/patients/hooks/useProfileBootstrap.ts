import { useEffect } from 'react';
import { useProfileStore } from '../../../store/profile-store';
import { useMyPatientProfile } from './useMyPatientProfile';

/** Loads the signed-in patient's own profile and seeds the acting-for store.
 * Without this `selectedProfileId` stays null and every profile-scoped read
 * (`/patients/:profileId/...`) is disabled, so the W2 patient screens never
 * fetch. */
export function useProfileBootstrap() {
  const setProfiles = useProfileStore((state) => state.setProfiles);

  const query = useMyPatientProfile();

  useEffect(() => {
    if (!query.data) return;
    const { id, fullName } = query.data;
    // Editing the profile re-runs this. Keep the other profiles this same
    // person can act for, so a rename never switches who they are acting for.
    const { profiles } = useProfileStore.getState();
    const sameUser = profiles.some((profile) => profile.isSelf && profile.id === id);
    const others = sameUser ? profiles.filter((profile) => !profile.isSelf) : [];
    setProfiles([{ id, fullName, isSelf: true }, ...others]);
  }, [query.data, setProfiles]);

  return query;
}
