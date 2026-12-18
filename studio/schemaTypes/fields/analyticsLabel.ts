import {defineField, type ConditionalProperty} from 'sanity'

/**
 * Optional name for a video in Google Analytics reports. Shared by the blocks
 * that hold a video; without it the front end uses the block's title.
 */
export const analyticsLabelField = ({hidden}: {hidden?: ConditionalProperty} = {}) =>
  defineField({
    name: 'analyticsLabel',
    title: 'Video name for analytics',
    type: 'string',
    description: 'Short name shown in reports, e.g. Gateway Fund video. Optional.',
    validation: (Rule) => Rule.max(100),
    hidden,
  })
