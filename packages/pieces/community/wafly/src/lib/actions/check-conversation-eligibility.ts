import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  MessagePlan,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const checkConversationEligibility = createAction({
  auth: waflyManagementAuth,
  name: 'check_conversation_eligibility',
  displayName: 'Check Conversation Eligibility',
  description: 'Check whether Wafly can send a text or template in this conversation now.',
  audience: 'both',
  aiMetadata: {
    description:
      'Evaluates current provider policy, service-window and runtime readiness for a text or template without sending. Use immediately before conditional message branches; the response always describes the conversation provider and never a fallback provider.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    conversationId: waflyManagementProps.conversation,
    messageType: Property.StaticDropdown({
      displayName: 'Message Type',
      description: 'Text requires an open Official service window; templates require an Official connection.',
      required: true,
      defaultValue: 'TEXT',
      options: {
        options: [
          { label: 'Text', value: 'TEXT' },
          { label: 'Approved template', value: 'TEMPLATE' },
        ],
      },
    }),
  },
  async run(context) {
    const plan = await waflyManagementApiCall<MessagePlan>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: `/v1/conversations/${encodeURIComponent(context.propsValue.conversationId)}/eligibility`,
      queryParams: { messageType: context.propsValue.messageType },
    });
    return {
      conversation_id: plan.conversationId,
      provider: plan.provider,
      message_kind: plan.messageKind,
      mode: plan.mode,
      eligible_by_policy: plan.eligibleByPolicy,
      dispatch_ready: plan.dispatchReady,
      reason_code: plan.reasonCode,
      service_window_status: plan.windowStatus,
      service_window_expires_at: plan.windowExpiresAt,
      provider_fallback: plan.providerFallback,
    };
  },
});

export { checkConversationEligibility };
