const {test} = require('node:test');
const assert = require('node:assert/strict');

test('patched Firebase SDK supplies the existing dormant integration APIs without connecting to Firebase', async () => {
  // Use only synthetic config. Do not import src/runtime/firebase.js because its
  // historical initialization attempts a connection when real config is present.
  const appSdk = require('firebase/app');
  const firestoreSdk = require('firebase/firestore');
  assert.equal(require('firebase/package.json').version,'13.5.1');
  for (const name of ['initializeApp','getApps','deleteApp']) assert.equal(typeof appSdk[name],'function');
  for (const name of ['getFirestore','doc','getDocFromServer','setDoc','getDoc']) assert.equal(typeof firestoreSdk[name],'function');
  const app=appSdk.initializeApp({projectId:'demo-omos-firebase-contract',appId:'synthetic-app'},'omossdk-contract');
  try {
    const database=firestoreSdk.getFirestore(app,'synthetic-db');
    const reference=firestoreSdk.doc(database,'synthetic','record');
    assert.equal(reference.path,'synthetic/record');
    assert.equal(reference.firestore,database);
    assert(appSdk.getApps().includes(app));
    // Do not call any read, write, auth, or emulator/network endpoint.
  } finally { await appSdk.deleteApp(app); }
});
