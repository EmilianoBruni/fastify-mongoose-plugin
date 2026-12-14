# fastify-mongoose-plugin - Changelog

_A modern Fastify plugin with support for Typescript, ES6/commonJS module, to connect to a MongoDB instance via the Mongoose ODM_

## [0.4.2] - 2026-12-14

### Fixed

- Renamed `mongooseSchema` to `mongooseSchemaDef`

### Added

- Added `mongooseSchema`: a `mongoose.Schema` instance to pass directly. A model must now define exactly one of `mongooseSchema`, `mongooseSchemaDef` or the deprecated `schema`

## [0.4.1] - 2026-12-14

### Fixed

- Fallback replacing dedicated connection with mongoose connection for improved state management

## [0.4.0] - 2026-12-14

### Added

- Add `mongooseSchema` parameter as the new preferred way to define a model schema
- Throw an error when a model defines both `schema` and `mongooseSchema`, or none of them
- Add `TFMPField` type export, documenting the plugin-specific `validateExistance` flag on schema fields

### Fixed

- Use a dedicated connection per fastify instance (`mongoose.createConnection`) instead of the global mongoose connection, so multiple apps in the same process don't share state
- Fix double close of the connection on `onClose`: the dedicated connection is now closed once, without touching the global connection
- Never mutate the user's schema objects in place: models are registered on a deep copy, so schemas can be safely shared across apps and tests
- Reference validation errors now report the actual model, field and ref names instead of the hardcoded "Post with ID..." message
- `fixReferences` now recurses into nested subdocuments and arrays of subdocuments, so ObjectId refs (and `validateExistance`) work at any depth
- Fail fast with a clear error when the `uri` option is missing, before opening any connection
- When model registration fails, the dedicated connection is released before re-throwing, so no open socket keeps the process hanging
- A model file without a default export now fails with a clear error naming the file, instead of a confusing downstream "Model undefined..." error
- `modelDirPath` errors are now readable: a clear message when the directory doesn't exist or is not a directory (instead of a raw ENOENT/ENOTDIR stack trace)
- Directory traversal uses `readdirSync` with `withFileTypes`, avoiding an extra `statSync` syscall per entry
- `useNameAndAlias` validation happens upfront, before opening the connection, when a model is missing its alias
- Type definitions: removed double `as unknown as` casts when registering models on the decorator
- Type definitions: `TFMPModel.class` now requires a class constructor instead of an arbitrary `() => void` function

### Changed

- `modelPathFilter` default uses `endsWith` for better readability; `.ts` model files still included by default, with documentation noting they require an active TypeScript loader (tsx, ts-node...)

### Deprecated

- The `schema` parameter is deprecated in favor of `mongooseSchemaDef` and will be removed in a future release. It's still supported for backward compatibility, but a deprecation warning is logged when used

## [0.3.1] - 2026-02-22

### Fixed

- Better Type definitions
- Tests

## [0.3.0] - 2026-02-16

### Added

- Required Fastify >= 5.6
- Add `modelPathFilter` options to filter to include/exclude files and load custom extensions containing valid JS modules

### Fixed

- Fix type definitions

## [0.2.1] - 2025-11-20

### Fixed

- Include TypeScript files in model directory traversal

## [0.2.0] - 2025-04-07

### Added

- Required Fastify 5.x
- Required Node.js >= 20.x

### Fixed

- Validation logics

## [0.1.3] - 2024-03-04 [Last for Fastify 4.x]

### Added

Documentation

### Changed

- In modelDirPath, now only .js extension files are loaded.

### Fixed

- Documentation

## [0.1.2] - 2024-02-21

### Fixed

- Problem in exporting typescript declarations.

## [0.1.1] 2024-02-21

### Added

- Exported TFMPPlugin, TFMPModel, TFMPModels, TFMPOptions, TFMPSchema types

## [0.1.0] - 2024-02-06

### Added

- First public release

[0.3.0]: https://github.com/EmilianoBruni/fastify-mongoose-plugin/releases/tag/v0.3.0
[0.2.1]: https://github.com/EmilianoBruni/fastify-mongoose-plugin/releases/tag/v0.2.1
[0.2.0]: https://github.com/EmilianoBruni/fastify-mongoose-plugin/releases/tag/v0.2.0
[0.1.3]: https://github.com/EmilianoBruni/fastify-mongoose-plugin/releases/tag/v0.1.3
[0.1.2]: https://github.com/EmilianoBruni/fastify-mongoose-plugin/releases/tag/v0.1.2
[0.1.1]: https://github.com/EmilianoBruni/fastify-mongoose-plugin/releases/tag/v0.1.1
[0.1.0]: https://github.com/EmilianoBruni/fastify-mongoose-plugin/releases/tag/v0.1.0
