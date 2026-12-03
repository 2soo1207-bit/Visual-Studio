import assert from 'node:assert/strict'
import { pagesBase } from '../server/pages-config.mjs'
import { resolveConfig } from 'vite'

assert.equal(pagesBase(undefined), './')
assert.equal(pagesBase(''), './')
assert.equal(pagesBase('./'), './')
assert.equal(pagesBase('/'), '/')
assert.equal(pagesBase('/my-playground'), '/my-playground/')
assert.equal(pagesBase(' /my-playground/ '), '/my-playground/')
for (const value of ['my-playground', '//other.example/', 'https://other.example/', '/a?b', '/a#b', '/a\\b', '/../a', '/a b/'])
  assert.throws(() => pagesBase(value))
console.log('PASS relative/root/repository deployment bases and invalid-path rejection')

const names = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY']
const previous = names.map(name => process.env[name])
try {
  for (const name of names) process.env[name] = ''
  let config = await resolveConfig({ logLevel: 'silent' }, 'build')
  assert.equal(config.define['import.meta.env.VITE_SUPABASE_URL'], '""')
  process.env.VITE_SUPABASE_URL = 'https://pages-test.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_secret_pages_test_never_ship'
  config = await resolveConfig({ logLevel: 'silent' }, 'build')
  assert.equal(config.define['import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY'], '""')
  assert.equal(config.env.VITE_SUPABASE_PUBLISHABLE_KEY, undefined)
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_pages_public_test'
  config = await resolveConfig({ logLevel: 'silent' }, 'build')
  assert.equal(JSON.parse(config.define['import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY']), process.env.VITE_SUPABASE_PUBLISHABLE_KEY)
  console.log('PASS missing/invalid Supabase configuration does not block deployment; unsafe keys are not exposed')
} finally {
  names.forEach((name, i) => { if (previous[i] === undefined) delete process.env[name]; else process.env[name] = previous[i] })
}
