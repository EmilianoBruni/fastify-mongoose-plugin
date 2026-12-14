import t from 'tap';
import { checkEnv, createApp } from './helpers.js';

checkEnv(t);

// Regression test for bug #9:
// useNameAndAlias with a model missing "alias" used to throw only inside
// the registration loop (after the connection was opened);
// now it fails upfront, before any model registration.
t.test('useNameAndAlias fails upfront when a model has no alias', async t => {
    if (!checkEnv(t)) return;

    await t.rejects(
        createApp(t, {
            useNameAndAlias: true,
            models: [{ name: 'missingalias', mongooseSchemaDef: {} }]
        }),
        /No alias defined for missingalias/,
        'plugin registration rejects with a clear message'
    );
});

t.test('useNameAndAlias works when every model has an alias', async t => {
    if (!checkEnv(t)) return;

    const app = await createApp(t, {
        useNameAndAlias: true,
        models: [
            {
                name: 'accounts',
                alias: 'Account',
                mongooseSchemaDef: { username: { type: String } }
            }
        ]
    });

    t.ok(app.mongoose.Account, 'model is registered under its alias');
    t.notOk(
        app.mongoose.Accounts,
        'model is NOT registered under the PascalCase name'
    );
});
