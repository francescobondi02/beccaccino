import { ClientError } from "../../src/http/errors";
import {
  parsePracticeTier,
  parseReady,
  parseRoomCode,
  parseTeam,
} from "../../src/http/input/rooms";
import {
  parseGoogleLogin,
  parseLoginInput,
  parseNativeLoginInput,
  parseRegistrationInput,
  parseUsernameUpdate,
} from "../../src/http/input/users";

function expectBadRequest(operation: () => unknown) {
  try {
    operation();
    throw new Error("Expected parser to reject input");
  } catch (error) {
    expect(error).toBeInstanceOf(ClientError);
    expect(error).toMatchObject({ status: 400 });
  }
}

describe("HTTP input parsers", () => {
  it.each([
    [() => parseRegistrationInput({ username: "ab", password: "123456" }, { requireEmail: false })],
    [() => parseRegistrationInput({ username: "valid", password: "123" }, { requireEmail: false })],
    [() => parseRegistrationInput({ username: "valid", password: "123456" }, { requireEmail: true })],
    [() => parseRegistrationInput({ username: "valid", password: "123456", email: "nope" }, { requireEmail: false })],
    [() => parseLoginInput({ username: "valid", password: "123456" })],
    [() => parseLoginInput({ email: "f@example.com" })],
    [() => parseNativeLoginInput({ username: "valid" })],
    [() => parseGoogleLogin({ credential: "token", handoffCode: "12" })],
    [() => parseUsernameUpdate({ username: 42 })],
    [() => parseRoomCode("")],
    [() => parsePracticeTier({ tier: "impossible" })],
    [() => parseReady({ isReady: "yes" })],
    [() => parseTeam({ team: 2 })],
  ])("rejects invalid endpoint input", (operation) => {
    expectBadRequest(operation);
  });

  it("normalizes valid user and room inputs", () => {
    expect(
      parseRegistrationInput(
        { username: "  Francesco  ", password: "secret", email: "  F@Example.com " },
        { requireEmail: true },
      ),
    ).toEqual({
      username: "Francesco",
      password: "secret",
      email: "f@example.com",
    });
    expect(parseLoginInput({ email: " F@Example.com ", password: "secret" })).toEqual({
      email: "f@example.com",
      password: "secret",
    });
    expect(parseGoogleLogin({ credential: "token", handoffCode: "abc-234" })).toMatchObject({
      createNew: false,
      handoffCode: "ABC234",
    });
    expect(parsePracticeTier({ tier: "esperto" })).toBe("esperto");
    expect(parseRoomCode("ABC123")).toBe("ABC123");
    expect(parseReady({ isReady: false })).toBe(false);
    expect(parseTeam({ team: 1 })).toBe(1);
  });
});
