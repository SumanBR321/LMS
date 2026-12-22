import { execSync } from 'node:child_process';
import './setup-env.js';

export default function setup() {
  execSync('npx prisma migrate deploy', { env: process.env, stdio: 'pipe' });
}
