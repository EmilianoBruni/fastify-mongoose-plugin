import mongoose from 'mongoose';
import { checkEnv, createApp } from './helpers.js';
import t from 'tap';

t.test(
    'fixReferences handles ObjectId refs inside nested subdocuments and arrays',
    async t => {
        if (!checkEnv(t)) return;

        const app = await createApp(t, {
            models: [
                {
                    name: 'accounts',
                    alias: 'Account',
                    mongooseSchemaDef: { username: { type: String } }
                },
                {
                    name: 'orders',
                    alias: 'Order',
                    mongooseSchemaDef: {
                        // Array of plain ObjectIds
                        tags: [{ type: 'ObjectId', ref: 'Account' }],
                        // Nested subdocument with an ObjectId ref inside
                        billing: {
                            address: { type: String },
                            customer: {
                                type: 'ObjectId',
                                ref: 'Account',
                                validateExistance: true
                            }
                        },
                        // Array of subdocuments each containing an ObjectId ref
                        items: [
                            {
                                sku: { type: String },
                                product: {
                                    type: 'ObjectId',
                                    ref: 'Account',
                                    validateExistance: true
                                }
                            }
                        ]
                    }
                }
            ]
        });

        const Order = app.mongoose.Order;

        // 1. All nested ObjectId paths must be real ObjectId types,
        //    not left as the string 'ObjectId'
        t.equal(
            (
                Order?.schema.path('tags') as mongoose.SchemaType & {
                    embeddedSchemaType?: { instance?: string };
                }
            ).embeddedSchemaType?.instance,
            'ObjectId',
            'Array of ObjectIds is cast to ObjectId'
        );
        t.equal(
            Order?.schema.path('billing.customer')?.instance,
            'ObjectId',
            'Nested subdoc field is cast to ObjectId'
        );
        // Array-of-subdocuments: mongoose exposes it via document array paths
        const itemsPath = Order?.schema.path('items') as
            | { schema?: { path: (name: string) => { instance?: string } } }
            | undefined;
        const itemSchema = itemsPath?.schema;
        t.equal(
            itemSchema?.path('product')?.instance,
            'ObjectId',
            'Array-of-subdocs field is cast to ObjectId'
        );

        // 2. validateExistance must actually reject a non-existent ref
        const fakeId = new mongoose.Types.ObjectId();
        const doc =
            Order &&
            new Order({
                billing: { customer: fakeId },
                items: [{ product: fakeId }]
            });
        const err = await doc?.validate().then(
            () => null,
            (e: unknown) => e
        );
        t.ok(err instanceof Error, 'Nested validateExistance rejects');
        if (err instanceof Error) {
            t.match(
                err.message,
                /Account with ID .* does not exist/,
                'Error references the Account model'
            );
        }
    }
);
