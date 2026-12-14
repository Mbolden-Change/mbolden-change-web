/** Passed from PageBuilder to blocks for neighbor-aware vertical spacing. */
export type PageBuilderBlockLayoutProps = {
  prevBlockType?: string
  nextBlockType?: string
  isFirstBlock?: boolean
  isLastBlock?: boolean
}

const SECTION_PADDED_BLOCKS = new Set([
  'pageHeader',
  'impactHero',
  'hero',
  'heroCarousel',
  'pillars',
  'pillarContainer',
  'boltSteps',
  'featuredIssue',
  'trackerFeature',
  'videoFeature',
  'wordReel',
  'visionMission',
  'timeline',
  'getInTouch',
  'focusAreas',
  'topicList',
  'stackedEntries',
  'resourceList',
  'storyHighlight',
  'toolCards',
  'resourceBanner',
  'statementBanner',
  'textMedia',
  'fiftyFifty',
  'testimonialsCarousel',
  'leadership',
])

export function shouldTestimonialsFlushTop(prevBlockType?: string): boolean {
  return Boolean(prevBlockType && SECTION_PADDED_BLOCKS.has(prevBlockType))
}

export function shouldTestimonialsFlushBottom(
  nextBlockType?: string,
  isLastBlock?: boolean,
): boolean {
  if (isLastBlock) return true
  return Boolean(nextBlockType && SECTION_PADDED_BLOCKS.has(nextBlockType))
}

export function shouldTextMediaFlushTop(prevBlockType?: string): boolean {
  return prevBlockType === 'testimonialsCarousel'
}

/** Collapse the tabs' top padding when following another padded section. */
export function shouldTabsFlushTop(prevBlockType?: string): boolean {
  return Boolean(prevBlockType && SECTION_PADDED_BLOCKS.has(prevBlockType))
}

/** Drop a section's top padding when the block above already has its own. */
export function shouldSectionFlushTop(prevBlockType?: string): boolean {
  return shouldTabsFlushTop(prevBlockType)
}

/** Last page-builder block before the site footer — drop outer bottom padding. */
export function shouldSectionFlushBottom(isLastBlock?: boolean): boolean {
  return Boolean(isLastBlock)
}
