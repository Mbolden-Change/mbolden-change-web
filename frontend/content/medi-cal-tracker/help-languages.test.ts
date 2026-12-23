import {HELP_LANGUAGES, HELP_PHONE, helpBodyParts, offeredHelpLanguages} from './help-languages'

describe('help box languages', () => {
  it('has the four languages, each with its lang code and # address', () => {
    expect(HELP_LANGUAGES.map((language) => [language.code, language.hash, language.name])).toEqual([
      ['es', 'help-es', 'Español'],
      ['vi', 'help-vi', 'Tiếng Việt'],
      ['zh-Hant', 'help-zh-hant', '繁體中文'],
      ['zh-Hans', 'help-zh-hans', '简体中文'],
    ])
  })

  it('gives every body the phone number once and one bracketed guide link to a Health Consumer Alliance PDF', () => {
    for (const language of HELP_LANGUAGES) {
      const parts = helpBodyParts(language.body)
      expect(parts.filter((part) => part.kind === 'phone').map((part) => part.text)).toEqual([HELP_PHONE.text])
      expect(parts.filter((part) => part.kind === 'guide')).toHaveLength(1)
      // Nothing is lost or added: the parts spell the body, minus the two brackets.
      expect(parts.map((part) => part.text).join('')).toBe(language.body.replace(/[[\]]/g, ''))
      expect(language.guide).toMatch(/^https:\/\/healthconsumer\.org\/.+\.pdf$/)
    }
    expect(HELP_PHONE.href).toBe('tel:+18888043536')
  })

  it('offers only reviewed languages on the live site and all of them on a preview', () => {
    const reviewed = HELP_LANGUAGES.filter((language) => language.reviewed)
    expect(offeredHelpLanguages({VERCEL_ENV: 'production', NODE_ENV: 'production'})).toEqual(reviewed)
    // A production build that isn't on Vercel counts as the live site.
    expect(offeredHelpLanguages({NODE_ENV: 'production'})).toEqual(reviewed)
    expect(offeredHelpLanguages({})).toEqual(reviewed)
    expect(offeredHelpLanguages({VERCEL_ENV: 'preview', NODE_ENV: 'production'})).toEqual(HELP_LANGUAGES)
    expect(offeredHelpLanguages({NODE_ENV: 'development'})).toEqual(HELP_LANGUAGES)
  })

  it('offers none when none is reviewed', () => {
    const none = HELP_LANGUAGES.map((language) => ({...language, reviewed: false}))
    expect(offeredHelpLanguages({VERCEL_ENV: 'production'}, none)).toEqual([])
  })
})
