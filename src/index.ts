import type {
    TFMPPlugin,
    TFMPModel,
    TFMPModels,
    TFMPOptions,
    TFMPSchema
} from './types.js';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { readFileSync, readdirSync, statSync } from 'fs';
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
        modelPathFilter = (_dir, file) =>
            file.slice(-3) === '.js' || file.slice(-3) === '.ts'
    }
) => {
    await mongoose.connect(uri, settings);
    decoratorPlugin = { instance: mongoose };

    if (modelDirPath)
        models = [
            ...(await loadModelsFromPath(modelDirPath, modelPathFilter)),
            ...models
        ];

    models.forEach(model => {
        const modelSchema = getModelSchema(model);

        fixReferences(decoratorPlugin, modelSchema);

        const schema = new mongoose.Schema(modelSchema, model.options);

        if (model.class) schema.loadClass(model.class);

        if (useNameAndAlias) {
            /* istanbul ignore next */
            if (model.alias === undefined)
                throw new Error(`No alias defined for ${model.name}`);
            const modelInstance = mongoose.model(
                model.alias,
                schema,
                model.name
            );
            decoratorPlugin[model.alias] =
                modelInstance as unknown as (typeof decoratorPlugin)[string];
        } else {
            const modelInstance = mongoose.model(model.name, schema);
            const modelKey = model.alias
                ? model.alias
                : model.name.charAt(0).toUpperCase() + model.name.slice(1);
            decoratorPlugin[modelKey] =
                modelInstance as unknown as (typeof decoratorPlugin)[string];
        }
    });

    // Close connection when app is closing
    fastify.addHook('onClose', async app => {
        app.mongoose.instance.connection.on('close', function () {});
        app.mongoose.instance.connection.close();
    });

    fastify.decorate('mongoose', decoratorPlugin);
};

const getModelSchema = (model: TFMPModel): TFMPSchema => {
    if (model.mongooseSchema !== undefined) {
        if (model.schema !== undefined)
            throw new Error(
                `Model ${model.name} defines both "mongooseSchema" and the deprecated "schema". Please remove "schema".`
            );
        return model.mongooseSchema;
    }

    if (model.schema !== undefined) {
        // eslint-disable-next-line no-console
        console.warn(
            `[fastify-mongoose-plugin] The "schema" option in model "${model.name}" is deprecated and will be removed in a future release. Please use "mongooseSchema" instead.`
        );
        return model.schema;
    }

    throw new Error(
        `Model ${model.name} must define either "mongooseSchema" (or the deprecated "schema").`
    );
};

const loadModelsFromPath = async (
    modelDirPath: string,
    filterFn: (dir: string, file: string) => boolean
): Promise<TFMPModels> => {
    const modelsFromPath: TFMPModels = [];
    const schemaFiles = walkDir(modelDirPath, filterFn);
    for await (const file of schemaFiles) {
        try {
            const model = (await loadModelFromFile(file)).default;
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
    const dir = readdirSync(modelDirPath);
    dir.forEach(file => {
        const pathFile = join(modelDirPath, file);
        const stat = statSync(pathFile);
        if (stat.isDirectory())
            fileList = walkDir(pathFile, filterFn, fileList);
        else if (filterFn(modelDirPath, file)) fileList.push(pathFile);
    });
    return fileList;
};

const fixReferences = (decorator: TFMPPlugin, schema: TFMPSchema) => {
    Object.keys(schema).forEach(key => {
        const member = schema[key] as mongoose.SchemaTypeOptions<unknown>;
        if (member === undefined) return;
        // if (member instanceof mongoose.SchemaTypeOptions) {
        if (member.type === 'ObjectId') {
            fixReferencesObjectId(decorator, member);
        } else if (Array.isArray(member)) {
            member.forEach((subMember: TFMPSchema) =>
                fixReferencesObjectId(decorator, subMember)
            );
        }
        // }
    });
};

const fixReferencesObjectId = (decorator: TFMPPlugin, member: TFMPSchema) => {
    if (member.type === 'ObjectId') {
        member.type = mongoose.Schema.Types.ObjectId;

        if (member.validateExistance) {
            delete member.validateExistance;

            if (!member.ref) {
                throw new Error(
                    'You must provide a reference to validate existance!'
                );
            }

            const ref = member.ref.toString();

            member.validate = async (v: unknown): Promise<boolean> => {
                try {
                    const model = decorator[ref];
                    if (
                        model !== undefined &&
                        'findById' in model &&
                        typeof model.findById === 'function'
                    ) {
                        const result = await model.findById(v);
                        if (!result) {
                            throw new Error(
                                `Post with ID ${v} does not exist in database!`
                            );
                        }
                    }
                } catch {
                    /* istanbul ignore next */
                    throw new Error(
                        `Post with ID ${v} does not exist in database!`
                    );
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

export type { TFMPPlugin, TFMPModel, TFMPModels, TFMPOptions, TFMPSchema };
