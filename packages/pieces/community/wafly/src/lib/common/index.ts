import { PieceAuth, Property } from '@activepieces/pieces-framework';
import {
  httpClient,
  HttpMethod,
  HttpMessageBody,
  QueryParams,
} from '@activepieces/pieces-common';

/**
 * The four fields as configured in the connection. Note that a CustomAuth
 * connection hands them over nested under `.props`, never at the top level.
 */
export type WaflyCredentials = {
  baseUrl: string;
  clientToken: string;
  instance: string;
  token: string;
};

export type WaflyAuthValue = { props: WaflyCredentials };

export const waflyAuth = PieceAuth.CustomAuth({
  description: `Get these from the Wafly dashboard at https://wafly.com.br — **Client Token** lives under Security, and **Instance** and **Token** under the instance you want to use.`,
  required: true,
  props: {
    baseUrl: Property.ShortText({
      displayName: 'Base URL',
      description: 'Leave the default unless you run a dedicated Wafly host.',
      required: true,
      defaultValue: 'https://wafly.com.br/api-bridge-whats',
    }),
    clientToken: PieceAuth.SecretText({
      displayName: 'Client Token',
      description: 'Account-wide token, sent as the Client-Token header.',
      required: true,
    }),
    instance: Property.ShortText({
      displayName: 'Instance',
      description: 'Name of the WhatsApp instance.',
      required: true,
    }),
    token: PieceAuth.SecretText({
      displayName: 'Instance Token',
      description: 'Token of that specific instance.',
      required: true,
    }),
  },
  validate: async ({ auth }) => {
    try {
      // Asymmetry in the framework worth knowing about: `validate` receives the
      // connection fields flat, while `run` receives them nested under `.props`.
      // Wrapping here keeps waflyApiCall with a single shape to reason about.
      await waflyApiCall({
        auth: { props: auth },
        method: HttpMethod.GET,
        resourceUri: '/status',
      });
      return { valid: true };
    } catch {
      return {
        valid: false,
        error:
          'Could not reach the instance. Check the Client Token, instance name and instance token.',
      };
    }
  },
});

/**
 * Every instance-scoped Wafly route lives under
 * /instances/{instance}/token/{token}, with the account-wide Client-Token in
 * the header. Keeping the URL assembly here means no action can accidentally
 * leak the instance token into a log line or an error message.
 */
export async function waflyApiCall<T extends HttpMessageBody>({
  auth,
  method,
  resourceUri,
  body,
  queryParams,
}: {
  auth: WaflyAuthValue;
  method: HttpMethod;
  resourceUri: string;
  body?: unknown;
  queryParams?: QueryParams;
}): Promise<T> {
  const { baseUrl, instance, token, clientToken } = requireWaflyCredentials(auth);
  const root = baseUrl.replace(/\/$/, '');
  const basePath = `/instances/${encodeURIComponent(
    instance
  )}/token/${encodeURIComponent(token)}`;

  const response = await httpClient.sendRequest<T>({
    method,
    url: `${root}${basePath}${resourceUri}`,
    headers: {
      'Client-Token': clientToken,
      'Content-Type': 'application/json',
    },
    body,
    queryParams,
  });

  return response.body;
}

export function requireWaflyCredentials(auth: unknown): WaflyCredentials {
  if (!isRecord(auth) || !isRecord(auth['props'])) {
    throw new Error(
      'This action requires the Flex / Instance connection, not the Unified Product API connection.'
    );
  }
  const props = auth['props'];
  const baseUrl = stringField(props, 'baseUrl');
  const clientToken = stringField(props, 'clientToken');
  const instance = stringField(props, 'instance');
  const token = stringField(props, 'token');
  if (!baseUrl || !clientToken || !instance || !token) {
    throw new Error(
      'The Flex / Instance connection is incomplete. Reconnect it with Base URL, Client Token, Instance and Instance Token.'
    );
  }
  return { baseUrl, clientToken, instance, token };
}

/**
 * Group identifiers travel in the same field as phone numbers and must survive
 * untouched: either the JID form ("120363...@g.us") or the legacy form, which
 * is a long creator-number-plus-timestamp pair joined by a hyphen.
 *
 * A hyphen alone cannot mean "group" — "+55 11 99999-9999" is how people
 * actually type a Brazilian number, and stripping that check is what makes the
 * difference between a delivered message and a rejected recipient.
 */
const GROUP_ID = /@|^\d{15,}-\d+$/;

/**
 * Wafly wants a plain international number (e.g. 5511999999999), so a pasted
 * "+55 (11) 99999-9999" is cleaned up before sending.
 */
export function normalizePhone(recipient: string): string {
  const value = recipient.trim();
  if (GROUP_ID.test(value)) {
    return value;
  }
  return value.replace(/\D/g, '');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function stringField(value: Record<string, unknown>, key: string): string {
  return typeof value[key] === 'string' ? value[key].trim() : '';
}
