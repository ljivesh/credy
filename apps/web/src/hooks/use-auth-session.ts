import { authClient } from '@/lib/auth-client';

export function useClientSession() {
  const { data, isPending } = authClient.useSession();

  return {
    isAuthenticated: !!data,
    isLoading: isPending,
    user: data?.user,
    session: data?.session,
  };
}
