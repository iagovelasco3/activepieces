import { createPiece, PieceCategory } from '@activepieces/pieces-framework';

import { waflyManagementAuth } from './lib/auth';
import { waflyAuth } from './lib/common';
import { checkConversationEligibility } from './lib/actions/check-conversation-eligibility';
import { sendText } from './lib/actions/send-text';
import { sendMedia } from './lib/actions/send-media';
import { sendPoll } from './lib/actions/send-poll';
import { getInstanceStatus } from './lib/actions/get-instance-status';
import { getProviderCapabilities } from './lib/actions/get-provider-capabilities';
import { getContact } from './lib/actions/get-contact';
import { checkPhones } from './lib/actions/check-phones';
import { createGroup } from './lib/actions/create-group';
import { listContacts } from './lib/actions/list-contacts';
import { listConversationMessages } from './lib/actions/list-conversation-messages';
import { listConversations } from './lib/actions/list-conversations';
import { sendConversationTemplate } from './lib/actions/send-conversation-template';
import { sendConversationText } from './lib/actions/send-conversation-text';
import { setMessageBuffer } from './lib/actions/set-message-buffer';
import { setTranscription } from './lib/actions/set-transcription';
import { upsertContact } from './lib/actions/upsert-contact';
import { newMessage } from './lib/triggers/new-message';

export { waflyAuth, waflyManagementAuth };

export const wafly = createPiece({
  displayName: 'Wafly',
  description:
    'WhatsApp API that groups a person\'s split messages into one event and transcribes voice notes, so an AI agent answers once with the whole question.',
  auth: [waflyManagementAuth, waflyAuth],
  minimumSupportedRelease: '0.36.1',
  logoUrl:
    'https://raw.githubusercontent.com/iagovelasco3/n8n-nodes-wafly/main/nodes/Wafly/wafly.svg',
  categories: [PieceCategory.COMMUNICATION],
  authors: ['iagovelasco3'],
  actions: [
    getProviderCapabilities,
    listContacts,
    getContact,
    upsertContact,
    listConversations,
    listConversationMessages,
    checkConversationEligibility,
    sendConversationText,
    sendConversationTemplate,
    sendText,
    sendMedia,
    sendPoll,
    createGroup,
    checkPhones,
    getInstanceStatus,
    setMessageBuffer,
    setTranscription,
  ],
  triggers: [newMessage],
});
