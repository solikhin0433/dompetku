import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const targetPath = 'src/environments/environment.ts';
const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;

if (url && anonKey) {
  mkdirSync('src/environments', { recursive: true });
  writeFileSync(
    targetPath,
    `export const environment = {\n  production: true,\n  supabaseUrl: '${url}',\n  supabaseAnonKey: '${anonKey}'\n};\n`
  );
  console.log('Generated src/environments/environment.ts from environment variables.');
} else if (!existsSync(targetPath)) {
  console.error('Error: SUPABASE_URL dan SUPABASE_ANON_KEY belum diatur di Environment Variables.');
  process.exit(1);
}
