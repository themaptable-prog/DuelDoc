// Compatibility entry for older root-level imports.
// Wrangler deploys cloud/worker.mjs directly.
export {default, handle} from './cloud/worker.mjs';
