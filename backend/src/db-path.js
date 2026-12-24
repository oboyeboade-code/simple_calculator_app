import path from 'node:path';

// Railway sets RAILWAY_VOLUME_MOUNT_PATH when the service has a volume.
export const dbPath = path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH || '.', 'sqlite.db');
