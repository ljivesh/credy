import { useQuery } from '@tanstack/react-query';
import { fetchLenders } from '@/lib/api';

/** The lender list from the API, cached by TanStack Query. */
export function useLenders() {
  return useQuery({
    queryKey: ['lenders'],
    queryFn: fetchLenders,
    // Lender rules rarely change; no need to refetch on every focus.
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
