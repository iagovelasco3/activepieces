import { HttpMethod } from '@activepieces/pieces-common';
import { Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  Contact,
  Conversation,
  formatTemplateSelection,
  InstanceSummary,
  PageResponse,
  waflyManagementApiCall,
} from './management';

function connectionLabel(instance: InstanceSummary): string {
  const name = instance.name?.trim() || instance.instance;
  const state = instance.connected ? 'connected' : 'not connected';
  return `${name} · ${instance.provider} · ${state}`;
}

function contactLabel(contact: Contact): string {
  return contact.name?.trim() || contact.email?.trim() || contact.phone || contact.id;
}

function conversationLabel(conversation: Conversation): string {
  const contact =
    conversation.contact.name?.trim() ||
    conversation.contact.phone?.trim() ||
    'Unresolved contact';
  const connection = conversation.connectionName?.trim() || conversation.instanceId;
  return `${contact} · ${conversation.provider} · ${connection}`;
}

function disabledOptions(placeholder: string): DropdownOptions {
  return { disabled: true, options: [], placeholder };
}

const productApiBaseUrl = Property.StaticDropdown({
  displayName: 'Product API Environment',
  description: 'Choose the exact Wafly API environment. Requests never fall back to another host.',
  required: true,
  defaultValue: 'https://wafly.com.br/api-managment',
  options: {
    options: [
      { label: 'Production', value: 'https://wafly.com.br/api-managment' },
      { label: 'Staging', value: 'https://staging.wafly.com.br/api-managment' },
    ],
  },
});

const connection = Property.Dropdown({
  auth: waflyManagementAuth,
  displayName: 'WhatsApp Connection',
  description: 'Choose the exact Official or Flex connection. Wafly never changes providers automatically.',
  refreshers: ['productApiBaseUrl'],
  required: true,
  options: async ({ auth, productApiBaseUrl }) => {
    if (!auth || typeof productApiBaseUrl !== 'string') {
      return disabledOptions('Connect the Wafly Product API and choose an environment first.');
    }
    try {
      const response = await waflyManagementApiCall<PageResponse<InstanceSummary>>({
        auth,
        baseUrl: productApiBaseUrl,
        method: HttpMethod.GET,
        resourceUri: '/instances',
        queryParams: { page: '1', limit: '100' },
      });
      return {
        disabled: false,
        options: response.data.map((instance) => ({
          label: connectionLabel(instance),
          value: instance.id,
        })),
      };
    } catch {
      return disabledOptions('Could not load Wafly connections. Check the Product API credential.');
    }
  },
});

const optionalConnection = Property.Dropdown({
  auth: waflyManagementAuth,
  displayName: 'WhatsApp Connection',
  description: 'Optionally limit results to one Official or Flex connection.',
  refreshers: ['productApiBaseUrl'],
  required: false,
  options: connection.options,
});

const contact = Property.Dropdown({
  auth: waflyManagementAuth,
  displayName: 'Contact',
  description: 'Choose one of the first 100 contacts in your Wafly account.',
  refreshers: ['productApiBaseUrl'],
  required: true,
  options: async ({ auth, productApiBaseUrl }) => {
    if (!auth || typeof productApiBaseUrl !== 'string') {
      return disabledOptions('Connect the Wafly Product API and choose an environment first.');
    }
    try {
      const response = await waflyManagementApiCall<PageResponse<Contact>>({
        auth,
        baseUrl: productApiBaseUrl,
        method: HttpMethod.GET,
        resourceUri: '/v1/contacts',
        queryParams: { page: '1', limit: '100' },
      });
      return {
        disabled: false,
        options: response.data.map((item) => ({
          label: contactLabel(item),
          value: item.id,
        })),
      };
    } catch {
      return disabledOptions('Could not load Wafly contacts. Check the Product API credential.');
    }
  },
});

const conversation = Property.Dropdown({
  auth: waflyManagementAuth,
  displayName: 'Conversation',
  description: 'Choose one of the 100 most recent account conversations.',
  refreshers: ['productApiBaseUrl'],
  required: true,
  options: async ({ auth, productApiBaseUrl }) => {
    if (!auth || typeof productApiBaseUrl !== 'string') {
      return disabledOptions('Connect the Wafly Product API and choose an environment first.');
    }
    try {
      const response = await waflyManagementApiCall<PageResponse<Conversation>>({
        auth,
        baseUrl: productApiBaseUrl,
        method: HttpMethod.GET,
        resourceUri: '/v1/conversations',
        queryParams: { page: '1', limit: '100' },
      });
      return {
        disabled: false,
        options: response.data.map((item) => ({
          label: conversationLabel(item),
          value: item.id,
        })),
      };
    } catch {
      return disabledOptions('Could not load Wafly conversations. Check the Product API credential.');
    }
  },
});

const contactLists = Property.MultiSelectDropdown({
  auth: waflyManagementAuth,
  displayName: 'Contact Lists',
  description: 'Optionally add this contact to one or more existing Wafly lists.',
  refreshers: ['productApiBaseUrl'],
  required: false,
  options: async ({ auth, productApiBaseUrl }) => {
    if (!auth || typeof productApiBaseUrl !== 'string') {
      return disabledOptions('Connect the Wafly Product API and choose an environment first.');
    }
    try {
      const response = await waflyManagementApiCall<PageResponse<ContactList>>({
        auth,
        baseUrl: productApiBaseUrl,
        method: HttpMethod.GET,
        resourceUri: '/v1/contact-lists',
        queryParams: { page: '1', limit: '100' },
      });
      return {
        disabled: false,
        options: response.data.map((item) => ({
          label: item.name,
          value: item.id,
        })),
      };
    } catch {
      return disabledOptions('Could not load Wafly contact lists. Check the Product API credential.');
    }
  },
});

const optionalContactList = Property.Dropdown({
  auth: waflyManagementAuth,
  displayName: 'Contact List',
  description: 'Optionally limit results to one existing Wafly contact list.',
  refreshers: ['productApiBaseUrl'],
  required: false,
  options: contactLists.options,
});

const template = Property.Dropdown({
  auth: waflyManagementAuth,
  displayName: 'Approved Template',
  description: 'Only approved templates for the selected Official conversation are shown.',
  refreshers: ['productApiBaseUrl', 'conversationId'],
  required: true,
  options: async ({ auth, productApiBaseUrl, conversationId }) => {
    if (
      !auth ||
      typeof productApiBaseUrl !== 'string' ||
      typeof conversationId !== 'string' ||
      !conversationId.trim()
    ) {
      return disabledOptions('Select an Official conversation first.');
    }
    try {
      const selectedConversation = await waflyManagementApiCall<Conversation>({
        auth,
        baseUrl: productApiBaseUrl,
        method: HttpMethod.GET,
        resourceUri: `/v1/conversations/${encodeURIComponent(conversationId)}`,
      });
      if (selectedConversation.provider !== 'OFFICIAL') {
        return disabledOptions('Templates are available only for Official conversations.');
      }
      const response = await waflyManagementApiCall<PageResponse<OfficialTemplate>>({
        auth,
        baseUrl: productApiBaseUrl,
        method: HttpMethod.GET,
        resourceUri: '/official/templates',
        queryParams: {
          page: '1',
          limit: '100',
          instanceId: selectedConversation.instanceId,
          status: 'APPROVED',
        },
      });
      return {
        disabled: false,
        options: response.data.map((item) => ({
          label: `${item.name} · ${item.language} · revision ${item.currentRevision}`,
          value: formatTemplateSelection(item.id, item.currentRevision),
        })),
      };
    } catch {
      return disabledOptions('Could not load approved Wafly templates. Refresh and try again.');
    }
  },
});

const waflyManagementProps = {
  productApiBaseUrl,
  connection,
  optionalConnection,
  contact,
  conversation,
  contactLists,
  optionalContactList,
  template,
};

type OfficialTemplate = {
  id: string;
  name: string;
  language: string;
  currentRevision: number;
};

type ContactList = {
  id: string;
  name: string;
};

type DropdownOptions = {
  disabled: boolean;
  options: Array<{ label: string; value: string }>;
  placeholder?: string;
};

export { waflyManagementProps };
