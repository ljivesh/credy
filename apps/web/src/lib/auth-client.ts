import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  fetchOptions: {
    onError: (context) => {
      const { response } = context;
      if (response.status === 429) {
        const retryAfter = response.headers.get('X-Retry-After');
        console.info(`Rate limit exceeded. Retry after ${retryAfter} seconds`);
      } else {
        console.info(context.error.message);
      }
    },
  },
});

export const { useSession, signOut } = authClient;
