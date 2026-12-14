import mongoose from 'mongoose';
import mongoosePlugin from '../dist/index.js';
import { checkEnv, createApp, initServer } from './helpers.js';
import t from 'tap';

import accountsModel from './models/accounts.js';
import postsModel from './models/posts.js';

t.test('Uri not defined', async t => {
    const app = initServer(t);
    try {
        await app.register(mongoosePlugin);
        await app.ready();
    } catch {
        t.pass('Throws error when uri not defined');
    }
    await app.close();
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
        console.warn = msg => {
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
    'Load model with new "mongooseSchema" parameter without warning',
    async t => {
        if (!checkEnv(t)) return;

        let warningLogged = false;
        const originalWarn = console.warn;
        console.warn = msg => {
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
        t.notOk(warningLogged, 'No deprecation warning for "mongooseSchema"');
    }
);

t.test(
    'Throw error when model defines both "schema" and "mongooseSchema"',
    async t => {
        if (!checkEnv(t)) return;

        const app = initServer(t);
        app.register(mongoosePlugin, {
            uri: process.env.MONGO_URI,
            models: [
                {
                    name: 'conflict',
                    schema: { title: { type: String } },
                    mongooseSchema: { title: { type: String } }
                }
            ]
        });

        await t.rejects(
            app.ready(),
            /defines both "mongooseSchema" and the deprecated "schema"/,
            'Throws when both parameters are defined'
        );
        await mongoose.disconnect();
        await app.close();
    }
);

t.test(
    'Throw error when model defines neither "schema" nor "mongooseSchema"',
    async t => {
        if (!checkEnv(t)) return;

        const app = initServer(t);
        app.register(mongoosePlugin, {
            uri: process.env.MONGO_URI,
            models: [{ name: 'empty' }]
        });

        await t.rejects(
            app.ready(),
            /must define either "mongooseSchema"/,
            'Throws when no schema is defined'
        );
        await mongoose.disconnect();
        await app.close();
    }
);

t.end();
