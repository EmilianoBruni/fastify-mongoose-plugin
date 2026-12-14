import type { FastifyPluginOptions } from 'fastify';
import type {
    MongooseOptions,
    SchemaOptions as MongooseSchemaOptions,
    SchemaDefinition,
    SchemaDefinitionProperty,
    Schema,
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

/**
 * A single schema field definition, as understood by this plugin.
 *
 * In addition to the standard mongoose options, the plugin supports the
 * custom `validateExistance` flag: when set on an ObjectId field with a
 * `ref`, the plugin validates that the referenced document exists in the
 * database before allowing the save.
 *
 * ```ts
 * const field: TFMPField = {
 *     type: 'ObjectId',
 *     ref: 'Account',
 *     validateExistance: true
 * };
 * ```
 */
export type TFMPField = SchemaDefinitionProperty & {
    /**
     * Plugin-specific flag: validate that the document referenced by `ref`
     * exists in the database (only meaningful on ObjectId fields with a ref).
     */
    validateExistance?: boolean;
};

/**
 * Schema definition mapping field names to their definition.
 * Extends the standard mongoose `SchemaDefinition` with the plugin-specific
 * `validateExistance` flag support on each field.
 */
export type TFMPSchema = {
    [path: string]: TFMPField | Schema;
} & SchemaDefinition;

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
    /**
     * Class to attach to the schema via `schema.loadClass()`
     * (virtuals, instance methods, helpers). Must be a class constructor,
     * not an arbitrary function.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    class?: new (...args: any[]) => any;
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
    /** Directory scanned recursively for model files. */
    modelDirPath?: string;
    /**
     * Filter deciding which files in `modelDirPath` are treated as models.
     * Default: `.js` and `.ts` files.
     */
    modelPathFilter?: (dir: string, file: string) => boolean;
};
