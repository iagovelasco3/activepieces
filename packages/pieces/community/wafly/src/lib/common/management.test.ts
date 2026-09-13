import {
  AuthenticationType,
  httpClient,
  HttpMethod,
  HttpRequest,
} from '@activepieces/pieces-common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertDispatchReady,
  Contact,
  Conversation,
  ConversationMessage,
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
} from './management';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Product API boundary', () => {
  it('accepts only the production and staging HTTPS roots', () => {
    expect(normalizeProductApiBaseUrl('https://wafly.com.br/api-managment/')).toBe(
      'https://wafly.com.br/api-managment'
    );
    expect(normalizeProductApiBaseUrl(' https://staging.wafly.com.br/api-managment ')).toBe(
      'https://staging.wafly.com.br/api-managment'
    );
    expect(() => normalizeProductApiBaseUrl('http://wafly.com.br/api-managment')).toThrow();
    expect(() => normalizeProductApiBaseUrl('https://evil.example/api-managment')).toThrow();
    expect(() => normalizeProductApiBaseUrl('https://wafly.com.br/api-managment?next=evil')).toThrow();
  });

  it('sends the token only as Bearer auth to the selected allowed root', async () => {
    let sentRequest: HttpRequest | undefined;
    vi.spyOn(httpClient, 'sendRequest').mockImplementation(async (request) => {
      sentRequest = request;
      return { status: 200, headers: {}, body: { ok: true } };
    });

    await waflyManagementApiCall<{ ok: boolean }>({
      auth: {
        secret_text: 'secret-token',
      },
      baseUrl: 'https://staging.wafly.com.br/api-managment',
      method: HttpMethod.GET,
      resourceUri: '/v1/contacts',
      queryParams: { page: '1' },
    });

    expect(sentRequest).toMatchObject({
      method: HttpMethod.GET,
      url: 'https://staging.wafly.com.br/api-managment/v1/contacts',
      authentication: {
        type: AuthenticationType.BEARER_TOKEN,
        token: 'secret-token',
      },
    });
  });

  it('returns an actionable structured error without leaking credentials', async () => {
    vi.spyOn(httpClient, 'sendRequest').mockRejectedValue({
      response: {
        status: 409,
        body: {
          error: {
            code: 'PROVIDER_MISMATCH',
            message: 'Connection provider does not match.',
          },
        },
      },
    });

    const request = waflyManagementApiCall({
      auth: {
        secret_text: 'must-not-leak',
      },
      baseUrl: 'https://wafly.com.br/api-managment',
      method: HttpMethod.GET,
      resourceUri: '/v1/conversations/one',
    });

    await expect(request).rejects.toThrow(
      'HTTP 409 - PROVIDER_MISMATCH - Connection provider does not match.'
    );
    await expect(request).rejects.not.toThrow('must-not-leak');
  });
});

describe('fail-closed messaging helpers', () => {
  it('round-trips an approved template selection', () => {
    const value = formatTemplateSelection('template-123', 4);
    expect(parseTemplateSelection(value)).toEqual({
      templateId: 'template-123',
      revision: 4,
    });
    expect(() => parseTemplateSelection('template-123')).toThrow();
    expect(() => parseTemplateSelection('template-123::revision::0')).toThrow();
  });

  it('accepts only backend-compatible idempotency keys', () => {
    expect(validateIdempotencyKey('flow:order-123')).toBe('flow:order-123');
    expect(() => validateIdempotencyKey('short')).toThrow();
    expect(() => validateIdempotencyKey('invalid key')).toThrow();
  });

  it('refuses invalid pagination instead of silently changing the request', () => {
    expect(pageQuery(undefined, undefined)).toEqual({ page: '1', limit: '25' });
    expect(() => pageQuery(0, 25)).toThrow('Page must be an integer from 1 to 10000.');
    expect(() => pageQuery(1, 101)).toThrow('Page Size must be an integer from 1 to 100.');
  });

  it('refuses blocked and fallback plans', () => {
    expect(() => assertDispatchReady({
      conversationId: 'conversation-1',
      provider: 'OFFICIAL',
      messageKind: 'TEXT',
      mode: 'OFFICIAL_TEMPLATE_REQUIRED',
      eligibleByPolicy: false,
      dispatchReady: false,
      reasonCode: 'OFFICIAL_TEMPLATE_REQUIRED',
      windowStatus: 'CLOSED',
      windowExpiresAt: null,
      providerFallback: false,
    })).toThrow('OFFICIAL_TEMPLATE_REQUIRED');
    expect(() => assertDispatchReady({
      conversationId: 'conversation-1',
      provider: 'OFFICIAL',
      messageKind: 'TEXT',
      mode: 'OFFICIAL_SESSION_TEXT',
      eligibleByPolicy: true,
      dispatchReady: true,
      reasonCode: null,
      windowStatus: 'OPEN',
      windowExpiresAt: null,
      providerFallback: true,
    })).toThrow('unsafe provider fallback');
  });
});

describe('table-ready outputs', () => {
  it('normalizes arrays and string-only custom fields', () => {
    expect(normalizeStringArray([' sales ', '', 42, 'vip'])).toEqual(['sales', 'vip']);
    expect(normalizeStringRecord({ plan: 'pro', attempts: 2, ' region ': 'br' })).toEqual({
      plan: 'pro',
      region: 'br',
    });
  });

  it('preserves template parameter positions and rejects non-text values', () => {
    expect(normalizeTemplateParameters(['first', '', ' third '])).toEqual([
      'first',
      '',
      ' third ',
    ]);
    expect(() => normalizeTemplateParameters(['first', 2])).toThrow();
  });

  it('flattens contacts, conversations and messages', () => {
    expect(flattenContact(CONTACT)).toMatchObject({
      contact_id: 'contact-1',
      provider: 'OFFICIAL',
      tags: 'vip,sales',
      custom_fields_json: '{"plan":"pro"}',
    });
    expect(flattenConversation(CONVERSATION)).toMatchObject({
      conversation_id: 'conversation-1',
      provider: 'OFFICIAL',
      contact_name: 'Maria',
      service_window_status: 'OPEN',
    });
    expect(flattenMessage(MESSAGE)).toEqual({
      message_id: 'message-1',
      direction: 'INBOUND',
      type: 'TEXT',
      text: 'Hello',
      caption: null,
      mime_type: null,
      media_type: null,
      status: 'DELIVERED',
      failure_code: null,
      occurred_at: '2026-09-13T12:00:00Z',
      updated_at: '2026-09-13T12:00:01Z',
    });
  });
});

const CONTACT: Contact = {
  id: 'contact-1',
  name: 'Maria',
  email: 'maria@example.com',
  phone: '5511999999999',
  identities: [{
    connectionId: 'instance-1',
    provider: 'OFFICIAL',
    channel: 'WHATSAPP',
    address: '5511999999999',
    primary: true,
    firstSeenAt: '2026-09-13T10:00:00Z',
    lastSeenAt: '2026-09-13T12:00:00Z',
  }],
  tags: ['vip', 'sales'],
  customFields: { plan: 'pro' },
  listIds: ['list-1'],
  consentStatus: 'VERIFIED_ACTIVE',
  consentTimeline: [],
  createdAt: '2026-09-13T10:00:00Z',
  updatedAt: '2026-09-13T12:00:00Z',
};

const CONVERSATION: Conversation = {
  id: 'conversation-1',
  instanceId: 'instance-1',
  connectionName: 'Sales',
  provider: 'OFFICIAL',
  contact: {
    id: 'contact-1',
    name: 'Maria',
    phone: '5511999999999',
    participantKey: 'hash',
    status: 'RESOLVED',
  },
  lastMessage: {
    direction: 'INBOUND',
    type: 'TEXT',
    status: 'DELIVERED',
    at: '2026-09-13T12:00:00Z',
  },
  serviceWindow: {
    status: 'OPEN',
    lastInboundAt: '2026-09-13T12:00:00Z',
    expiresAt: '2026-09-14T12:00:00Z',
    hours: 24,
  },
  unreadCount: 1,
  updatedAt: '2026-09-13T12:00:01Z',
};

const MESSAGE: ConversationMessage = {
  id: 'message-1',
  direction: 'INBOUND',
  type: 'TEXT',
  content: {
    text: 'Hello',
    caption: null,
    mimeType: null,
    mediaType: null,
  },
  status: 'DELIVERED',
  failureCode: null,
  occurredAt: '2026-09-13T12:00:00Z',
  updatedAt: '2026-09-13T12:00:01Z',
};
