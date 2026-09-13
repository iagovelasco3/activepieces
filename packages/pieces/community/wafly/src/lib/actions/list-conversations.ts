import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  addOptionalQuery,
  Conversation,
  flattenConversation,
  PageResponse,
  pageQuery,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const listConversations = createAction({
  auth: waflyManagementAuth,
  name: 'list_conversations',
  displayName: 'List Conversations',
  description: 'List recent unified conversations from Official and Flex connections.',
  audience: 'both',
  aiMetadata: {
    description:
      'Lists one page of account-scoped Wafly conversations with provider, contact, last-message and service-window state. Filter by one connection when needed; this read-only action is safe to retry.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    connectionId: waflyManagementProps.optionalConnection,
    page: Property.Number({
      displayName: 'Page',
      description: 'Page number from 1 to 10000.',
      required: false,
      defaultValue: 1,
    }),
    limit: Property.Number({
      displayName: 'Page Size',
      description: 'Number of conversations from 1 to 100.',
      required: false,
      defaultValue: 25,
    }),
  },
  async run(context) {
    let query = pageQuery(context.propsValue.page, context.propsValue.limit);
    query = addOptionalQuery(query, 'instanceId', context.propsValue.connectionId);
    const response = await waflyManagementApiCall<PageResponse<Conversation>>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: '/v1/conversations',
      queryParams: query,
    });
    return response.data.map(flattenConversation);
  },
});

export { listConversations };
