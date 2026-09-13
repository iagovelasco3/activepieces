import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  assertDispatchReady,
  MessagePlan,
  SendReceipt,
  validateIdempotencyKey,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const sendConversationText = createAction({
  auth: waflyManagementAuth,
  name: 'send_conversation_text',
  displayName: 'Send Conversation Text',
  description: 'Send text through the exact provider already bound to a Wafly conversation.',
  audience: 'both',
  aiMetadata: {
    description:
      'Checks eligibility and sends text in one existing Wafly conversation using its exact Official or Flex provider. The caller-supplied idempotency key makes an identical retry safe; Wafly refuses closed Official windows and never falls back.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    conversationId: waflyManagementProps.conversation,
    text: Property.LongText({
      displayName: 'Message',
      description: 'Text from 1 to 4096 characters.',
      required: true,
    }),
    idempotencyKey: Property.ShortText({
      displayName: 'Idempotency Key',
      description: 'Stable unique key for this intended message, 8-200 characters using letters, numbers, . _ : or -.',
      required: true,
    }),
  },
  async run(context) {
    const text = context.propsValue.text.trim();
    if (!text || text.length > 4096) {
      throw new Error('Message must contain 1 to 4096 characters.');
    }
    const idempotencyKey = validateIdempotencyKey(context.propsValue.idempotencyKey);
    const resourceUri = `/v1/conversations/${encodeURIComponent(context.propsValue.conversationId)}`;
    const plan = await waflyManagementApiCall<MessagePlan>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: `${resourceUri}/eligibility`,
      queryParams: { messageType: 'TEXT' },
    });
    assertDispatchReady(plan);
    const receipt = await waflyManagementApiCall<SendReceipt>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.POST,
      resourceUri: `${resourceUri}/messages`,
      body: { text, idempotencyKey },
    });
    return {
      message_id: receipt.messageId,
      provider: receipt.provider,
      provider_message_id: receipt.providerMessageId,
      status: receipt.status,
    };
  },
});

export { sendConversationText };
