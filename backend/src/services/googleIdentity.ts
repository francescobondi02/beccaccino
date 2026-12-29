import { OAuth2Client } from "google-auth-library";
import { ClientError, unauthorized } from "../http/errors";

export type GoogleProfile = {
  sub: string;
  email: string | null;
  name: string | null;
};

const clientId = process.env.GOOGLE_CLIENT_ID;
const client = new OAuth2Client();

// Checks the signature, expiry and audience of the ID token the Google button returned.
export async function verifyGoogleCredential(credential: string): Promise<GoogleProfile> {
  if (!clientId) throw new ClientError(503, "Google sign-in is not available");
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    const payload = ticket.getPayload();
    if (!payload?.sub) throw new Error("Missing subject");
    return {
      sub: payload.sub,
      email: payload.email && payload.email_verified ? payload.email.toLowerCase() : null,
      name: payload.name ?? payload.given_name ?? null,
    };
  } catch {
    throw unauthorized("Invalid Google credential");
  }
}
