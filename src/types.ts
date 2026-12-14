import type { FastifyPluginOptions } from 'fastify';
import type {
    MongooseOptions,
    SchemaOptions as MongooseSchemaOptions,
    SchemaDefinition,
    SchemaDefinitionProperty,
    Schema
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
 * `instance` always holds the mongoose module; every other key is a
 * registered model. `Record<string, any>` is used for the model keys
 * because the plugin cannot infer the concrete model type from a plain
 * schema definition.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type TFMPPlugin = {
    instance: typeof mongoose;
    [key: string]: any;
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
     * @deprecated Use `mongooseSchemaDef` instead. Will be removed in a future release.
     */
    schema?: TFMPSchema;
    mongooseSchemaDef?: TFMPSchema;
    /**
     * A ready `mongoose.Schema` instance for the model.
     * Mutually exclusive with `mongooseSchemaDef`: define exactly one
     * (or the deprecated `schema`).
     */
    mongooseSchema?: Schema;
    options?: MongooseSchemaOptions;
    /**
     * Class to attach to the schema via `schema.loadClass()`
     * (virtuals, instance methods, helpers). Must be a class constructor,
     * not an arbitrary function.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    class?: new (...args: any[]) => any;
};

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
