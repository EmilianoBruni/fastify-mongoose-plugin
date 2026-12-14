import mongoose from 'mongoose';
import { checkEnv, createApp, initServer } from './helpers.js';
import mongoosePlugin from '../src/index.js';
import t from 'tap';

const snapshot = (schema: unknown) =>
    JSON.stringify(schema, (_key, value) =>
        typeof value === 'function' ? (value as { name?: string }).name : value
    );

t.test('Model schemas are not mutated in place by the plugin', async t => {
    if (!checkEnv(t)) return;

    // Schema object reused across registrations: if the plugin mutated
    // it in place, the second app registration would see a modified
    // schema (type already replaced by mongoose.Schema.Types.ObjectId)
    const sharedSchema = {
        title: { type: String },
        author: { type: 'ObjectId', ref: 'Account' }
    };
    const frozen = snapshot(sharedSchema);

    const modelDef = { name: 'reuse', mongooseSchemaDef: sharedSchema };

    const first = await createApp(t, { models: [modelDef] });
    t.ok(first.mongoose.Reuse);
    await first.close();

    const second = await createApp(t, {
        models: [{ ...modelDef, name: 'reuse2' }]
    });
    t.ok(second.mongoose.Reuse2);
    await second.close();

    // The original schema object must be untouched:
    // "author.type" should still be the string 'ObjectId'
    t.equal(
        (sharedSchema.author as { type: unknown }).type,
        'ObjectId',
        'Original schema author.type is not mutated'
    );
    t.equal(
        snapshot(sharedSchema),
        frozen,
        'Original schema object is equal to its initial snapshot'
    );
});

t.test('Registering the same schema twice in the same app works', async t => {
    if (!checkEnv(t)) return;

    const sharedSchema = {
        title: { type: String },
        author: { type: 'ObjectId', ref: 'Account' }
    };

    const app = initServer(t);
    app.register(mongoosePlugin, {
        uri: process.env.MONGO_URI as string,
        models: [
            { name: 'first', mongooseSchemaDef: sharedSchema },
            { name: 'second', mongooseSchemaDef: sharedSchema }
        ]
    });

    await app.ready();
    t.ok(app.mongoose.First, 'First model registered');
    t.ok(app.mongoose.Second, 'Second model registered');

    // Both models must have a real ObjectId type (not the string)
    const firstPath = app.mongoose.First?.schema.path('author');
    const secondPath = app.mongoose.Second?.schema.path('author');
    t.ok(firstPath instanceof mongoose.Schema.Types.ObjectId);
    t.ok(secondPath instanceof mongoose.Schema.Types.ObjectId);
    t.notSame(firstPath, secondPath, 'Schemas are independent objects');
});
