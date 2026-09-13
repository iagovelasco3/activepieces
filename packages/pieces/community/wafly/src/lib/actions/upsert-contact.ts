import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  Contact,
  ContactConsent,
  flattenContact,
  normalizeStringArray,
  normalizeStringRecord,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const upsertContact = createAction({
  auth: waflyManagementAuth,
  name: 'upsert_contact',
  displayName: 'Create or Update Contact',
  description: 'Upsert a canonical contact and identity for one exact Wafly connection.',
  audience: 'both',
  aiMetadata: {
    description:
      'Creates or updates a canonical Wafly contact using the selected connection and phone identity. Use it to synchronize CRM data, tags, custom fields, lists and explicit consent evidence; retrying the same identity updates rather than duplicates.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    connectionId: waflyManagementProps.connection,
    phone: Property.ShortText({
      displayName: 'WhatsApp Phone',
      description: 'International phone number, for example 5511999999999.',
      required: true,
    }),
    name: Property.ShortText({
      displayName: 'Name',
      description: 'Contact display name. Maximum 160 characters.',
      required: false,
    }),
    email: Property.ShortText({
      displayName: 'Email',
      description: 'Valid email address. Maximum 254 characters.',
      required: false,
    }),
    tags: Property.Array({
      displayName: 'Tags',
      description: 'Optional contact tags, one value per item.',
      required: false,
    }),
    customFields: Property.Object({
      displayName: 'Custom Fields',
      description: 'Optional string key-value fields such as plano: premium.',
      required: false,
    }),
    listIds: waflyManagementProps.contactLists,
    consentStatus: Property.StaticDropdown({
      displayName: 'Consent Status',
      description: 'Optional explicit WhatsApp messaging consent decision.',
      required: false,
      options: {
        options: [
          { label: 'Verified active', value: 'VERIFIED_ACTIVE' },
          { label: 'Revoked / opted out', value: 'REVOKED' },
          { label: 'Unverified', value: 'UNVERIFIED' },
          { label: 'Expired', value: 'EXPIRED' },
        ],
      },
    }),
    consentPurpose: Property.ShortText({
      displayName: 'Consent Purpose',
      description: 'Required with a consent status, for example WHATSAPP_MESSAGES.',
      required: false,
    }),
    consentSource: Property.ShortText({
      displayName: 'Consent Source',
      description: 'Required with a consent status, for example CRM_SYNC or WEB_FORM.',
      required: false,
    }),
    consentEvidenceReference: Property.ShortText({
      displayName: 'Consent Evidence Reference',
      description: 'Optional external audit reference. Do not place secrets here.',
      required: false,
    }),
    consentExpiresAt: Property.DateTime({
      displayName: 'Consent Expires At',
      description: 'Optional ISO 8601 expiration timestamp.',
      required: false,
    }),
  },
  async run(context) {
    const consent = buildConsent({
      status: context.propsValue.consentStatus,
      purpose: context.propsValue.consentPurpose,
      source: context.propsValue.consentSource,
      evidenceRef: context.propsValue.consentEvidenceReference,
      expiresAt: context.propsValue.consentExpiresAt,
    });
    const response = await waflyManagementApiCall<Contact>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.POST,
      resourceUri: '/v1/contacts/upsert',
      body: {
        connectionId: context.propsValue.connectionId,
        phone: context.propsValue.phone,
        name: optionalText(context.propsValue.name),
        email: optionalText(context.propsValue.email),
        tags: normalizeStringArray(context.propsValue.tags),
        customFields: normalizeStringRecord(context.propsValue.customFields),
        listIds: normalizeStringArray(context.propsValue.listIds),
        consent,
      },
    });
    return flattenContact(response);
  },
});

function buildConsent(input: ContactConsentInput): ContactConsent | undefined {
  if (!input.status) {
    return undefined;
  }
  const purpose = optionalText(input.purpose);
  const source = optionalText(input.source);
  if (!purpose || !source) {
    throw new Error('Consent Purpose and Consent Source are required when Consent Status is set.');
  }
  return {
    status: input.status,
    purpose,
    source,
    evidenceRef: optionalText(input.evidenceRef),
    expiresAt: optionalText(input.expiresAt),
  };
}

function optionalText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

type ContactConsentInput = {
  status: string | undefined;
  purpose: string | undefined;
  source: string | undefined;
  evidenceRef: string | undefined;
  expiresAt: string | undefined;
};

export { upsertContact };
