import assert from 'node:assert/strict'
import { pagesBase } from '../server/pages-config.mjs'

assert.equal(pagesBase(undefined), './')
assert.equal(pagesBase(''), './')
assert.equal(pagesBase('./'), './')
assert.equal(pagesBase('/'), '/')
assert.equal(pagesBase('/my-playground'), '/my-playground/')
assert.equal(pagesBase(' /my-playground/ '), '/my-playground/')
for (const value of ['my-playground', '//other.example/', 'https://other.example/', '/a?b', '/a#b', '/a\\b', '/../a', '/a b/'])
  assert.throws(() => pagesBase(value))
console.log('PASS relative/root/repository deployment bases and invalid-path rejection')
