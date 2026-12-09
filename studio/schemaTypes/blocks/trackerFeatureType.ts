import {defineField, defineType} from 'sanity'
import {searchKeywordsField} from '../fields/searchKeywords'

/**
 * Features the Bay Area Medi-Cal Enrollment Tracker: text and two buttons
 * beside a small map that plays through the months once. The map draws from
 * the tracker's own data files (frontend/content/medi-cal-tracker), so its
 * numbers update with the tracker.
 */
export const trackerFeatureType = defineType({
  name: 'trackerFeature',
  title: 'Medi-Cal Tracker Feature',
  type: 'object',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Enabled',
      type: 'boolean',
      description: 'Turn off to hide the block without removing it.',
      initialValue: true,
    }),
    defineField({name: 'eyebrow', title: 'Eyebrow', type: 'string', description: 'Small label above the headline.'}),
    defineField({
      name: 'headline',
      title: 'Headline',
      type: 'string',
      validation: (Rule) => Rule.required().max(120),
    }),
    defineField({
      name: 'body',
      title: 'Body',
      type: 'text',
      rows: 6,
      description: 'Plain text, one or two short paragraphs. Leave a blank line between paragraphs.',
      validation: (Rule) =>
        Rule.custom((value) => {
          const paragraphs = (value ?? '').split(/\n\s*\n/).filter((paragraph) => paragraph.trim())
          return paragraphs.length <= 2 ? true : 'Use two paragraphs at most.'
        }),
    }),
    defineField({
      name: 'primaryLink',
      title: 'Primary button',
      type: 'internalOrExternalLink',
      description: 'The black button. For the tracker, choose External link and enter /medi-cal-tracker.',
    }),
    defineField({
      name: 'secondaryLink',
      title: 'Secondary button',
      type: 'internalOrExternalLink',
      description:
        'The text link beside it. A path with a Section ID works, such as /what-were-tackling#health-access.',
    }),
    defineField({
      name: 'mapCaption',
      title: 'Map caption',
      type: 'string',
      description:
        'Shown under the map. The map always shows undocumented children on Medi-Cal in the four counties, as the change since January 2025.',
      validation: (Rule) => Rule.max(120),
    }),
    searchKeywordsField(),
  ],
  preview: {
    select: {headline: 'headline', enabled: 'enabled'},
    prepare({headline, enabled}) {
      return {
        title: headline || 'Medi-Cal Tracker Feature',
        subtitle: `Medi-Cal Tracker Feature${enabled === false ? ' · off' : ''}`,
      }
    },
  },
})
