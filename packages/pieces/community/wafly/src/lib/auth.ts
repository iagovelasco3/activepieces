import { PieceAuth } from '@activepieces/pieces-framework';

const description = `Use this connection for Wafly's unified Product API (Official and Flex).

1. Paste a Wafly Bearer access token. Activepieces stores it encrypted.
2. Choose Production or Staging inside each Wafly action.
3. Do not paste a Client Token or an instance token here; those belong to the separate Flex / Instance connection.

The current Wafly API accepts session access tokens. When a token expires, replace it in this connection. The integration never falls back to another provider or API environment.`;

const waflyManagementAuth = PieceAuth.SecretText({
  displayName: 'Unified Product API Token',
  description,
  required: true,
});

export { waflyManagementAuth };
