interface UserWithAccess {
  trialEndsAt: Date | null;
  accessEndsAt: Date | null;
}

export function canAccessLeads(user: UserWithAccess | null): boolean {
  if (!user) return false;

  const now = new Date();

  if (user.trialEndsAt && user.trialEndsAt > now) return true;
  if (user.accessEndsAt && user.accessEndsAt > now) return true;

  return false;
}
