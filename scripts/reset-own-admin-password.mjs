#!/usr/bin/env node

import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createClient } from '@supabase/supabase-js';

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Run this from an interactive terminal so the secret and password can be hidden.'));
      return;
    }

    const previousRawMode = stdin.isRaw;
    let value = '';
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();

    const cleanup = () => {
      stdin.off('data', onData);
      stdin.setRawMode(previousRawMode ?? false);
      stdin.pause();
      stdout.write('\n');
    };

    const onData = (chunk) => {
      const pastedText = chunk.replace(/\u001b\[200~/g, '').replace(/\u001b\[201~/g, '');
      for (const character of pastedText) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1);
        } else if (character >= ' ') {
          value += character;
        }
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  const prompts = createInterface({ input: stdin, output: stdout });
  let projectUrl;
  let targetEmail;
  try {
    projectUrl = (await prompts.question('Step 1/3 — Supabase project URL: ')).trim();
    targetEmail = (await prompts.question('Step 2/3 — Exact confirmed admin email: ')).trim().toLowerCase();

    let authorized = false;
    for (let attempt = 1; attempt <= 3 && !authorized; attempt += 1) {
      const answer = (await prompts.question(
        `Step 3/3 — Type RESET or paste ${targetEmail} to confirm (attempt ${attempt}/3): `
      ))
        .trim()
        .replace(/^[`"']|[`"'\\]+$/g, '')
        .toLowerCase();
      authorized = answer === 'reset' || answer === targetEmail;
      if (!authorized && attempt < 3) {
        console.log(`Not confirmed. Type RESET or paste ${targetEmail}, then press Enter. No changes have been made.`);
      }
    }
    if (!authorized) throw new Error('Confirmation was not received after 3 attempts. Nothing was changed.');
  } finally {
    prompts.close();
  }

  const parsedUrl = new URL(projectUrl);
  if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
    throw new Error('Supabase project URL must use http or https.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    throw new Error('Enter the exact email address for the existing account.');
  }

  const secretKey = await readHidden('Supabase service_role/secret key (hidden): ');
  if (!secretKey.trim()) throw new Error('A Supabase service_role/secret key is required.');

  const adminClient = createClient(parsedUrl.origin, secretKey.trim(), {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  let targetUser = null;
  for (let page = 1; page <= 1000; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Could not inspect Auth users: ${error.message}`);
    targetUser = data.users.find((user) => user.email?.toLowerCase() === targetEmail) ?? null;
    if (targetUser || data.users.length < 1000) break;
  }

  if (!targetUser) throw new Error('No Auth user exists for that exact email. No password was changed.');
  if (!targetUser.email_confirmed_at) throw new Error('That account email is not confirmed. No password was changed.');

  const { data: roleRow, error: roleError } = await adminClient
    .from('user_roles')
    .select('role')
    .eq('user_id', targetUser.id)
    .eq('role', 'admin')
    .is('revoked_at', null)
    .maybeSingle();

  if (roleError) throw new Error(`Could not verify this account's admin role: ${roleError.message}`);
  if (!roleRow) throw new Error('This account has no active admin role. No password was changed.');

  const newPassword = await readHidden('New password (input hidden): ');
  const confirmPassword = await readHidden('Confirm new password (input hidden): ');
  if (newPassword.length < 8) throw new Error('Password must contain at least 8 characters.');
  if (newPassword !== confirmPassword) throw new Error('Passwords did not match. No password was changed.');

  const { error: updateError } = await adminClient.auth.admin.updateUserById(targetUser.id, {
    password: newPassword,
  });
  if (updateError) throw new Error(`Supabase did not update the password: ${updateError.message}`);

  console.log(`Password updated for confirmed admin account ${targetEmail}. The new password was not printed or saved.`);
  console.log('Now sign in to LANDX with this email and the new password, then open /admin.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Password reset failed.');
  process.exitCode = 1;
});
