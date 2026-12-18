import {defineField, defineType} from 'sanity'
import {muxPlaybackIdField} from '../fields/muxPlaybackId'
import {analyticsLabelField} from '../fields/analyticsLabel'

/**
 * A full-width band with one Mux video beside a short text column, such as
 * the Year in Review on the homepage. Switched on and off in place; emails
 * link to it by its Section ID (/#year-in-review).
 */
export const videoFeatureType = defineType({
  name: 'videoFeature',
  title: 'Video Feature',
  type: 'object',
  description: 'A color band with one video beside a headline, short text and a button. Hidden while switched off.',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Show this section',
      type: 'boolean',
      initialValue: false,
      description: 'Switch on to show the section, off to hide it without removing it.',
    }),
    defineField({
      name: 'sectionId',
      title: 'Section ID',
      type: 'string',
      initialValue: 'year-in-review',
      description:
        'The link to this section: year-in-review gives mboldenchange.org/#year-in-review. Lowercase letters, numbers and hyphens. Links in emails break if this changes.',
      validation: (Rule) =>
        Rule.required().regex(/^[a-z][a-z0-9-]*$/, {name: 'section ID', invert: false}),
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
      rows: 4,
      description: 'Plain text, one short paragraph.',
      validation: (Rule) => Rule.max(300),
    }),
    {
      ...muxPlaybackIdField(),
      description: 'The public playback ID from the Mux dashboard (Playback and Thumbnails).',
      validation: (Rule) =>
        Rule.required().custom((value?: string) =>
          !value || /^[A-Za-z0-9]+$/.test(value.trim())
            ? true
            : 'Use the playback ID only: letters and numbers, no spaces or links.',
        ),
    },
    defineField({
      name: 'cover',
      title: 'Cover image',
      type: 'image',
      options: {hotspot: true},
      description:
        'Shown with a play button before the video starts. Nothing loads from Mux until someone presses play. Use a 16:9 image.',
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          description: 'Describe the image in a few words.',
          validation: (Rule) =>
            Rule.custom((value, context) => {
              const image = context.parent as {asset?: unknown} | undefined
              return image?.asset && !value?.trim() ? 'Add alt text for the cover image.' : true
            }),
        }),
      ],
    }),
    analyticsLabelField(),
    defineField({
      name: 'button',
      title: 'Button',
      type: 'internalOrExternalLink',
      description: 'Optional. For the Donate page, choose External link and enter /donate.',
    }),
    defineField({
      name: 'background',
      title: 'Background',
      type: 'string',
      options: {
        list: [
          {title: 'Teal', value: 'teal'},
          {title: 'Cream', value: 'cream'},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      initialValue: 'teal',
    }),
  ],
  preview: {
    select: {headline: 'headline', enabled: 'enabled', media: 'cover'},
    prepare: ({headline, enabled, media}) => ({
      title: `Video Feature — ${enabled ? 'on' : 'off'}`,
      subtitle: headline || 'No headline yet',
      media,
    }),
  },
})
