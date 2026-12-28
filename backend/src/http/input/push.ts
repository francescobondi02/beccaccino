import { badRequest } from "../errors";

type Body = Record<string, unknown> | null | undefined;

const MAX_FIELD_LENGTH = 1024;

const text = (value: unknown, name: string): string => {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_FIELD_LENGTH) {
    throw badRequest(`Invalid ${name}`);
  }
  return value;
};

export function parsePushEndpoint(body: Body): string {
  const endpoint = text(body?.endpoint, "endpoint");
  if (!endpoint.startsWith("https://")) throw badRequest("Invalid endpoint");
  return endpoint;
}

// Shape of PushSubscription.toJSON().
export function parsePushKeys(body: Body) {
  const keys = body?.keys as Body;
  return {
    endpoint: parsePushEndpoint(body),
    p256dh: text(keys?.p256dh, "p256dh"),
    auth: text(keys?.auth, "auth"),
  };
}
