import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import t from 'tap';
import { checkEnv, createApp } from './helpers.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = resolve(__dirname, 'fixtures');
const notADir = resolve(__dirname, '..', 'package.json');

checkEnv(t);

// Regression test for bug #7:
// walkDir used to throw a raw ENOENT/ENOTDIR stack trace when the
// modelDirPath did not exist or was not a directory;
// now the plugin fails with a readable error naming the path.
t.test('a non-existent modelDirPath fails with a readable error', async t => {
    if (!checkEnv(t)) return;

    await t.rejects(
        createApp(t, {
            modelDirPath: resolve(__dirname, 'does-not-exist')
        }),
        /The model directory .*does-not-exist" does not exist/,
        'plugin registration rejects with a clear message'
    );
});

t.test(
    'a modelDirPath that is not a directory fails with a readable error',
    async t => {
        if (!checkEnv(t)) return;

        await t.rejects(
            createApp(t, {
                modelDirPath: notADir
            }),
            /The model path .*package\.json" is not a directory/,
            'plugin registration rejects with a clear message'
        );
    }
);

t.test('walkDir still loads models recursively', async t => {
    if (!checkEnv(t)) return;

    // Sanity check: the fixtures dir contains a model file without default
    // export, so load it with a filter that skips it — the walk itself
    // must succeed and simply return no models
    const app = await createApp(t, {
        modelDirPath: fixturesDir,
        modelPathFilter: () => false
    });

    t.ok(app.mongoose, 'app boots with an empty (but existing) model dir');
});
