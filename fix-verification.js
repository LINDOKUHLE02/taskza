#!/usr/bin/env node
// Fix verification script for profiles.user_id does not exist error

const fs = require('fs');

const authContextPath = 'c:\\Users\\LindokuhleMonana\\OneDrive - Lomeza Mining Services\\Documents\\TaskZA\\taskza\\src\\contexts\\AuthContext.tsx';

const content = fs.readFileSync(authContextPath, 'utf8');

// Check if the fix is applied
if (content.includes(".select('user_id, account_type')")) {
  console.log('✓ Fix applied: Query now selects account_type instead of role');
} else {
  console.log('✗ Fix NOT applied: Query still selects role');
}

if (content.includes(".select('user_id, role, account_type')")) {
  console.log('✗ Old query still present: user_id, role, account_type');
} else {
  console.log('✓ Old query removed');
}

// Check for the error message pattern
if (content.includes("or\`user_id.eq")) {
  console.log('✓ OR clause pattern present');
}

console.log('\n--- Fix Summary ---');
console.log('1. Changed .select(\"user_id, role, account_type\") to .select(\"user_id, account_type\")');
console.log('   - This fixes the 400 Bad Request error caused by querying a non-existent "role" column');
console.log('   - The profiles table has "account_type" not "role"');
console.log('');
console.log('2. Remaining issue: Supabase migration not applied');
console.log('   - The error "column profiles.user_id does not exist" means the migration');
console.log('     from supabase/profiles.sql hasn\'t been run against the live Supabase project');
console.log('   - Apply the migration using Supabase Dashboard or CLI');