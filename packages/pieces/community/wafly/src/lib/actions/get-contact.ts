import { HttpMethod } from '@activepieces/pieces-common';
import { createAction } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  Contact,
  flattenContact,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const getContact = createAction({
  auth: waflyManagementAuth,
  name: 'get_contact',
  displayName: 'Get Contact',
  description: 'Get one canonical contact, including lists and consent history.',
  audience: 'both',
  aiMetadata: {
    description:
      'Reads one account-scoped Wafly contact selected by name, email or phone. Use it when downstream steps need the current canonical profile, tags, custom fields or consent state; safe to retry.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    contactId: waflyManagementProps.contact,
  },
  async run(context) {
    const response = await waflyManagementApiCall<Contact>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: `/v1/contacts/${encodeURIComponent(context.propsValue.contactId)}`,
    });
    return flattenContact(response);
  },
});

export { getContact };
