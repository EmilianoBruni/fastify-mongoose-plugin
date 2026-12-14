import mongoose from 'mongoose';
import { checkEnv, createApp } from './helpers.js';
import t from 'tap';

t.test(
    'validateExistance error mentions the referenced model, not a hardcoded one',
    async t => {
        if (!checkEnv(t)) return;

        // "Account" is registered with its alias, as in the docs
        const app = await createApp(t, {
            models: [
                {
                    name: 'accounts',
                    alias: 'Account',
                    mongooseSchemaDef: { username: { type: String } }
                },
                {
                    name: 'comments',
                    alias: 'Comment',
                    mongooseSchemaDef: {
                        text: { type: String },
                        // References a model that is NOT named "Post"
                        author: {
                            type: 'ObjectId',
                            ref: 'Account',
                            validateExistance: true
                        }
                    }
                }
            ]
        });

        const Comment = app.mongoose.Comment;

        // Non-existent ObjectId: validation must fail with an error
        // referencing "Account", not the old hardcoded "Post"
        const fakeId = new mongoose.Types.ObjectId();
        const doc = Comment && new Comment({ text: 'hello', author: fakeId });

        const err = await doc?.validate().then(
            () => null,
            (e: unknown) => e
        );
        t.ok(err instanceof Error, 'Validation rejects with an error');
        if (err instanceof Error) {
            t.match(
                err.message,
                /Account with ID .* does not exist/,
                'Error message references the Account model'
            );
            t.notMatch(
                err.message,
                /^Post with ID/,
                'Error message no longer says "Post with ID"'
            );
        }
    }
);
