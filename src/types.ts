import type { FastifyPluginOptions } from 'fastify';
import type {
    MongooseOptions,
    SchemaOptions as MongooseSchemaOptions,
    SchemaDefinition,
    Model
} from 'mongoose';
import type mongoose from 'mongoose';

declare module 'fastify' {
    export interface FastifyInstance {
        mongoose: TFMPPlugin;
    }
}

/**
 * Decorator added to the fastify instance.
 *
 * Models are registered with generic documents: the plugin cannot infer
 * the document type from a plain schema definition. We use `any` here
 * (with an eslint disable) because `unknown` breaks assignability —
 * model methods are contravariant on the document type — while
 * `Record<string, unknown>` would reject the `typeof mongoose` member.
 */
export type TFMPPlugin = {
    instance: typeof mongoose;
} & {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: Model<any> | typeof mongoose;
};

export type TFMPSchema = SchemaDefinition;

export type TFMPModel = {
    name: string;
    alias?: string;
    /**
     * Schema definition for the model.
     * @deprecated Use `mongooseSchema` instead. Will be removed in a future release.
     */
    schema?: TFMPSchema;
    mongooseSchema?: TFMPSchema;
    options?: MongooseSchemaOptions;
    class?: () => void;
} & (
    | { schema?: TFMPSchema; mongooseSchema: TFMPSchema }
    | { schema: TFMPSchema; mongooseSchema?: TFMPSchema }
);

export type TFMPModels = Array<TFMPModel>;

export type TFMPOptions = FastifyPluginOptions & {
    uri: string;
    settings?: MongooseOptions;
    models?: TFMPModels;
    useNameAndAlias?: boolean;
    modelDirPath?: string;
    modelPathFilter?: (dir: string, file: string) => boolean;
};
