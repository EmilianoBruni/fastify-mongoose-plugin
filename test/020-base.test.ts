import { checkEnv, createApp, initServer, registerPlugin } from './helpers.js';
import t from 'tap';
import type { Types } from 'mongoose';

import accountsModel from './models/accounts.js';
import postsModel from './models/posts.js';

checkEnv(t);

t.test('Check base plugin with no models', async t => {
    const pluginOptions = {};

    const app = await createApp(t, pluginOptions);

    t.ok(app.mongoose);
    t.ok(app.mongoose.instance);
});

t.test('Check base plugin', async t => {
    const pluginOptions = {
        settings: {
            autoIndex: true
        },
        models: [accountsModel, postsModel],
        useNameAndAlias: true
    };

    const fastify = initServer(t);

    fastify.post('/', async ({ body }) => {
        const { username, password, email } = body as {
            username: string;
            password: string;
            email: string;
        };
        const createdAtUTC = new Date();
        const Account = fastify.mongoose.Account;
        const account =
            Account &&
            new Account({
                username,
                password,
                email,
                createdAtUTC
            });
        await account?.save();
        return await Account?.findOne({ email });
    });

    fastify.post('/single', async ({ body }) => {
        const { username, password, email } = body as {
            username: string;
            password: string;
            email: string;
        };
        const createdAtUTC = new Date();
        const Account = fastify.mongoose.Account;
        const account = Account && new Account();
        if (account) {
            account.username = username;
            account.password = password;
            account.email = email;
            account.createdAtUTC = createdAtUTC;
            await account.save();
        }
        return await Account?.findOne({ email });
    });

    fastify.patch('/', async ({ body }) => {
        const { title, content, author } = body as {
            title: string;
            content: string;
            author: Types.ObjectId | string;
        };
        const Post = fastify.mongoose.Post;
        const post = Post && new Post({ title, content, author });
        await post?.save();
        const foundPost = await Post?.findById(post?.id);
        return foundPost?.toObject({ virtuals: true });
    });

    registerPlugin(fastify, pluginOptions);
    await fastify.ready();

    t.test('Check models decoration', async t => {
        t.ok(fastify.mongoose.instance);
        t.ok(fastify.mongoose.Account);
    });

    let author_id: string | undefined;

    t.test('Create new record', async t => {
        const testEmail = `${(+new Date()).toString(36).slice(-5)}@example.com`;

        const { statusCode, payload } = await fastify.inject({
            method: 'POST',
            url: '/',
            payload: {
                username: 'test',
                password: 'pass',
                email: testEmail
            }
        });

        const { username, password, email, _id } = JSON.parse(payload) as {
            username: string;
            password?: string;
            email: string;
            _id: string;
        };
        t.equal(statusCode, 200);
        t.equal(username, 'test');
        t.equal(password, undefined);
        t.equal(email, testEmail);
        author_id = _id;
    });

    t.test('Create with single elements', async t => {
        const testEmail = `${(+new Date()).toString(36).slice(-5)}@example.com`;

        const { statusCode, payload } = await fastify.inject({
            method: 'POST',
            url: '/single',
            payload: {
                username: 'test',
                password: 'pass',
                email: testEmail
            }
        });

        const { username, password, email, _id } = JSON.parse(payload) as {
            username: string;
            password?: string;
            email: string;
            _id: string;
        };
        t.equal(statusCode, 200);
        t.equal(username, 'test');
        t.equal(password, undefined);
        t.equal(email, testEmail);
        author_id = _id;
    });

    t.test('Create new post with virtual', t => {
        fastify
            .inject({
                method: 'PATCH',
                url: '/',
                payload: {
                    author: author_id,
                    title: 'Hello World',
                    content: 'foo bar'
                }
            })
            .then(({ statusCode, payload }) => {
                t.equal(statusCode, 200);
                const { title, fullTitle, content, author } = JSON.parse(
                    payload
                ) as {
                    title: string;
                    fullTitle: string;
                    content: string;
                    author: string;
                };
                t.equal(fullTitle, 'Title: Hello World');
                t.equal(title, 'Hello World');
                t.equal(content, 'foo bar');
                t.equal(author, author_id);
                t.end();
            });
    });
});
