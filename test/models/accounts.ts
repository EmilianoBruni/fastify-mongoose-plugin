import type { TFMPModel } from '../../src/types.js';

const accountsModel: TFMPModel = {
    name: 'accounts',
    alias: 'Account',
    // Deprecated parameter "schema", kept to test backward compatibility
    schema: {
        username: {
            type: String
        },
        password: {
            type: String,
            select: false,
            required: true
        },
        email: {
            type: String,
            unique: true,
            required: true,
            validate: {
                validator: (v: string) => {
                    // Super simple email regex: https://stackoverflow.com/a/4964763/7028187
                    return /^.+@.{2,}\..{2,}$/.test(v);
                },
                message: (props: { value: unknown }) =>
                    `${String(props.value)} is not a valid email!`
            }
        },
        posts: [
            {
                type: 'ObjectId',
                ref: 'Post',
                validateExistance: true
            }
        ],
        createdAtUTC: {
            type: Date,
            required: true
        }
    }
};

export default accountsModel;
