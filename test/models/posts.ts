import type { TFMPModel } from '../../src/types.js';

export class PostClass {
    get fullTitle(): string {
        return `Title: ${(this as { title?: string }).title}`;
    }
}

const postsModel: TFMPModel = {
    name: 'posts',
    alias: 'Post',
    mongooseSchemaDef: {
        title: {
            type: String,
            required: true
        },
        content: {
            type: String,
            required: true
        },
        author: {
            type: 'ObjectId',
            ref: 'Account',
            validateExistance: true
        }
    },
    class: PostClass
};

export default postsModel;
