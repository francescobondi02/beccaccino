import { prisma } from "../db";
import { JwtPayload, verifyTokenClaims } from "../utils/jwt";

export async function verifyActiveSession(
  token: string,
): Promise<JwtPayload | null> {
  const decoded = verifyTokenClaims(token);
  if (!decoded) return null;

  const user = await prisma.user.findFirst({
    where: {
      id: decoded.userId,
      deletedAt: null,
    },
    select: {
      id: true,
      username: true,
      passwordChangedAt: true,
    },
  });
  if (!user) return null;

  // A password reset ends every session issued before it (tokens carry whole seconds).
  const changedAt = user.passwordChangedAt;
  if (changedAt && decoded.issuedAt < Math.floor(changedAt.getTime() / 1000)) return null;

  return { userId: user.id, username: user.username };
}

export function authTokenFromCookieHeader(
  cookieHeader: string | undefined,
): string | null {
  if (!cookieHeader) return null;

  for (const entry of cookieHeader.split(";")) {
    const [name, ...valueParts] = entry.trim().split("=");
    if (name === "authToken") {
      const value = valueParts.join("=");
      return value.length > 0 ? decodeURIComponent(value) : null;
    }
  }
  return null;
}
