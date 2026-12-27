# Household access and invitation release

The previous checked-in rules allowed any signed-in account to read and write all households. The updated rules restrict family metadata, recipes, plans, and groceries to actual members. A user-controlled profile's `familyIds` does not grant access.

Invitations now use a separate `familyInvites/{code}` document containing **only** a family ID. Authenticated users may get a known code, but cannot list codes or read the private family document before joining. New codes are full UUID-derived 32-character uppercase strings. Creating a kitchen writes its family, invite index, and owner profile in one atomic batch.

Joining writes the new member and a timestamped `joinRequest` to their private user profile in one batch. Rules check the current invitation, the profile state after the batch, and that only this user's membership is added with the `member` role. Owners and other members cannot be overwritten through the join path. Merely adding a family ID to a profile or reusing stale proof is insufficient.

Owners can create a fresh invite in Settings. This atomically changes the active code and adds its index, revoking earlier invitation capabilities without removing existing members. Old index documents contain no household attributes and no longer authorize a join. They can be pruned later by an administrator. Only an owner may rotate an invite.

## Coordinated deployment

1. Back up the existing Firestore data and review its family documents. Confirm each legitimate member has a `members[uid]` map with a supported role and each family has the expected `ownerId`.
2. Run `npm run test:rules` with Java 25+ and the local demo emulator. These tests never use production Firebase.
3. Deploy the updated application and the checked-in Firestore rules together in a controlled release window. Old clients cannot redeem short codes with the new rules. Have kitchen owners sign in and create a fresh invite in Settings for future joins. Existing correctly modeled members retain access to their kitchen.
4. Exercise sign-in, create, invite, join, recipe/plan/list edits, code rotation, and rejection from a second unrelated account in staging. Verify the deployed rules, provider settings, and data model before using real household data.

The application does not automatically deploy rules, mutate existing production families, or backfill invitation indexes. Malformed legacy membership must be repaired by an authorized administrator; broad read access must not be re-enabled as a workaround. Exposing a Vercel frontend alone does not replace deploying the Firebase rules.

## Local checks

```sh
npm run test:rules
```

The CLI starts a Firestore emulator for `demo-plately-rules` on loopback port 8089 and runs the Node integration suite. Cases cover private metadata/subcollections, invite enumeration, legitimate joining, atomic creation, role/member tampering, stale/wrong proof, invite revocation, and legacy owner rotation. Keep production credentials out of test configuration.

The rules use Firebase's documented [field-difference restrictions](https://firebase.google.com/docs/firestore/security/rules-fields) and [post-batch document checks](https://firebase.google.com/docs/firestore/security/rules-conditions). [Firebase recommends emulator tests for rules](https://firebase.google.com/docs/firestore/security/test-rules-emulator).

For a local browser walkthrough, start Auth and Firestore emulators with `firebase emulators:start --only auth,firestore --project demo-plately-rules`, set placeholder Firebase web configuration for that demo project, and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` before `npm run dev`. The app connects to ports 9099 and 8089 only in development on localhost/127.0.0.1. This flag is ignored in production and on other origins. Use synthetic test accounts; no hosted Firebase credentials are required.

## Fresh project rollout

The new project is `plately-harish-karthick`, owned by the currently authorized account. Its standard Firestore database is in asia-south1 with deletion protection, and billing is disabled. The checked-in membership-scoped rules have been deployed there. The old project `mealplanner-9b154` and its data have not been changed or copied. Existing accounts and households do not carry over automatically; this deployment starts a new sign-in and kitchen space.

Initial Firebase Authentication activation needs the project's console Get started step. Enable email/password before switching production. Keep NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false until Google sign-in has its own configured provider; the app then offers the working email flow without a nonfunctional Google button. Once providers are configured, verify actual owner/member create, invite, join, plan, grocery, rotation and outsider denial on the hosted app.
