import { BOT_TIERS, BotTier, isBotTier } from "../../services/botUsers";
import { badRequest } from "../errors";

type Body = Record<string, unknown> | null | undefined;

export function parsePracticeTier(body: Body): BotTier {
  const tier = body?.tier;
  if (!isBotTier(tier)) {
    throw badRequest(
      `Invalid tier: "${tier}". Must be one of: ${BOT_TIERS.join(", ")}`,
    );
  }
  return tier;
}

export function parseRoomBotTier(body: Body): BotTier | null {
  return body?.tier === null ? null : parsePracticeTier(body);
}

export function parseReady(body: Body): boolean {
  if (typeof body?.isReady !== "boolean") {
    throw badRequest("Ready status is required");
  }
  return body.isReady;
}

export function parseTeam(body: Body): 0 | 1 {
  if (body?.team !== 0 && body?.team !== 1) {
    throw badRequest("Invalid team selection");
  }
  return body.team;
}

// Optional waiting-room seat, 0-3 clockwise from the bottom: even seats are team 0, odd seats team 1.
export function parseSeat(body: Body, team: 0 | 1): number | undefined {
  const seat: unknown = body?.seat;
  if (seat === undefined) return undefined;
  if (typeof seat !== "number" || !Number.isInteger(seat) || seat < 0 || seat > 3 || seat % 2 !== team) {
    throw badRequest("Invalid seat selection");
  }
  return seat;
}

export function parseRoomCode(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw badRequest("Room code is required");
  }
  return value;
}
