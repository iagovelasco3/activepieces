import { HttpMethod } from '@activepieces/pieces-common';
import { createAction } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  ProviderCapabilities,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const getProviderCapabilities = createAction({
  auth: waflyManagementAuth,
  name: 'get_provider_capabilities',
  displayName: 'Get Provider Capabilities',
  description: 'Discover what the selected Official or Flex connection can do right now.',
  audience: 'both',
  aiMetadata: {
    description:
      'Reads the server-declared capability matrix for one exact Wafly connection. Use it before provider-specific automation; unavailable capabilities include a reason code and Wafly never substitutes another provider.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    connectionId: waflyManagementProps.connection,
  },
  async run(context) {
    const response = await waflyManagementApiCall<ProviderCapabilities>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: `/instances/${encodeURIComponent(context.propsValue.connectionId)}/capabilities`,
    });
    return response.capabilities.map((capability) => ({
      provider: response.provider,
      capabilities_version: response.version,
      capability: capability.name,
      availability: capability.availability,
      reason_code: capability.reasonCode,
    }));
  },
});

export { getProviderCapabilities };
