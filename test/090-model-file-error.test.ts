import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import t from 'tap';
import { checkEnv, createApp } from './helpers.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = resolve(__dirname, 'fixtures');

checkEnv(t);

// Regression test for bug #6:
// a model file without a default export used to fail with a confusing
// downstream error ("Model undefined must define either...");
// now it fails immediately with a clear message naming the file.
t.test(
    'a model file without default export fails with a clear error',
    async t => {
        if (!checkEnv(t)) return;

        await t.rejects(
            createApp(t, {
                modelDirPath: fixturesDir,
                modelPathFilter: (_dir, file) => file === 'empty-model.ts'
            }),
            // NOTE: pass a plain RegExp here — tap's t.rejects matches the
            // rejection against this value, it does not call it as a predicate
            /does not have a default export/,
            'plugin registration rejects'
        );

        // Also verify the wrapped error names the offending file
        try {
            await createApp(t, {
                modelDirPath: fixturesDir,
                modelPathFilter: (_dir, file) => file === 'empty-model.ts'
            });
        } catch (err) {
            t.match(
                (err as Error).message,
                /Error loading schema .*empty-model\.ts/,
                'error message names the offending file'
            );
        }
    }
);
