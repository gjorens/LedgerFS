// Firestore security rules tests: the 37 cases in docs/firestore-rules-test.md.
// Runs against the local Firestore emulator on port 8080.
// Start the emulator first, in the project folder:
//   firebase emulators:start --only firestore
// Then, in this folder: npm install, then npm test.

const { describe, it, before, after, beforeEach } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, setDoc, getDoc, updateDoc, deleteDoc, getDocs, collection, query, where } = require('firebase/firestore');

const RULES = fs.readFileSync(path.join(__dirname, '..', '..', 'firestore.rules'), 'utf8');

const EMAILS = {
  owner: 'owner@example.com',
  editor: 'editor@example.com',
  viewer: 'viewer@example.com',
  viewer2: 'viewer2@example.com',
  stranger: 'stranger@example.com',
  executor: 'executor@example.com',
};

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ledgerfs',
    firestore: { rules: RULES, host: '127.0.0.1', port: 8080 },
  });
});

after(async () => {
  await env.cleanup();
});

// A signed-in person, with the email token the rules check.
function db(uid, { verified = true } = {}) {
  return env.authenticatedContext(uid, { email: EMAILS[uid], email_verified: verified }).firestore();
}

// Not signed in.
function anon() {
  return env.unauthenticatedContext().firestore();
}

// Runs fn with the rules switched off, to set up test data.
function admin(fn) {
  return env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
}

function addMember(a, uid, role, extra = {}) {
  return setDoc(doc(a, `ledgers/L1/members/${uid}`), { role, email: EMAILS[uid], ...extra });
}

beforeEach(async () => {
  await env.clearFirestore();
  await admin(async (a) => {
    await setDoc(doc(a, 'ledgers/L1'), { name: 'Home', createdBy: 'owner' });
    await addMember(a, 'owner', 'owner');
    await setDoc(doc(a, 'ledgers/L1/accounts/a1'), { name: 'Chequing' });
    await setDoc(doc(a, 'ledgers/L1/entries/e1'), { amount: 10 });
    await setDoc(doc(a, 'ledgers/L1/portfolios/p1'), { name: 'RRSP' });
    await setDoc(doc(a, 'ledgers/L1/holdings/h1'), { qty: 1 });
    await setDoc(doc(a, 'ledgers/L1/categories/c1'), { name: 'Food' });
    await setDoc(doc(a, 'invites/inv-editor'), { kind: 'email', ledgerId: 'L1', role: 'editor', email: EMAILS.editor });
    await setDoc(doc(a, 'invites/inv-viewer'), { kind: 'link', ledgerId: 'L1', role: 'viewer' });
  });
});

describe('Ledger and membership', () => {
  it('1. owner reads the ledger', async () => {
    await assertSucceeds(getDoc(doc(db('owner'), 'ledgers/L1')));
  });

  it('2. stranger reads the ledger', async () => {
    await assertFails(getDoc(doc(db('stranger'), 'ledgers/L1')));
  });

  it('3. stranger reads an account', async () => {
    await assertFails(getDoc(doc(db('stranger'), 'ledgers/L1/accounts/a1')));
  });

  it('4. owner creates an email invite for the editor', async () => {
    await assertSucceeds(setDoc(doc(db('owner'), 'invites/inv-new'), {
      kind: 'email', ledgerId: 'L1', role: 'editor', email: EMAILS.editor,
    }));
  });

  it('5. editor joins with the matching email invite', async () => {
    await assertSucceeds(setDoc(doc(db('editor'), 'ledgers/L1/members/editor'), {
      role: 'editor', inviteId: 'inv-editor', email: EMAILS.editor,
    }));
  });

  it('6. editor joins the invite but asks for role owner', async () => {
    await assertFails(setDoc(doc(db('editor'), 'ledgers/L1/members/editor'), {
      role: 'owner', inviteId: 'inv-editor', email: EMAILS.editor,
    }));
  });

  it('7. stranger uses the editor invite', async () => {
    await assertFails(setDoc(doc(db('stranger'), 'ledgers/L1/members/stranger'), {
      role: 'editor', inviteId: 'inv-editor', email: EMAILS.stranger,
    }));
  });

  it('8. editor with an unverified email joins the email invite', async () => {
    await assertFails(setDoc(doc(db('editor', { verified: false }), 'ledgers/L1/members/editor'), {
      role: 'editor', inviteId: 'inv-editor', email: EMAILS.editor,
    }));
  });

  it('9. viewer joins through a link invite', async () => {
    await assertSucceeds(setDoc(doc(db('owner'), 'invites/inv-link'), {
      kind: 'link', ledgerId: 'L1', role: 'viewer',
    }));
    await assertSucceeds(setDoc(doc(db('viewer2'), 'ledgers/L1/members/viewer2'), {
      role: 'viewer', inviteId: 'inv-link', email: EMAILS.viewer2,
    }));
  });

  it('10. viewer joins a link invite but asks for role editor', async () => {
    await assertFails(setDoc(doc(db('viewer2'), 'ledgers/L1/members/viewer2'), {
      role: 'editor', inviteId: 'inv-viewer', email: EMAILS.viewer2,
    }));
  });
});

describe('Roles', () => {
  it('11. viewer reads an account', async () => {
    await admin((a) => addMember(a, 'viewer', 'viewer'));
    await assertSucceeds(getDoc(doc(db('viewer'), 'ledgers/L1/accounts/a1')));
  });

  it('12. viewer writes an account', async () => {
    await admin((a) => addMember(a, 'viewer', 'viewer'));
    await assertFails(setDoc(doc(db('viewer'), 'ledgers/L1/accounts/a1'), { name: 'Changed' }));
  });

  it('13. editor writes an account', async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertSucceeds(setDoc(doc(db('editor'), 'ledgers/L1/accounts/a1'), { name: 'Changed' }));
  });

  it('14. editor renames the ledger', async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertSucceeds(updateDoc(doc(db('editor'), 'ledgers/L1'), { name: 'Renamed' }));
  });

  it('15. editor changes createdBy', async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertFails(updateDoc(doc(db('editor'), 'ledgers/L1'), { createdBy: 'editor' }));
  });

  it("16. editor changes another member's role", async () => {
    await admin(async (a) => {
      await addMember(a, 'editor', 'editor');
      await addMember(a, 'viewer', 'viewer');
    });
    await assertFails(updateDoc(doc(db('editor'), 'ledgers/L1/members/viewer'), { role: 'editor' }));
  });

  it("17. owner changes the editor's role to viewer", async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertSucceeds(updateDoc(doc(db('owner'), 'ledgers/L1/members/editor'), { role: 'viewer' }));
  });

  it("18. owner removes the viewer's member doc", async () => {
    await admin((a) => addMember(a, 'viewer', 'viewer'));
    await assertSucceeds(deleteDoc(doc(db('owner'), 'ledgers/L1/members/viewer')));
  });

  it('19. viewer removes its own member doc', async () => {
    await admin((a) => addMember(a, 'viewer', 'viewer'));
    await assertSucceeds(deleteDoc(doc(db('viewer'), 'ledgers/L1/members/viewer')));
  });

  it("20. editor removes the owner's member doc", async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertFails(deleteDoc(doc(db('editor'), 'ledgers/L1/members/owner')));
  });
});

describe('Ownership transfer', () => {
  it('21. owner adds the executor as owner', async () => {
    await assertSucceeds(setDoc(doc(db('owner'), 'ledgers/L1/members/executor'), {
      role: 'owner', email: EMAILS.executor,
    }));
  });

  it('22. new owner changes a member role', async () => {
    await admin(async (a) => {
      await addMember(a, 'viewer', 'viewer');
      await addMember(a, 'executor', 'owner');
    });
    await assertSucceeds(updateDoc(doc(db('executor'), 'ledgers/L1/members/viewer'), { role: 'editor' }));
  });

  it('23. former owner, now editor, changes a role', async () => {
    await admin(async (a) => {
      await addMember(a, 'viewer', 'viewer');
    });
    await assertSucceeds(updateDoc(doc(db('owner'), 'ledgers/L1/members/owner'), { role: 'editor' }));
    await assertFails(updateDoc(doc(db('owner'), 'ledgers/L1/members/viewer'), { role: 'editor' }));
  });

  it('24. editor deletes the ledger, then owner deletes it', async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertFails(deleteDoc(doc(db('editor'), 'ledgers/L1')));
    await assertSucceeds(deleteDoc(doc(db('owner'), 'ledgers/L1')));
  });
});

describe('Sections (accounts and investments)', () => {
  it("25. owner restricts the editor from investments", async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertSucceeds(updateDoc(doc(db('owner'), 'ledgers/L1/members/editor'), {
      restricted: ['investments'],
    }));
  });

  it('26. restricted editor reads a portfolio', async () => {
    await admin((a) => addMember(a, 'editor', 'editor', { restricted: ['investments'] }));
    await assertFails(getDoc(doc(db('editor'), 'ledgers/L1/portfolios/p1')));
  });

  it('27. restricted editor writes a holding', async () => {
    await admin((a) => addMember(a, 'editor', 'editor', { restricted: ['investments'] }));
    await assertFails(setDoc(doc(db('editor'), 'ledgers/L1/holdings/h1'), { qty: 2 }));
  });

  it('28. restricted editor reads an account', async () => {
    await admin((a) => addMember(a, 'editor', 'editor', { restricted: ['investments'] }));
    await assertSucceeds(getDoc(doc(db('editor'), 'ledgers/L1/accounts/a1')));
  });

  it('29. restricted editor reads categories', async () => {
    await admin((a) => addMember(a, 'editor', 'editor', { restricted: ['investments'] }));
    await assertSucceeds(getDoc(doc(db('editor'), 'ledgers/L1/categories/c1')));
  });

  it('30. viewer restricted from accounts reads an entry', async () => {
    await admin((a) => addMember(a, 'viewer', 'viewer', { restricted: ['accounts'] }));
    await assertFails(getDoc(doc(db('viewer'), 'ledgers/L1/entries/e1')));
  });
});

describe('Unknown and default-deny', () => {
  it('31. owner writes an unknown collection', async () => {
    await assertFails(setDoc(doc(db('owner'), 'ledgers/L1/secrets/x'), { v: 1 }));
  });

  it('32. editor writes a member doc directly (not through an invite)', async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertFails(setDoc(doc(db('editor'), 'ledgers/L1/members/x'), { role: 'editor' }));
  });

  it("33. owner reads and writes another person's profile", async () => {
    await admin((a) => setDoc(doc(a, 'users/editor'), { name: 'Editor' }));
    await assertFails(getDoc(doc(db('owner'), 'users/editor')));
    await assertFails(setDoc(doc(db('owner'), 'users/editor'), { name: 'Hacked' }));
  });

  it('34. signed-out user reads the ledger', async () => {
    await assertFails(getDoc(doc(anon(), 'ledgers/L1')));
  });
});

describe('Invites', () => {
  it('35. editor lists invites for the ledger', async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertFails(getDocs(query(collection(db('editor'), 'invites'), where('ledgerId', '==', 'L1'))));
  });

  it('36. owner lists invites for the ledger', async () => {
    await assertSucceeds(getDocs(query(collection(db('owner'), 'invites'), where('ledgerId', '==', 'L1'))));
  });

  it('37. owner deletes an invite; the joined member stays', async () => {
    await admin((a) => addMember(a, 'editor', 'editor'));
    await assertSucceeds(deleteDoc(doc(db('owner'), 'invites/inv-editor')));
    await assertSucceeds(getDoc(doc(db('owner'), 'ledgers/L1/members/editor')));
  });
});
