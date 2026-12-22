import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// One .env at the repo root serves the API, Prisma and docker compose, whatever the working directory.
dotenv.config({ path: fileURLToPath(new URL('../../../../.env', import.meta.url)) });
