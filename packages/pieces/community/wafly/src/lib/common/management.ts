import {
  AuthenticationType,
  httpClient,
  HttpMethod,
  QueryParams,
} from '@activepieces/pieces-common';

async function waflyManagementApiCall<T>({
  auth,
  baseUrl,
  method,
  resourceUri,
  body,
  queryParams,
}: ManagementApiRequest): Promise<T> {
  const credentials = requireManagementCredentials(auth);
  const normalizedBaseUrl = normalizeProductApiBaseUrl(baseUrl);
  const token = credentials.secret_text;

  try {
    const response = await httpClient.sendRequest<T>({
      method,
      url: `${normalizedBaseUrl}${normalizeResourceUri(resourceUri)}`,
      authentication: {
        type: AuthenticationType.BEARER_TOKEN,
        token,
      },
      body,
      queryParams,
    });
    return response.body;
  } catch (error) {
    throw managementApiError(error);
  }
}

function normalizeProductApiBaseUrl(value: unknown): string {
  const normalized = typeof value === 'string'
    ? value.trim().replace(/\/+$/, '')
    : '';
  if (!ALLOWED_PRODUCT_API_BASE_URLS.has(normalized)) {
    throw new Error(
      'Product API Base URL must be https://wafly.com.br/api-managment or https://staging.wafly.com.br/api-managment.'
    );
  }
  return normalized;
}

function requireManagementCredentials(auth: unknown): ManagementCredentials {
  if (
    !isRecord(auth) ||
    typeof auth['secret_text'] !== 'string' ||
    !auth['secret_text'].trim()
  ) {
    throw new Error(
      'This action requires the Unified Product API connection, not the Flex / Instance connection.'
    );
  }
  return {
    secret_text: auth['secret_text'].trim(),
  };
}

function flattenContact(contact: Contact): FlatContact {
  const primaryIdentity =
    contact.identities.find((identity) => identity.primary) ??
    contact.identities.at(0);
  return {
    contact_id: contact.id,
    name: contact.name,
    email: contact.email,
    phone: contact.phone,
    provider: primaryIdentity?.provider ?? null,
    connection_ids: contact.identities
      .map((identity) => identity.connectionId)
      .join(','),
    tags: contact.tags.join(','),
    list_ids: contact.listIds.join(','),
    consent_status: contact.consentStatus,
    custom_fields_json: JSON.stringify(contact.customFields),
    consent_timeline_json: JSON.stringify(contact.consentTimeline),
    created_at: contact.createdAt,
    updated_at: contact.updatedAt,
  };
}

function flattenConversation(conversation: Conversation): FlatConversation {
  return {
    conversation_id: conversation.id,
    instance_id: conversation.instanceId,
    connection_name: conversation.connectionName,
    provider: conversation.provider,
    contact_id: conversation.contact.id,
    contact_name: conversation.contact.name,
    contact_phone: conversation.contact.phone,
    contact_resolution_status: conversation.contact.status,
    last_message_direction: conversation.lastMessage.direction,
    last_message_type: conversation.lastMessage.type,
    last_message_status: conversation.lastMessage.status,
    last_message_at: conversation.lastMessage.at,
    service_window_status: conversation.serviceWindow.status,
    service_window_last_inbound_at: conversation.serviceWindow.lastInboundAt,
    service_window_expires_at: conversation.serviceWindow.expiresAt,
    service_window_hours: conversation.serviceWindow.hours,
    unread_count: conversation.unreadCount,
    updated_at: conversation.updatedAt,
  };
}

function flattenMessage(message: ConversationMessage): FlatConversationMessage {
  return {
    message_id: message.id,
    direction: message.direction,
    type: message.type,
    text: message.content.text,
    caption: message.content.caption,
    mime_type: message.content.mimeType,
    media_type: message.content.mediaType,
    status: message.status,
    failure_code: message.failureCode,
    occurred_at: message.occurredAt,
    updated_at: message.updatedAt,
  };
}

function assertDispatchReady(plan: MessagePlan): void {
  if (!plan.eligibleByPolicy || !plan.dispatchReady) {
    const reason = plan.reasonCode ?? 'UNIFIED_MESSAGE_DISPATCH_UNAVAILABLE';
    throw new Error(
      `Wafly refused the send during eligibility checking: ${reason}. No provider fallback was attempted.`
    );
  }
  if (plan.providerFallback) {
    throw new Error(
      'Wafly returned an unsafe provider fallback plan. The message was not sent.'
    );
  }
}

function validateIdempotencyKey(value: string): string {
  const key = value.trim();
  if (!/^[A-Za-z0-9._:-]{8,200}$/.test(key)) {
    throw new Error(
      'Idempotency Key must contain 8 to 200 letters, numbers, dots, underscores, colons or hyphens.'
    );
  }
  return key;
}

function parseTemplateSelection(value: string): TemplateSelection {
  const markerIndex = value.lastIndexOf(TEMPLATE_REVISION_MARKER);
  const templateId = value.slice(0, markerIndex);
  const revision = Number(value.slice(markerIndex + TEMPLATE_REVISION_MARKER.length));
  if (
    markerIndex < 1 ||
    templateId.length > 128 ||
    !Number.isInteger(revision) ||
    revision < 1
  ) {
    throw new Error(
      'The selected template is invalid. Refresh the template field and select it again.'
    );
  }
  return { templateId, revision };
}

function formatTemplateSelection(templateId: string, revision: number): string {
  return `${templateId}${TEMPLATE_REVISION_MARKER}${revision}`;
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const items: unknown[] = value;
  return items
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function normalizeStringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        (entry): entry is [string, string] =>
          entry[0].trim().length > 0 && typeof entry[1] === 'string'
      )
      .map(([key, item]) => [key.trim(), item])
  );
}

function normalizeTemplateParameters(value: unknown): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(
      'Template Parameters must be an ordered list of at most 100 text values, each up to 4096 characters.'
    );
  }
  const items: unknown[] = value;
  if (
    items.length > 100 ||
    items.some((item) => typeof item !== 'string' || item.length > 4096)
  ) {
    throw new Error(
      'Template Parameters must be an ordered list of at most 100 text values, each up to 4096 characters.'
    );
  }
  return items.filter((item): item is string => typeof item === 'string');
}

function pageQuery(page: number | undefined, limit: number | undefined): QueryParams {
  const safePage = numberInRange(page, 1, 10000, 1, 'Page');
  const safeLimit = numberInRange(limit, 1, 100, 25, 'Page Size');
  return { page: String(safePage), limit: String(safeLimit) };
}

function addOptionalQuery(
  query: QueryParams,
  key: string,
  value: string | undefined
): QueryParams {
  const normalized = value?.trim();
  return normalized ? { ...query, [key]: normalized } : query;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeResourceUri(resourceUri: string): string {
  const value = resourceUri.trim();
  if (!value.startsWith('/') || value.startsWith('//')) {
    throw new Error('Wafly Product API resource path is invalid.');
  }
  return value;
}

function managementApiError(error: unknown): Error {
  const response = isRecord(error) && isRecord(error['response'])
    ? error['response']
    : undefined;
  const status = response && typeof response['status'] === 'number'
    ? response['status']
    : undefined;
  const body = response && isRecord(response['body']) ? response['body'] : undefined;
  const detail = body && isRecord(body['error']) ? body['error'] : undefined;
  const code = detail && typeof detail['code'] === 'string'
    ? detail['code']
    : undefined;
  const message = detail && typeof detail['message'] === 'string'
    ? detail['message']
    : undefined;
  const parts = [
    status ? `HTTP ${status}` : undefined,
    code,
    message,
  ].filter((part): part is string => Boolean(part));
  return new Error(
    parts.length > 0
      ? `Wafly Product API request failed: ${parts.join(' - ')}`
      : 'Wafly Product API request failed due to a network or authentication error.'
  );
}

function numberInRange(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
  label: string
): number {
  if (value === undefined) {
    return fallback;
  }
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${label} must be an integer from ${min} to ${max}.`);
  }
  return value;
}

const ALLOWED_PRODUCT_API_BASE_URLS = new Set([
  'https://wafly.com.br/api-managment',
  'https://staging.wafly.com.br/api-managment',
]);
const TEMPLATE_REVISION_MARKER = '::revision::';

type ManagementApiRequest = {
  auth: ManagementCredentials;
  baseUrl: string;
  method: HttpMethod;
  resourceUri: string;
  body?: unknown;
  queryParams?: QueryParams;
};

type ManagementCredentials = {
  secret_text: string;
};

type PageResponse<T> = {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
};

type ContactIdentity = {
  connectionId: string;
  provider: string;
  channel: string;
  address: string;
  primary: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
};

type ContactConsent = {
  status: string;
  purpose: string;
  source: string;
  evidenceRef?: string;
  occurredAt?: string;
  expiresAt?: string;
};

type Contact = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  identities: ContactIdentity[];
  tags: string[];
  customFields: Record<string, string>;
  listIds: string[];
  consentStatus: string;
  consentTimeline: ContactConsent[];
  createdAt: string;
  updatedAt: string;
};

type InstanceSummary = {
  id: string;
  instance: string;
  provider: string;
  connected: boolean;
  phoneConnected: string | null;
  statusInstance: string | null;
  name: string | null;
};

type ProviderCapabilities = {
  provider: string;
  version: number;
  capabilities: Array<{
    name: string;
    availability: string;
    reasonCode: string | null;
  }>;
};

type ConversationContact = {
  id: string | null;
  name: string | null;
  phone: string | null;
  participantKey: string | null;
  status: string;
};

type Conversation = {
  id: string;
  instanceId: string;
  connectionName: string | null;
  provider: string;
  contact: ConversationContact;
  lastMessage: {
    direction: string | null;
    type: string | null;
    status: string | null;
    at: string | null;
  };
  serviceWindow: {
    status: string;
    lastInboundAt: string | null;
    expiresAt: string | null;
    hours: number | null;
  };
  unreadCount: number;
  updatedAt: string;
};

type ConversationMessage = {
  id: string;
  direction: string;
  type: string;
  content: {
    text: string | null;
    caption: string | null;
    mimeType: string | null;
    mediaType: string | null;
  };
  status: string | null;
  failureCode: string | null;
  occurredAt: string;
  updatedAt: string;
};

type MessagePlan = {
  conversationId: string;
  provider: string;
  messageKind: string;
  mode: string;
  eligibleByPolicy: boolean;
  dispatchReady: boolean;
  reasonCode: string | null;
  windowStatus: string;
  windowExpiresAt: string | null;
  providerFallback: boolean;
};

type SendReceipt = {
  messageId: string;
  provider: string;
  providerMessageId: string;
  status: string;
};

type FlatContact = {
  contact_id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  provider: string | null;
  connection_ids: string;
  tags: string;
  list_ids: string;
  consent_status: string;
  custom_fields_json: string;
  consent_timeline_json: string;
  created_at: string;
  updated_at: string;
};

type FlatConversation = {
  conversation_id: string;
  instance_id: string;
  connection_name: string | null;
  provider: string;
  contact_id: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_resolution_status: string;
  last_message_direction: string | null;
  last_message_type: string | null;
  last_message_status: string | null;
  last_message_at: string | null;
  service_window_status: string;
  service_window_last_inbound_at: string | null;
  service_window_expires_at: string | null;
  service_window_hours: number | null;
  unread_count: number;
  updated_at: string;
};

type FlatConversationMessage = {
  message_id: string;
  direction: string;
  type: string;
  text: string | null;
  caption: string | null;
  mime_type: string | null;
  media_type: string | null;
  status: string | null;
  failure_code: string | null;
  occurred_at: string;
  updated_at: string;
};

type TemplateSelection = {
  templateId: string;
  revision: number;
};

export {
  addOptionalQuery,
  assertDispatchReady,
  flattenContact,
  flattenConversation,
  flattenMessage,
  formatTemplateSelection,
  normalizeProductApiBaseUrl,
  normalizeStringArray,
  normalizeStringRecord,
  normalizeTemplateParameters,
  pageQuery,
  parseTemplateSelection,
  validateIdempotencyKey,
  waflyManagementApiCall,
};

export type {
  Contact,
  ContactConsent,
  Conversation,
  ConversationMessage,
  FlatContact,
  FlatConversation,
  FlatConversationMessage,
  InstanceSummary,
  MessagePlan,
  PageResponse,
  ProviderCapabilities,
  SendReceipt,
};
