import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { waflyManagementAuth } from '../auth';
import {
  addOptionalQuery,
  Contact,
  flattenContact,
  PageResponse,
  pageQuery,
  waflyManagementApiCall,
} from '../common/management';
import { waflyManagementProps } from '../common/management-props';

const listContacts = createAction({
  auth: waflyManagementAuth,
  name: 'list_contacts',
  displayName: 'List Contacts',
  description: 'List account-scoped contacts across Official and Flex connections.',
  audience: 'both',
  aiMetadata: {
    description:
      'Lists one page of canonical Wafly contacts and can filter by search text, tag, list or connection. Use Get Contact when you already know one contact; this read-only action is safe to retry.',
    idempotent: true,
  },
  props: {
    productApiBaseUrl: waflyManagementProps.productApiBaseUrl,
    search: Property.ShortText({
      displayName: 'Search',
      description: 'Optional name, email or phone fragment.',
      required: false,
    }),
    tag: Property.ShortText({
      displayName: 'Tag',
      description: 'Optional exact contact tag.',
      required: false,
    }),
    listId: waflyManagementProps.optionalContactList,
    connectionId: waflyManagementProps.optionalConnection,
    page: Property.Number({
      displayName: 'Page',
      description: 'Page number from 1 to 10000.',
      required: false,
      defaultValue: 1,
    }),
    limit: Property.Number({
      displayName: 'Page Size',
      description: 'Number of contacts from 1 to 100.',
      required: false,
      defaultValue: 25,
    }),
  },
  async run(context) {
    let query = pageQuery(context.propsValue.page, context.propsValue.limit);
    query = addOptionalQuery(query, 'search', context.propsValue.search);
    query = addOptionalQuery(query, 'tag', context.propsValue.tag);
    query = addOptionalQuery(query, 'listId', context.propsValue.listId);
    query = addOptionalQuery(query, 'connectionId', context.propsValue.connectionId);
    const response = await waflyManagementApiCall<PageResponse<Contact>>({
      auth: context.auth,
      baseUrl: context.propsValue.productApiBaseUrl,
      method: HttpMethod.GET,
      resourceUri: '/v1/contacts',
      queryParams: query,
    });
    return response.data.map(flattenContact);
  },
});

export { listContacts };
