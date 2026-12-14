import type {
    TFMPPlugin,
    TFMPModel,
    TFMPModels,
    TFMPOptions,
    TFMPSchema
} from './types.js';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { readFileSync, readdirSync } from 'fs';
import { extname, join } from 'path';
import { pathToFileURL } from 'url';
import fp from 'fastify-plugin';
import mongoose from 'mongoose';

let decoratorPlugin: TFMPPlugin;

const initPlugin: FastifyPluginAsync<TFMPOptions> = async (
    fastify: FastifyInstance,
    {
        uri,
        settings,
        models = [],
        useNameAndAlias = false,
        modelDirPath = undefined,
        // Default filter: .js and .ts files.
        modelPathFilter = (_dir, file) =>
            file.endsWith('.js') || file.endsWith('.ts')
    }
) => {
    if (modelDirPath)
        models = [
            ...(await loadModelsFromPath(modelDirPath, modelPathFilter)),
            ...models
        ];

    // Fail fast when the uri is not defined
    if (!uri) throw new Error('The "uri" option must be defined');

    // Validate the model definitions BEFORE opening any connection,
    // so a failure doesn't leave an open socket behind
    const validated = models.map(model => {
        getModelSchemaDef(model);
        if (useNameAndAlias && model.alias === undefined)
            throw new Error(`No alias defined for ${model.name}`);
        // In this branch alias is guaranteed to be present
        return { ...model, alias: model.alias as string };
    });

    await mongoose.connect(uri, settings);
    const decorator: TFMPPlugin = { instance: mongoose };

    try {
        validated.forEach(model => {
            let schema: mongoose.Schema;

            const modelSchemaDef = getModelSchemaDef(model);

            if (model.mongooseSchema !== undefined) {
                if (modelSchemaDef !== undefined)
                    throw new Error(
                        `Model ${model.name} defines both "mongooseSchema" and a schema definition ("mongooseSchemaDef" or the deprecated "schema"). Please define only one.`
                    );
                schema = model.mongooseSchema;
            } else {
                if (modelSchemaDef === undefined)
                    throw new Error(
                        `Model ${model.name} must define either "mongooseSchema" (a mongoose.Schema instance), "mongooseSchemaDef" (or the deprecated "schema").`
                    );

                // Work on a copy so the user's schema object is never
                // mutated in place (which would break schema sharing
                // across apps/tests)
                const modelSchema = cloneSchema(modelSchemaDef);

                fixReferences(decorator, modelSchema, model.name);

                schema = new mongoose.Schema(modelSchema, model.options);
            }

            if (model.class) schema.loadClass(model.class);

            if (useNameAndAlias) {
                // alias presence is validated upfront, before connecting
                decorator[model.alias] = mongoose.model(
                    model.alias,
                    schema,
                    model.name
                );
            } else {
                const modelInstance = mongoose.model(model.name, schema);
                const modelKey = model.alias
                    ? model.alias
                    : model.name.charAt(0).toUpperCase() + model.name.slice(1);
                decorator[modelKey] = modelInstance;
            }
        });
    } catch (err) {
        // Release the dedicated connection if model registration fails,
        // otherwise the open socket would keep the process (and tests) hanging
        await mongoose.disconnect();
        throw err;
    }

    // Close the dedicated connection when app is closing
    fastify.addHook('onClose', async () => {
        await mongoose.disconnect();
    });

    fastify.decorate('mongoose', decorator);

    // Keep the module-level reference for the exported `decorator()` helper
    decoratorPlugin = decorator;
};

/**
 * Resolves the schema definition (`mongooseSchemaDef` or the deprecated
 * `schema`) for a model, validating the exclusivity rules.
 * Returns `undefined` when the model uses a `mongooseSchema` instance
 * instead.
 */
const getModelSchemaDef = (model: TFMPModel): TFMPSchema | undefined => {
    if (model.mongooseSchemaDef !== undefined) {
        if (model.schema !== undefined)
            throw new Error(
                `Model ${model.name} defines both "mongooseSchemaDef" and the deprecated "schema". Please remove "schema".`
            );
        return model.mongooseSchemaDef;
    }

    if (model.schema !== undefined) {
        console.warn(
            `[fastify-mongoose-plugin] The "schema" option in model "${model.name}" is deprecated and will be removed in a future release. Please use "mongooseSchemaDef" instead.`
        );
        return model.schema;
    }

    return undefined;
};

const loadModelsFromPath = async (
    modelDirPath: string,
    filterFn: (dir: string, file: string) => boolean
): Promise<TFMPModels> => {
    const modelsFromPath: TFMPModels = [];
    const schemaFiles = walkDir(modelDirPath, filterFn);
    // walkDir returns a plain array: a simple for...of is enough,
    // "for await" was unnecessary here
    for (const file of schemaFiles) {
        try {
            const model = (await loadModelFromFile(file)).default;
            if (!model)
                throw new Error(
                    'the file does not have a default export (expected a model definition object)'
                );
            modelsFromPath.push(model);
        } catch (e) {
            const errorMessage = e instanceof Error ? e.message : String(e);
            const error = new Error(
                `Error loading schema ${file}: ${errorMessage}`
            );
            (error as Error & { cause?: unknown }).cause = e;
            throw error;
        }
    }
    return modelsFromPath;
};

const loadModelFromFile = async (file: string) => {
    const extension = extname(file).toLowerCase();
    if (
        extension === '.js' ||
        extension === '.mjs' ||
        extension === '.cjs' ||
        extension === '.ts'
    ) {
        return import(pathToFileURL(file).href);
    }

    const fileContent = readFileSync(file, 'utf8');
    const sourceUrl = `\n//# sourceURL=${pathToFileURL(file).href}`;
    const moduleSource = `${fileContent}${sourceUrl}`;
    const moduleDataUrl = `data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`;
    return import(moduleDataUrl);
};

const walkDir = (
    modelDirPath: string,
    filterFn: (dir: string, file: string) => boolean,
    fileList: string[] = []
): string[] => {
    let entries;
    try {
        // withFileTypes lets us distinguish directories from files
        // without an extra statSync syscall per entry
        entries = readdirSync(modelDirPath, { withFileTypes: true });
    } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === 'ENOENT')
            throw new Error(
                `The model directory "${modelDirPath}" does not exist`
            );
        if (code === 'ENOTDIR')
            throw new Error(
                `The model path "${modelDirPath}" is not a directory`
            );
        throw err;
    }
    entries.forEach(entry => {
        const pathFile = join(modelDirPath, entry.name);
        if (entry.isDirectory()) walkDir(pathFile, filterFn, fileList);
        else if (filterFn(modelDirPath, entry.name)) fileList.push(pathFile);
    });
    return fileList;
};

const cloneSchema = (schema: TFMPSchema): TFMPSchema => {
    const copy: Record<string, unknown> = {};
    // TFMPSchema is an intersection type: iterate over a generic view
    for (const [key, member] of Object.entries(
        schema as Record<string, unknown>
    )) {
        if (member === undefined || member === null) {
            copy[key] = member;
        } else if (Array.isArray(member)) {
            copy[key] = member.map(sub =>
                sub !== null && typeof sub === 'object'
                    ? cloneSchema(sub as TFMPSchema)
                    : sub
            );
        } else if (
            typeof member === 'object' &&
            member.constructor === Object &&
            (member as Record<string, unknown>).type !== undefined
        ) {
            // A schema member definition: shallow-clone it, preserving
            // function properties (e.g. custom validators) by reference
            copy[key] = { ...(member as Record<string, unknown>) };
        } else {
            // Primitives, class instances (Date, mongoose types...), functions
            copy[key] = member;
        }
    }
    return copy as TFMPSchema;
};

const fixReferences = (
    decorator: TFMPPlugin,
    schema: TFMPSchema,
    modelName = 'document',
    parentPath = ''
) => {
    Object.keys(schema).forEach(key => {
        const member = schema[key] as mongoose.SchemaTypeOptions<unknown>;
        if (member === undefined) return;
        const path = parentPath ? `${parentPath}.${key}` : key;
        if (member.type === 'ObjectId') {
            fixReferencesObjectId(decorator, member, modelName, path);
        } else if (Array.isArray(member)) {
            member.forEach(subMember => {
                if (
                    subMember !== null &&
                    typeof subMember === 'object' &&
                    (subMember as Record<string, unknown>).type === 'ObjectId'
                ) {
                    // Array of ObjectIds (possibly with options like ref)
                    fixReferencesObjectId(
                        decorator,
                        subMember as TFMPSchema,
                        modelName,
                        path
                    );
                } else if (
                    subMember !== null &&
                    typeof subMember === 'object'
                ) {
                    // Nested subdocument definition: walk into it recursively
                    fixReferences(
                        decorator,
                        subMember as TFMPSchema,
                        modelName,
                        path
                    );
                }
            });
        } else if (
            member !== null &&
            typeof member === 'object' &&
            (member as Record<string, unknown>).constructor === Object
        ) {
            // Nested object definition (single nested subdocument):
            // walk into it recursively
            fixReferences(
                decorator,
                member as unknown as TFMPSchema,
                modelName,
                path
            );
        }
    });
};

const fixReferencesObjectId = (
    decorator: TFMPPlugin,
    member: TFMPSchema,
    modelName: string,
    fieldName: string
) => {
    if (member.type === 'ObjectId') {
        member.type = mongoose.Schema.Types.ObjectId;

        if (member.validateExistance) {
            delete member.validateExistance;

            if (!member.ref) {
                throw new Error(
                    `You must provide a reference to validate existance! (model "${modelName}", field "${fieldName}")`
                );
            }

            const ref = member.ref.toString();

            member.validate = async (v: unknown): Promise<boolean> => {
                const model = decorator[ref];
                if (
                    model !== undefined &&
                    'findById' in model &&
                    typeof model.findById === 'function'
                ) {
                    const result = await model.findById(v);
                    if (!result) {
                        throw new Error(
                            `${ref} with ID ${v} does not exist in database!`
                        );
                    }
                }
                return true;
            };
        }
    }
};

const plugin = fp(initPlugin, {
    fastify: '>=5.0.0',
    name: 'fastify-mongoose-plugin'
});

export default plugin;

const decorator = () => decoratorPlugin;

export { decorator };

export type {
    TFMPPlugin,
    TFMPModel,
    TFMPModels,
    TFMPOptions,
    TFMPSchema,
    TFMPField
} from './types.js';
