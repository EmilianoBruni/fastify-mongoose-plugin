import mongoosePlugin from '../src/index.js';
import type { TFMPOptions } from '../src/types.js';
import fastify, {
    type FastifyInstance,
    type FastifyPluginAsync
} from 'fastify';
import type { Test, BuiltPlugins, TestOpts } from '@tapjs/test';

/**
 * The `t` object received inside `t.test` callbacks:
 * a `Test` instance augmented with the default plugins.
 */
export type TapTest = Test<BuiltPlugins, TestOpts> & BuiltPlugins;

/**
 * The plugin registration accepts partial options: "uri" is filled in
 * from the MONGO_URI environment variable when not provided.
 */
export const plugin = mongoosePlugin as unknown as FastifyPluginAsync<
    Partial<TFMPOptions>
>;

export const createApp = async (
    t: TapTest,
    pluginConfig: Partial<TFMPOptions> = {}
): Promise<FastifyInstance> => {
    const app = initServer(t);
    registerPlugin(app, pluginConfig);
    await app.ready();
    return app;
};

export const initServer = (t: TapTest): FastifyInstance => {
    const app = fastify();
    t.after(app.close.bind(app));
    return app;
};

export const registerPlugin = (
    app: FastifyInstance,
    pluginConfig: Partial<TFMPOptions>
): void => {
    if (!pluginConfig.uri) {
        pluginConfig.uri = process.env.MONGO_URI as string;
    }
    app.register(plugin, pluginConfig);
};

export const checkEnv = (t: TapTest): boolean => {
    if (!process.env.MONGO_URI) {
        // The typings only expose the subtest form of `skip`; the
        // single-argument runtime form (skip the current test) is valid
        (t.skip as unknown as (name: string) => void)(
            'MONGO_URI not found in environment'
        );
        t.end();
        return false;
    }
    return true;
};
