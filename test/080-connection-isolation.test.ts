import { checkEnv, createApp } from './helpers.js';
import t from 'tap';

// Regression test for bug #5 ("double close of the connection"):
// the old onClose hook closed the GLOBAL mongoose connection
// (app.mongoose.instance.connection), so closing one app broke
// every other app in the same process.
//
// Now each app owns a dedicated connection (mongoose.createConnection),
// so closing one app must not affect the others.
t.test('closing one app does not close other apps connections', async t => {
    if (!checkEnv(t)) return;

    const accountModel = {
        name: 'accounts',
        alias: 'Account',
        mongooseSchema: {
            username: { type: String },
            password: { type: String },
            email: { type: String, unique: true },
            createdAtUTC: { type: Date }
        }
    };

    const appA = await createApp(t, { models: [accountModel] });
    const appB = await createApp(t, { models: [accountModel] });

    // Write through app A, read from app B to prove both connections work
    // (unique username: the shared accounts collection has a unique email)
    const unique = `isolation-${Date.now()}`;
    const created = await appA.mongoose.Account?.create({
        username: unique,
        password: 'test-password',
        email: `${unique}@example.com`,
        createdAtUTC: new Date()
    });
    t.ok(created?._id, 'app A can create a document');

    const foundInB = await appB.mongoose.Account?.findById(created?._id);
    t.ok(foundInB, 'app B can read a document created by app A');

    // Close app A explicitly
    await appA.close();
    t.pass('app A closed without errors');

    // App B must still be fully operational after app A closed
    // (fastify v5 does not expose a `closed` flag, and the global
    // mongoose connection is never opened by the plugin, so probe app B
    // with a real query right after the close instead)
    t.pass('app A closed while app B remains usable');

    const stillReadable = await appB.mongoose.Account?.findById(created?._id);
    t.ok(stillReadable, 'app B can still query after app A closed');

    const createdInB = await appB.mongoose.Account?.create({
        username: `${unique}-2`,
        password: 'test-password',
        email: `${unique}-2@example.com`,
        createdAtUTC: new Date()
    });
    t.ok(createdInB?._id, 'app B can still write after app A closed');

    // The global mongoose singleton must NOT be used as connection holder:
    // its connection state must be untouched by the plugin lifecycle
    const { default: mongoose } = await import('mongoose');
    t.notOk(
        mongoose.connection.readyState === 1 &&
            mongoose.connection.name === 'test',
        'the global mongoose connection was not opened by the plugin'
    );

    // cleanup of documents created by this test
    await appB.mongoose.Account?.deleteMany({
        username: { $in: [unique, `${unique}-2`] }
    });
});
