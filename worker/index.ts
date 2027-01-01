import { handleOnrampRequest } from './onramp/routes';
import { OnrampSponsorGuardDO } from './onramp/sponsorGuard';
import type { OnrampEnv } from './onramp/types';

export { OnrampSponsorGuardDO };

export default {
  async fetch(request: Request, env: OnrampEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/onramp' || url.pathname.startsWith('/api/onramp/')) {
      return handleOnrampRequest(request, env);
    }

    // Serve the static SPA for all non-onramp routes.
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
} satisfies ExportedHandler<OnrampEnv>;
