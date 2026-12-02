// Helpers for keeping Sanity's two stored schema copies in step.
//
// Sanity keeps two copies of this Studio's schema:
//   - the legacy copy, the document `_.schemas.default`, written by `sanity deploy`
//   - the Studio-deployed copy, a "schema descriptor" that the Studio's live
//     manifest points to. The Sanity connector checks edits against this one.
// scripts/syncStudioSchemaCopy.ts writes the second copy. These functions
// compare the two and are tested in studioSchemaCopy.test.mjs.

/**
 * The JSON in the output of `sanity schema list --json`. The CLI can print
 * status lines (such as "↳ Read manifest from ...") before the listing, so
 * this skips everything before the first line that opens the JSON and
 * anything after its closing bracket.
 */
export function parseSchemaListing(text) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => /^\s*[[{]/.test(line))
  if (start === -1) throw new Error('No JSON found in the schema listing.')
  const json = lines.slice(start).join('\n')
  const end = Math.max(json.lastIndexOf(']'), json.lastIndexOf('}'))
  return JSON.parse(json.slice(0, end + 1))
}

/** Type names and `type.field` names in the legacy copy (`sanity schema list --json`, or the stored document). */
export function legacyNames(listing) {
  const entries = Array.isArray(listing) ? listing : [listing]
  const names = new Set()
  for (const entry of entries) {
    if (!entry || entry.schema === undefined) continue
    const types = typeof entry.schema === 'string' ? JSON.parse(entry.schema) : entry.schema
    for (const type of types) {
      names.add(type.name)
      for (const field of type.fields ?? []) names.add(`${type.name}.${field.name}`)
    }
  }
  return names
}

/** Type names and `type.field` names in a schema descriptor (the Studio-deployed copy). */
export function descriptorNames(descriptor) {
  const names = new Set()
  for (const [name, typeDef] of Object.entries(descriptor?.types ?? {})) {
    names.add(name)
    for (const field of typeDef.fields ?? []) names.add(`${name}.${field.name}`)
  }
  return names
}

/** Names in `expected` that `actual` lacks, sorted. */
export function missingNames(expected, actual) {
  return [...expected].filter((name) => !actual.has(name)).sort()
}

/**
 * The live manifest value with one workspace pointing to a new schema
 * descriptor. Everything else (icons, titles, other workspaces) is kept.
 * Throws if the workspace isn't in the manifest.
 */
export function withSchemaDescriptor(manifestValue, workspaceName, descriptorId) {
  const workspaces = manifestValue?.workspaces ?? []
  if (!workspaces.some((workspace) => workspace.name === workspaceName)) {
    throw new Error(`The live manifest has no workspace named "${workspaceName}".`)
  }
  return {
    ...manifestValue,
    workspaces: workspaces.map((workspace) =>
      workspace.name === workspaceName ? {...workspace, schemaDescriptorId: descriptorId} : workspace,
    ),
  }
}

/** The schema descriptor a live manifest value points to for a workspace, if any. */
export function schemaDescriptorOf(manifestValue, workspaceName) {
  return manifestValue?.workspaces?.find((workspace) => workspace.name === workspaceName)?.schemaDescriptorId
}
