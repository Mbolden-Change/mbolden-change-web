/**
 * Keeps Sanity's Studio-deployed schema copy current.
 *
 * Why this exists: the Sanity connector checks edits against the schema that
 * the hosted Studio's "live manifest" points to (a schema descriptor), not the
 * legacy `_.schemas.default` document that `sanity deploy` writes. Only the
 * Studio itself updates the live manifest, in the browser, when a signed-in
 * person with deploy rights opens it. Until someone does, new fields are
 * missing from that copy and the connector rejects them. This script does the
 * same two requests the Studio does, from the same build, in the deploy
 * workflow.
 *
 * Run (the workflow does this after `npm run deploy`):
 *   npx sanity exec scripts/syncStudioSchemaCopy.ts --mock-browser-env -- \
 *     --backup-dir <dir> --legacy <file from `sanity schema list --id _.schemas.default --json`>
 *
 * Options:
 *   --backup-dir <dir>  Save the current live manifest and schema copy there first. Required to write.
 *   --legacy <file>     Fail if the new copy lacks a type or field the legacy copy has.
 *   --no-manifest       Upload the schema but leave the live manifest alone (nothing reads it yet).
 *   --restore <file>    Put back a live manifest saved by --backup-dir, and stop.
 *
 * It needs SANITY_AUTH_TOKEN set to a token with the deployStudio grant, the
 * same one `sanity deploy` uses in the workflow.
 */
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {DescriptorConverter, processSchemaSynchronization} from '@sanity/schema/_internal'
import {firstValueFrom} from 'rxjs'
import {resolveConfig} from 'sanity'
import {getCliClient} from 'sanity/cli'
import cliConfig from '../sanity.cli'
import config from '../sanity.config'
import {
  descriptorNames,
  legacyNames,
  missingNames,
  parseSchemaListing,
  schemaDescriptorOf,
  withSchemaDescriptor,
} from './studioSchemaCopy.mjs'

// The API versions the Studio and the Sanity CLI use for these endpoints.
const STUDIO_API_VERSION = '2025-02-19'
const DESCRIPTOR_API_VERSION = '2025-06-01'
const MAX_SYNC_ROUNDS = 5

type LiveManifestValue = {workspaces?: {name: string; schemaDescriptorId?: string}[]}
type StudioApplication = {
  id: string
  type: string
  appHost: string
  config?: {'live-manifest'?: {value?: LiveManifestValue}}
}

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name)
  return index === -1 ? undefined : process.argv[index + 1]
}
const flag = (name: string) => process.argv.includes(name)

async function main() {
  const backupDir = option('--backup-dir')
  const legacyPath = option('--legacy')
  const restorePath = option('--restore')
  const writeManifest = !flag('--no-manifest')

  const workspaces = await firstValueFrom(resolveConfig(config))
  if (workspaces.length !== 1) throw new Error(`Expected one workspace, found ${workspaces.length}.`)
  const [workspace] = workspaces
  const {projectId, dataset} = workspace
  const token = process.env.SANITY_AUTH_TOKEN
  if (!token) throw new Error('Set SANITY_AUTH_TOKEN to a token that can deploy the Studio.')
  const studio = getCliClient({apiVersion: STUDIO_API_VERSION, token}).withConfig({ignoreBrowserTokenWarning: true})
  const descriptors = getCliClient({apiVersion: DESCRIPTOR_API_VERSION, token}).withConfig({ignoreBrowserTokenWarning: true})

  const readApplication = async () => {
    const applications = await studio.request<StudioApplication[]>({uri: `/projects/${projectId}/user-applications`})
    const found = applications.find((app) => app.type === 'studio' && app.appHost === cliConfig.studioHost)
    if (!found) throw new Error(`No hosted Studio named "${cliConfig.studioHost}" in project ${projectId}.`)
    return found
  }
  const postManifest = (application: StudioApplication, value: LiveManifestValue) =>
    studio.request({
      method: 'POST',
      uri: `/projects/${projectId}/user-applications/${application.id}/config/live-manifest`,
      body: {value},
      tag: 'live-manifest-register',
    })
  const readDescriptor = (id: string) => descriptors.request({uri: `/descriptors/schemas/${encodeURIComponent(id)}`})

  const application = await readApplication()
  const current = application.config?.['live-manifest']?.value
  const currentId = schemaDescriptorOf(current, workspace.name)

  if (restorePath) {
    const saved = JSON.parse(readFileSync(restorePath, 'utf8'))
    await postManifest(application, saved.value ?? saved)
    const restored = schemaDescriptorOf((await readApplication()).config?.['live-manifest']?.value, workspace.name)
    console.log(`Restored the live manifest. The Studio-deployed copy is now ${restored}.`)
    return
  }

  // 1. Work out the schema descriptor exactly as the Studio does in the browser.
  const sync = await new DescriptorConverter().get(workspace.schema)
  const descriptorId = sync.set.id
  console.log(`Studio-deployed copy now:      ${currentId ?? 'none'}`)
  console.log(`This build's schema:           ${descriptorId}`)

  // 2. Back up what's there before changing anything.
  if (writeManifest) {
    if (!backupDir) throw new Error('Pass --backup-dir <dir> so the current copy is saved before it is replaced.')
    if (!current) {
      throw new Error(
        'This Studio has no live manifest yet. Open the hosted Studio once while signed in, then run this again.',
      )
    }
    mkdirSync(backupDir, {recursive: true})
    writeFileSync(join(backupDir, 'live-manifest.json'), JSON.stringify({value: current}, null, 2))
    if (currentId) {
      writeFileSync(
        join(backupDir, 'studio-deployed-schema.json'),
        JSON.stringify(await readDescriptor(currentId), null, 2),
      )
    }
    console.log(`Backed up the live manifest and the current copy to ${backupDir}.`)
  }

  // 3. Upload the schema. It is stored under a hash of its content, so this
  //    never overwrites the copy in use.
  let result = (
    await studio.request({
      method: 'POST',
      uri: '/descriptors/claim',
      body: {descriptorId, contextKey: `dataset:${projectId}:${dataset}`},
    })
  ).synchronization
  let complete = false
  for (let round = 0; round <= MAX_SYNC_ROUNDS; round++) {
    const next = processSchemaSynchronization(sync, result)
    if (next === null) {
      complete = true
      break
    }
    result = await studio.request({method: 'POST', uri: '/descriptors/synchronize', body: next})
  }
  if (!complete) throw new Error(`The schema upload didn't finish in ${MAX_SYNC_ROUNDS} rounds.`)

  // 4. Read the upload back and check it before anything points to it.
  const uploaded = descriptorNames(await readDescriptor(descriptorId))
  if (uploaded.size === 0) throw new Error('The uploaded schema came back with no types. Nothing was switched.')
  if (legacyPath) {
    const legacy = legacyNames(parseSchemaListing(readFileSync(legacyPath, 'utf8')))
    if (legacy.size === 0) throw new Error(`No legacy schema found in ${legacyPath}. Nothing was switched.`)
    const missing = missingNames(legacy, uploaded)
    if (missing.length) {
      console.error(`The uploaded schema lacks ${missing.length} of the legacy copy's ${legacy.size} types and fields:`)
      for (const name of missing) console.error(`  - ${name}`)
      throw new Error('Nothing was switched: the Studio-deployed copy is unchanged.')
    }
    console.log(`The uploaded schema has all ${legacy.size} types and fields in the legacy copy.`)
  }
  console.log(`Uploaded ${uploaded.size} types and fields.`)

  if (!writeManifest) {
    console.log('Stopped before the live manifest (--no-manifest). The Studio-deployed copy is unchanged.')
    return
  }

  // 5. Point the live manifest at it, then confirm that's what is stored.
  if (currentId === descriptorId) {
    console.log('The Studio-deployed copy already matches this build.')
    return
  }
  await postManifest(application, withSchemaDescriptor(current!, workspace.name, descriptorId))
  const stored = schemaDescriptorOf((await readApplication()).config?.['live-manifest']?.value, workspace.name)
  if (stored !== descriptorId) {
    throw new Error(`The live manifest points to ${stored}, not ${descriptorId}. The Studio-deployed copy is stale.`)
  }
  console.log('The Studio-deployed copy now matches this build.')
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
