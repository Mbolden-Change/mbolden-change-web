import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  descriptorNames,
  legacyNames,
  missingNames,
  parseSchemaListing,
  schemaDescriptorOf,
  withSchemaDescriptor,
} from './studioSchemaCopy.mjs'

const legacyTypes = [
  {name: 'campaignBanner', fields: [{name: 'enabled'}, {name: 'color'}, {name: 'sticky'}]},
  {name: 'page', fields: [{name: 'title'}]},
]
const descriptor = (bannerFields) => ({
  types: {
    campaignBanner: {extends: 'object', fields: bannerFields.map((name) => ({name, typeDef: {extends: 'string'}}))},
    page: {extends: 'document', fields: [{name: 'title', typeDef: {extends: 'string'}}]},
  },
})

test('reads the legacy copy as the CLI lists it, with the schema stored as JSON text', () => {
  const names = legacyNames([{_id: '_.schemas.default', schema: JSON.stringify(legacyTypes)}])
  assert.deepEqual([...names].sort(), [
    'campaignBanner', 'campaignBanner.color', 'campaignBanner.enabled', 'campaignBanner.sticky', 'page', 'page.title',
  ])
  assert.deepEqual(legacyNames({schema: legacyTypes}), names)
})

test('a Studio-deployed copy with every type and field passes', () => {
  const missing = missingNames(legacyNames({schema: legacyTypes}), descriptorNames(descriptor(['enabled', 'color', 'sticky'])))
  assert.deepEqual(missing, [])
})

test('a stale Studio-deployed copy is caught, naming the missing fields', () => {
  const missing = missingNames(legacyNames({schema: legacyTypes}), descriptorNames(descriptor(['enabled'])))
  assert.deepEqual(missing, ['campaignBanner.color', 'campaignBanner.sticky'])
})

test('a copy stored without fields or types is caught', () => {
  const expected = legacyNames({schema: legacyTypes})
  assert.equal(missingNames(expected, descriptorNames({types: {campaignBanner: {}, page: {}}})).length, 4)
  assert.equal(missingNames(expected, descriptorNames({})).length, 6)
})

test('the live manifest keeps everything but the schema pointer', () => {
  const value = {buildId: '1', workspaces: [{name: 'default', title: 'MboldenChange', icon: '<svg/>', schemaDescriptorId: 'old'}]}
  const next = withSchemaDescriptor(value, 'default', 'new')
  assert.deepEqual(next, {buildId: '1', workspaces: [{name: 'default', title: 'MboldenChange', icon: '<svg/>', schemaDescriptorId: 'new'}]})
  assert.equal(schemaDescriptorOf(value, 'default'), 'old')
  assert.equal(schemaDescriptorOf(next, 'default'), 'new')
  assert.throws(() => withSchemaDescriptor(value, 'other', 'new'), /no workspace named "other"/)
})

test('status lines the CLI prints around the schema listing are skipped', () => {
  const listing = [{_id: '_.schemas.default', schema: JSON.stringify(legacyTypes)}]
  const pretty = JSON.stringify(listing, null, 2)
  const expected = legacyNames(listing)
  assert.deepEqual(legacyNames(parseSchemaListing(pretty)), expected)
  assert.deepEqual(legacyNames(parseSchemaListing(`↳ Read manifest from dist/static/create-manifest.json\n${pretty}\n`)), expected)
  assert.deepEqual(legacyNames(parseSchemaListing(`- Extracting manifest\r\n✓ Extracted manifest (3382ms)\r\n${JSON.stringify(listing)}\nDone`)), expected)
  assert.throws(() => parseSchemaListing('↳ Read manifest from dist\n'), /No JSON found/)
})
