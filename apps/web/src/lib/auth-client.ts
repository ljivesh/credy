import { adminClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  // Adds `role` to the session user's type and the authClient.admin.* calls.
  plugins: [adminClient()],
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
