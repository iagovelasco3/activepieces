import { describe, expect, it } from 'vitest';
import { wafly } from './index';

describe('Wafly piece metadata', () => {
  it('keeps legacy actions and exposes all unified actions', () => {
    expect(Object.keys(wafly.actions())).toEqual(expect.arrayContaining([
      'get_provider_capabilities',
      'list_contacts',
      'get_contact',
      'upsert_contact',
      'list_conversations',
      'list_conversation_messages',
      'check_conversation_eligibility',
      'send_conversation_text',
      'send_conversation_template',
      'send_text',
      'send_media',
      'get_instance_status',
    ]));
  });

  it('keeps unified and Flex credentials as distinct connection types', () => {
    if (!Array.isArray(wafly.auth)) {
      throw new Error('Wafly must expose multiple connection types.');
    }
    expect(wafly.auth.map((auth) => auth.type)).toEqual([
      'SECRET_TEXT',
      'CUSTOM_AUTH',
    ]);
  });

  it('defaults unified actions to production while retaining staging', () => {
    const action = wafly.getAction('list_contacts');
    const environment = action?.props['productApiBaseUrl'];
    expect(environment).toMatchObject({
      defaultValue: 'https://wafly.com.br/api-managment',
      options: {
        options: expect.arrayContaining([
          {
            label: 'Staging',
            value: 'https://staging.wafly.com.br/api-managment',
          },
        ]),
      },
    });
  });
});
