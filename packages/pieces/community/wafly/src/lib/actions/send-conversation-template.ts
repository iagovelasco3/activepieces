import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  assertDispatchReady,
  MessagePlan,
  normalizeTemplateParameters,
  parseTemplateSelection,
  SendReceipt,
  validateIdempotencyKey,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const sendConversationTemplate = createAction({
  auth: waflyManagementAuth,
  name: 'send_conversation_template',
  displayName: 'Send Conversation Template',
  description: 'Send an approved Meta template in an Official Wafly conversation.',
  audience: 'both',
  aiMetadata: {
    description:
      'Checks eligibility and sends one approved template revision in an Official Wafly conversation. Parameters must follow template order, and the stable idempotency key makes an identical retry safe; Flex or provider fallback is always refused.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    conversationId: waflyManagementProps.conversation,
    template: waflyManagementProps.template,
    parameters: Property.Array({
      displayName: 'Template Parameters',
      description: 'Values in Meta placeholder order: the first item fills {{1}}, the second fills {{2}}, and so on.',
      required: false,
    }),
    idempotencyKey: Property.ShortText({
      displayName: 'Idempotency Key',
      description: 'Stable unique key for this intended message, 8-200 characters using letters, numbers, . _ : or -.',
      required: true,
    }),
  },
  async run(context) {
    const selectedTemplate = parseTemplateSelection(context.propsValue.template);
    const idempotencyKey = validateIdempotencyKey(context.propsValue.idempotencyKey);
    const resourceUri = `/v1/conversations/${encodeURIComponent(context.propsValue.conversationId)}`;
    const plan = await waflyManagementApiCall<MessagePlan>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: `${resourceUri}/eligibility`,
      queryParams: { messageType: 'TEMPLATE' },
    });
    assertDispatchReady(plan);
    if (plan.provider !== 'OFFICIAL') {
      throw new Error('Templates require the Official provider. No message was sent.');
    }
    const receipt = await waflyManagementApiCall<SendReceipt>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.POST,
      resourceUri: `${resourceUri}/template-messages`,
      body: {
        templateId: selectedTemplate.templateId,
        revision: selectedTemplate.revision,
        parameters: normalizeTemplateParameters(context.propsValue.parameters),
        idempotencyKey,
      },
    });
    return {
      message_id: receipt.messageId,
      provider: receipt.provider,
      provider_message_id: receipt.providerMessageId,
      status: receipt.status,
    };
  },
});

export { sendConversationTemplate };
