import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  ConversationMessage,
  flattenMessage,
  PageResponse,
  pageQuery,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const listConversationMessages = createAction({
  auth: waflyManagementAuth,
  name: 'list_conversation_messages',
  displayName: 'List Conversation Messages',
  description: 'List decrypted, account-scoped messages for one conversation.',
  audience: 'both',
  aiMetadata: {
    description:
      'Lists one page of messages from one selected Wafly conversation, including direction, content type, delivery status and failure code. Use List Conversations first when you need to locate the conversation; safe to retry.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    conversationId: waflyManagementProps.conversation,
    page: Property.Number({
      displayName: 'Page',
      description: 'Page number from 1 to 10000.',
      required: false,
      defaultValue: 1,
    }),
    limit: Property.Number({
      displayName: 'Page Size',
      description: 'Number of messages from 1 to 100.',
      required: false,
      defaultValue: 50,
    }),
  },
  async run(context) {
    const response = await waflyManagementApiCall<PageResponse<ConversationMessage>>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: `/v1/conversations/${encodeURIComponent(context.propsValue.conversationId)}/messages`,
      queryParams: pageQuery(context.propsValue.page, context.propsValue.limit),
    });
    return response.data.map(flattenMessage);
  },
});

export { listConversationMessages };
