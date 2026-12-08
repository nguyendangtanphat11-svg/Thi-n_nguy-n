import {getPrismaClient,disconnectPrisma} from './src/config/prisma.js';
const p=getPrismaClient();
for(const row of await p.$queryRawUnsafe('SHOW GRANTS FOR CURRENT_USER')) for(const s of Object.values(row)) console.log(s.split(' TO ')[0]);
await disconnectPrisma();
