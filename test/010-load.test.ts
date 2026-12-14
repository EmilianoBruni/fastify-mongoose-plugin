import { checkEnv, createApp, initServer, plugin } from './helpers.js';
import t from 'tap';

import accountsModel from './models/accounts.js';
import postsModel from './models/posts.js';

t.test('Uri not defined', async t => {
    const app = initServer(t);
    try {
        // Deliberately register the plugin without a uri to
        // exercise the "uri is required" validation
        await app.register(plugin).ready();
    } catch {
        t.pass('Throws error when uri not defined');
    }
});

t.test('plugin is loaded and fastify.mongoose available', async t => {
    if (!checkEnv(t)) return;
    const app = await createApp(t);
    t.ok(app.mongoose);
    t.ok(app.mongoose.instance);
});

t.test(
    'Load model with deprecated "schema" parameter and log warning',
    async t => {
        if (!checkEnv(t)) return;

        let warningLogged = false;
        const originalWarn = console.warn;
        console.warn = (msg?: unknown) => {
            if (typeof msg === 'string' && msg.includes('deprecated'))
                warningLogged = true;
            originalWarn(msg);
        };
        t.after(() => {
            console.warn = originalWarn;
        });

        const app = await createApp(t, {
            models: [accountsModel]
        });

        t.ok(app.mongoose.Account);
        t.ok(
            warningLogged,
            'Deprecation warning logged for "schema" parameter'
        );
    }
);

t.test(
    'Load model with new "mongooseSchemaDef" parameter without warning',
    async t => {
        if (!checkEnv(t)) return;

        let warningLogged = false;
        const originalWarn = console.warn;
        console.warn = (msg?: unknown) => {
            if (typeof msg === 'string' && msg.includes('deprecated'))
                warningLogged = true;
            originalWarn(msg);
        };
        t.after(() => {
            console.warn = originalWarn;
        });

        const app = await createApp(t, {
            models: [postsModel]
        });

        t.ok(app.mongoose.Post);
        t.notOk(warningLogged, 'No deprecation warning for "mongooseSchemaDef"');
    }
);

t.test(
    'Throw error when model defines both "schema" and "mongooseSchemaDef"',
    async t => {
        if (!checkEnv(t)) return;

        const app = initServer(t);
        app.register(plugin, {
            uri: process.env.MONGO_URI as string,
            models: [
                {
                    name: 'conflict',
                    schema: { title: { type: String } },
                    mongooseSchemaDef: { title: { type: String } }
                }
            ]
        });

        await t.rejects(
            async () => {
                await app.ready();
            },
            /defines both "mongooseSchemaDef" and the deprecated "schema"/,
            'Throws when both parameters are defined'
        );
    }
);

t.test(
    'Throw error when model defines neither "schema" nor "mongooseSchemaDef"',
    async t => {
        if (!checkEnv(t)) return;

        const app = initServer(t);
        app.register(plugin, {
            uri: process.env.MONGO_URI as string,
            models: [{ name: 'empty' }]
        });

        await t.rejects(
            async () => {
                await app.ready();
            },
            /must define either "mongooseSchemaDef"/,
            'Throws when no schema is defined'
        );
    }
);
