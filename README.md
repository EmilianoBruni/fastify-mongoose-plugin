# Fastify MongoDB Plugin using Mongoose ODM

_A modern Fastify plugin with support for Typescript, ES6/commonJS module, to connect to a MongoDB instance via the Mongoose ODM_

[![npm package](https://img.shields.io/npm/v/fastify-mongoose-plugin.svg)](http://npmjs.org/package/fastify-mongoose-plugin)
[![Build workflow](https://github.com/EmilianoBruni/fastify-mongoose-plugin/actions/workflows/build.yml/badge.svg)](https://github.com/EmilianoBruni/fastify-mongoose-plugin/actions/workflows/build.yml)
[![Coverage Status](https://coveralls.io/repos/github/EmilianoBruni//badge.svg?branch=master)](https://coveralls.io/github/EmilianoBruni/fastify-mongoose-plugin?branch=master)
![Last Commit](https://img.shields.io/github/last-commit/EmilianoBruni/fastify-mongoose-plugin)
![Dependencies](https://img.shields.io/librariesio/github/EmilianoBruni/fastify-mongoose-plugin)
![Downloads](https://img.shields.io/npm/dt/fastify-mongoose-plugin)

Fastify-mongoose-plugin is a rewrite from scratch of [fastify-mongoose/fastify-mongoose-driver](https://github.com/alex-ppg/fastify-mongoose) which seems not more mantained.

It's is full compatible with fastify-mongoose-driver (see [below](#how-to-upgrade-your-projects-from-fastify-mongoose-driver) how to upgrade your project if you are this) but add some modern features:

- Support for Typescript (fastify-mongoose-plugin is wrote in typescript)
- Support for ES6 module
- Support for commonJS module
- `modelDirPath` option to define models in separate files.
- `modelPathFilter` option to customize which files are loaded from `modelDirPath` (including custom extensions).

## Installation

```bash
npm i fastify-mongoose-plugin -s
```

### Compatibility

| Plugin version | Fastify version  |
| :------------: | :--------------: |
|    `^0.3.x`    |    `>=5.6.x`     |
|    `^0.2.x`    | `>=5.0.x <5.5.x` |
|    `^0.1.3`    |      `^4.x`      |

- For **Fastify 4.x** use `fastify-mongoose-plugin@0.1.3`
- For **Fastify 5.x** use `fastify-mongoose-plugin@0.2.x`

## Usage

```javascript
// ...Other Plugins
import mongoosePlugin, { decorator } from "fastify-mongoose-plugin"

fastify.register(
  mongoosePlugin,
  {
    uri: "mongodb://admin:pass@localhost:27017/database_name",
    },
    models: [
      {
        name: "posts",
        alias: "Post",
        mongooseSchemaDef: {
          title: {
            type: String,
            required: true,
          },
          content: {
            type: String,
            required: true,
          },
          // We can add references to other Schemas like-so
          author: {
            type: "ObjectId",
            ref: "Account",
            validateExistance: true,
          },
          // We can also add schema configurable options
          options: {
            timestamps: true,
          },
        },
      },
      {
        name: "accounts",
        alias: "Account",
        mongooseSchemaDef: {
          username: {
            type: String,
          },
          password: {
            type: String,
            select: false,
            required: true,
          },
          email: {
            type: String,
            unique: true,
            required: true,
            validate: {
              validator: (v) => {
                // Super simple email regex: https://stackoverflow.com/a/4964763/7028187
                return /^.+@.{2,}\..{2,}$/.test(v);
              },
              message: (props) => `${props.value} is not a valid email!`,
            },
          },
          createdAtUTC: {
            type: Date,
            required: true,
          },
        },
        virtualize: (schema) => {
          schema.virtual("posts", {
            ref: "Post",
            localKey: "_id",
            foreignKey: "author",
          });
        },
      },
    ],
    useNameAndAlias: true,
    modelDirPath: path.resolve("..."), // will be merged with models
    modelPathFilter: (_dir, file) =>
      file.endsWith(".js") || file.endsWith(".ts") || file.endsWith(".customfilter"),
  },
  (err) => {
    if (err) throw err;
  }
);

fastify.get("/", (request, reply) => {
  console.log(fastify.mongoose.instance); // Mongoose ODM instance
  console.log(fastify.mongoose.Account); // Any models declared are available here
});

decorator(); // Returns the decorator pointer, useful for using mongoose in seperate files
```

## Options

| Option            | Description                                                                                                                                                                                                                                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uri`             | Required, the Unique Resource Identifier to use when connecting to the Database.                                                                                                                                                                                                                                                                                       |
| `settings`        | Optional, the settings to be passed on to the MongoDB Driver as well as the Mongoose-specific options. [Refer here for further info](https://mongoosejs.com/docs/api.html#mongoose_Mongoose-connect).                                                                                                                                                                  |
| `models`          | Optional, any models to be declared and injected under `fastify.mongoose`                                                                                                                                                                                                                                                                                              |
| `useNameAndAlias` | Optional, declares models using `mongoose.model(alias, schema, name)` instead of `mongoose.model(name, schema)`                                                                                                                                                                                                                                                        |
| `modelDirPath`    | Optional, directory where it's possible to define models in separate files. The directory will be traversed including all subdirectories. By default scans `.js` and `.ts` files (see `modelPathFilter` to change this behaviour).                                                                                                                                     |
| `modelPathFilter` | Optional, custom filter function `(dir, file) => boolean` used while traversing `modelDirPath`. By default scans `.js` and `.ts` files. Note: `.ts` files can only be imported with an active TypeScript loader (tsx, ts-node...); use a custom filter if your setup has none. Use it to include/exclude files and load custom extensions containing valid JS modules. |

Any models declared should follow the following format:

```javascript
{
  name: "profiles", // Required, should match name of model in database (it's the collection name)
  alias: "Profile", // Optional, an alias to inject the model as
  mongooseSchemaDef: schemaDefinition, // Either mongooseSchemaDef or mongooseSchema is required, should match schema of model in database,
  mongooseSchema: schemaInstance, // Optional, a ready mongoose.Schema instance (mutually exclusive with mongooseSchemaDef)
  options: schemaOptions, // Optional, mongoose schema configurable options (ignored when mongooseSchema is used)
  class: classDefinition // Optional, should be an ES6 class wrapper for the model
}
```

> [!WARNING]
> The `schema` parameter is **deprecated** in favor of `mongooseSchemaDef` and will be removed in a future release.
> It is still supported for backward compatibility (a deprecation warning is logged when used), but you should migrate to `mongooseSchemaDef`:
>
> ```javascript
> // Deprecated (still works with a warning)
> { name: "profiles", schema: schemaDefinition }
>
> // Preferred
> { name: "profiles", mongooseSchemaDef: schemaDefinition }
> ```
>
> Defining both `schema` and `mongooseSchemaDef` in the same model throws an error, as does defining neither.

> [!NOTE]
> Instead of a schema definition, you can pass a ready `mongoose.Schema` instance with `mongooseSchema`:
>
> ```javascript
> { name: "profiles", mongooseSchema: new mongoose.Schema({ name: String }) }
> ```
>
> Each model must define exactly one of: `mongooseSchema`, `mongooseSchemaDef` or the deprecated `schema`. Defining more than one (or none) throws an error. Note that `validateExistance` and reference fixing only apply to the `mongooseSchemaDef`/`schema` definition forms.

or, if definitions are splitted in separate files using `modelDirPath` option:

```javascript
// modelDirPath/profile.js
export default {
  ...
}
```

with a custom filter:

```javascript
fastify.register(mongoosePlugin, {
    uri: 'mongodb://admin:pass@localhost:27017/database_name',
    modelDirPath: path.resolve('./models'),
    modelPathFilter: (_dir, file) =>
        file.endsWith('.js') || file.endsWith('.customfilter')
});
```

The `schemaDefinition` variable (used by the `mongooseSchemaDef` parameter) should be created according to the [Mongoose Model Specification](https://mongoosejs.com/docs/schematypes.html).

The `schemaOptions` variable should be created according to the [Mongoose Model Options Specification](https://mongoosejs.com/docs/guide.html#options).

The `classDefinition` variable should be created according to the [Mongoose Class Specification](https://mongoosejs.com/docs/4.x/docs/advanced_schemas.html).

## How to upgrade your projects from fastify-mongoose-driver

- Replace with fastify-mongoose-plugin in you package.json

```bash
pnpm rm fastify-mongoose-driver
pnpm install fastify-mongoose-plugin -s
```

- in your plugins files where fastify-mongoose-driver was used

```javascript
import mongoose from 'fastify-mongoose-driver'; // delete this
import mongoose from 'fastify-mongoose-plugin'; // replace with
```

- If used `require('fastify-mongoose-api').plugin`, remove `.plugin`.

- If used in plugin settings:
    - remove `useCreateIndex: true` because is default from Mongoose 6 and is removed in Mongoose 8
    - remove `useNewUrlParser: true` and `useUnifiedTopology: true` because is default from Mongoose 6 and is marked as deprecated in Mongoose 8

- Optional: Convert your library to ES6 :-)

## Examples

### Add strong typing for your models

```ts
// Place this in your project's types file (e.g., types.d.ts or fastify.d.ts)

import type { Model } from 'mongoose';

// Define your document interfaces
interface AccountDocument {
    username: string;
    email: string;
    password: string;
    createdAtUTC: Date;
}

interface PostDocument {
    title: string;
    content: string;
    author: string;
}

// Augment the fastify module to add typed models
declare module 'fastify' {
    interface FastifyInstance {
        mongoose: {
            instance: typeof import('mongoose');
            Account: Model<AccountDocument>;
            Post: Model<PostDocument>;
            // Add more models here...
        };
    }
}

// Now you get full type safety:
// const account = new fastify.mongoose.models.Account({ username: 'test' });
//                                                      ^-- TypeScript autocomplete!
```

### Typescript example under @fastify/autoload

Create a config file in `configs/db/db.config.ts` like this

```typescript
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default {
    uri: 'mongodb://username:password@host:27017/db',
    modelDirPath: __dirname + '/schemas'
};
```

load config via plugin folder `plugins/config.ts`

```typescript
import config from '../configs/app.config.js';
import fp from 'fastify-plugin';

export default fp(
    async app => {
        app.decorate('config', config);
        app.ready(err => {
            if (err) throw err;
        });
    },
    {
        name: 'config'
    }
);
```

load mongoose via plugin folder `plugins/mongoose.ts`

```typescript
import type { TFMPOptions } from 'fastify-mongoose-plugin';
import config from '../configs/db/db.config.js';
import mongoose from 'fastify-mongoose-plugin';
import fp from 'fastify-plugin';

export default fp<TFMPOptions>(
    async app => {
        app.register(mongoose, {
            uri: config.uri,
            modelDirPath: config.modelDirPath
        }).after(err => {
            if (err) throw err;
            app.mongoose.instance.set(
                'debug',
                process.env.NODE_ENV === 'development'
            );
        });
    },
    {
        name: 'mongoose',
        dependencies: ['config']
    }
);
```

Inside `configs/db/schemas` put db schemas, like this `test.ts`

```typescript
import type { TFMPModel } from 'fastify-mongoose-plugin';

const schema: TFMPModel = {
    name: 'test',
    options: {
        timestamps: true, // add createdAt and updatedAt fields
        versionKey: false // remove __v field
    },
    mongooseSchemaDef: {
        name: { type: 'String', required: true },
        age: { type: 'Number', required: true },
        address: { type: 'String' },
        createdAt: { type: 'Date', default: Date.now },
        updatedAt: { type: 'Date', default: Date.now }
    }
};

export default schema;
```

Now you can use `fastify.mongoose.Test` as a Mongoose Model to test collection.

As an example, this a REST like entries

```typescript
import { FastifyInstance, FastifyRequest } from 'fastify';

type RequestId = { Params: { id: string } };
type RequestBody = {
    Body: {
        name: string;
        age: number;
        address: string;
    };
};

const page = async (app: FastifyInstance) => {
    app.get('/test', async function () {
        const Test = app.mongoose.Test;
        if (!Test) {
            return 'Test is not defined';
        }
        const test = await Test.find();
        return test;
    });
    app.post('/test', async function (request: FastifyRequest<RequestBody>) {
        const Test = app.mongoose.Test;
        if (!Test) {
            return 'Test is not defined';
        }
        const test = new Test(request.body);
        return test.save();
    });

    app.get('/test/:id', async function (request: FastifyRequest<RequestId>) {
        const Test = app.mongoose.Test;
        if (!Test) {
            return 'Test is not defined';
        }
        const test = await Test.findById(request.params.id);
        return test;
    });

    app.put(
        '/test/:id',
        async function (request: FastifyRequest<RequestBody & RequestId>) {
            const Test = app.mongoose.Test;
            if (!Test) {
                return 'Test is not defined';
            }
            const test = await Test.findByIdAndUpdate(
                request.params.id,
                request.body
            );
            return test;
        }
    );

    app.delete(
        '/test/:id',
        async function (request: FastifyRequest<RequestId>) {
            const Test = app.mongoose.Test;
            if (!Test) {
                return 'Test is not defined';
            }
            const test = await Test.findByIdAndDelete(request.params.id);
            return test;
        }
    );

    app.get(
        '/test/name/:name',
        async function (request: FastifyRequest<{ Params: { name: string } }>) {
            const Test = app.mongoose.Test;
            if (!Test) {
                return 'Test is not defined';
            }
            const test = await Test.find({ name: request.params.name });
            return test;
        }
    );

    app.get(
        '/test/age/:age',
        async function (request: FastifyRequest<{ Params: { age: number } }>) {
            const Test = app.mongoose.Test;
            if (!Test) {
                return 'Test is not defined';
            }
            const test = await Test.find({ age: request.params.age });
            return test;
        }
    );
};
export default page;
```

But remember, for automatic REST Api there is [fastify-mongoose-api](https://github.com/jeka-kiselyov/fastify-mongoose-api)

## CommonJS

This module supports both ESM and CommonJS. If you are using CommonJS, you can import it like so:

```js
const mongoosePlugin = require('fastify-mongoose-plugin');
```

## Bugs / Help / Feature Requests / Contributing

- For feature requests or help, please visit [the discussions page on GitHub](https://github.com/EmilianoBruni/fastify-mongoose-plugin/discussions).

- For bug reports, please file an issue on [the issues page on GitHub](https://github.com/EmilianoBruni/fastify-mongoose-plugin/issues).

- Contributions welcome! Please open a [pull request on GitHub](https://github.com/EmilianoBruni/fastify-mongoose-plugin/pulls) with your changes. You can run them by me first on [the discussions page](https://github.com/EmilianoBruni/fastify-mongoose-plugin/discussions) if you'd like. Please add tests for any changes.

## Author

[Emiliano Bruni](info@ebruni.it)

Original JS code [Alex Papageorgiou](alex.ppg@pm.me)

## License

Licensed under [APACHE 2.0](./LICENSE)
