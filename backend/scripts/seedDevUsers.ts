// Creates the local development accounts alice@becca.test, bob@, carol@ and dave@ (password "password").
// Run only by docker-compose.yml; it lives outside src/, so the production image never contains it.
import { prisma } from "../src/db";
import { registerUser } from "../src/services/userAuth";

const host = new URL(process.env.DATABASE_URL ?? "").hostname;
if (process.env.NODE_ENV !== "development" || !["db", "localhost"].includes(host)) {
  throw new Error("Refusing to seed: only for NODE_ENV=development on the local database");
}

async function main(): Promise<void> {
  for (const username of ["alice", "bob", "carol", "dave"]) {
    const email = `${username}@becca.test`;
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      // Accounts seeded before login became email-only.
      if (!existing.email) await prisma.user.update({ where: { id: existing.id }, data: { email } });
      continue;
    }
    await registerUser({ username, password: "password", email });
    console.log(`Seeded dev user ${username}`);
  }
}

main().finally(() => prisma.$disconnect());
