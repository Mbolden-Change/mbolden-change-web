/** Passed from PageBuilder to blocks for neighbor-aware vertical spacing. */
export type PageBuilderBlockLayoutProps = {
  prevBlockType?: string
  nextBlockType?: string
  isFirstBlock?: boolean
  isLastBlock?: boolean
  /** True when the block renders above the block that holds the page's <h1>. */
  isBeforePageHeading?: boolean
}

/** Blocks that render the page's <h1>. */
const PAGE_HEADING_BLOCKS = new Set([
  'pageHeader',
  'impactHero',
  'hero',
  'wordReel',
  'donateHero',
  'policyText',
])

/** Index of the first block that renders the page's <h1>, or -1 when none does. */
export function findPageHeadingIndex(blocks: {_type: string}[]): number {
  return blocks.findIndex((block) => PAGE_HEADING_BLOCKS.has(block._type))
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
