'use client'

import {Fragment, useEffect, useRef, useState} from 'react'
import {HELP_PHONE, helpBodyParts, type HelpLanguage} from '@/content/medi-cal-tracker/help-languages'

const MediCal = () => <span style={{whiteSpace: 'nowrap'}}>Medi-Cal</span>

/** Keeps "Medi-Cal" on one line, as the English copy does. */
const withMediCal = (text: string) =>
  text.split('Medi-Cal').map((piece, i) => (
    <Fragment key={i}>
      {i > 0 && <MediCal />}
      {piece}
    </Fragment>
  ))

// The Health Consumer Alliance page that holds the 2027 changes and the current privacy guide with its translations.
const HCA_CHANGES = 'https://healthconsumer.org/medi-cal-changes-and-what-you-need-to-know/'

const ENGLISH_HEADING = 'Worried about your own Medi-Cal?'

/**
 * The "Worried about your own Medi-Cal?" box. Always on the page, above the
 * explorer: not a pop-up and not dismissible.
 *
 * `languages` are the ones this deployment offers (the page decides: see the
 * review switch in content/medi-cal-tracker/help-languages.ts). With none,
 * the box is English only and there is no language row.
 *
 * The choice lasts for this page view only. Nothing is stored, nothing is
 * read from the browser's language settings, the address doesn't change and
 * no analytics tool is told which language was chosen.
 */
export default function TrackerHelp({languages}: {languages: HelpLanguage[]}) {
  const section = useRef<HTMLElement>(null)
  const [code, setCode] = useState<'en' | HelpLanguage['code']>('en')
  // Read out by screen readers when the language changes: the new heading.
  const [said, setSaid] = useState<{lang: string; text: string} | null>(null)
  const chosen = languages.find((language) => language.code === code)

  const choose = (next: 'en' | HelpLanguage['code']) => {
    if (next === code) return
    const language = languages.find((item) => item.code === next)
    setCode(next)
    setSaid({lang: next, text: language ? language.heading : ENGLISH_HEADING})
  }

  // /medi-cal-tracker#help-vi opens with that language showing and the box
  // in view. An address for a language this deployment doesn't offer does
  // nothing.
  useEffect(() => {
    const arrive = () => {
      const hash = window.location.hash.slice(1).toLowerCase()
      const language = languages.find((item) => item.hash === hash)
      if (!language) return
      setCode(language.code)
      section.current?.scrollIntoView({block: 'start'})
    }
    arrive()
    window.addEventListener('hashchange', arrive)
    return () => window.removeEventListener('hashchange', arrive)
  }, [languages])

  return (
    <section className="help" aria-labelledby="help-h" ref={section}>
      <div className="wrap">
        {chosen ? (
          <div lang={chosen.code} key={chosen.code}>
            <h2 id="help-h">{withMediCal(chosen.heading)}</h2>
            <p>
              {helpBodyParts(chosen.body).map((part, i) =>
                part.kind === 'phone' ? (
                  <a key={i} href={HELP_PHONE.href} data-tracker-help style={{whiteSpace: 'nowrap'}}>
                    {part.text}
                  </a>
                ) : part.kind === 'guide' ? (
                  <a key={i} href={chosen.guide} target="_blank" rel="noopener noreferrer" data-tracker-help>
                    {withMediCal(part.text)}
                    <span className="helpsr" lang="en">
                      {' '}
                      (opens in a new tab)
                    </span>
                  </a>
                ) : (
                  <Fragment key={i}>{withMediCal(part.text)}</Fragment>
                ),
              )}
            </p>
          </div>
        ) : (
          <>
            <h2 id="help-h">
              Worried about your own <MediCal />?
            </h2>
            <p>
              The Health Consumer Alliance offers free legal help to people trying to get or keep their coverage. Call{' '}
              <a href={HELP_PHONE.href} data-tracker-help style={{whiteSpace: 'nowrap'}}>
                {HELP_PHONE.text}
              </a>{' '}
              or{' '}
              <a href={HCA_CHANGES} target="_blank" rel="noopener noreferrer" data-tracker-help>
                read what’s changing in 2027
              </a>
              . If you’re worried about immigration status, start with their{' '}
              <a href={HCA_CHANGES} target="_blank" rel="noopener noreferrer" data-tracker-help>
                privacy guide for immigrants on <MediCal />
              </a>
              .
            </p>
          </>
        )}

        {languages.length > 0 && (
          <>
            {/* Always in view: a plain row that wraps, not a menu. */}
            <div className="helplang" role="group" aria-label="Choose a language">
              <button type="button" lang="en" aria-pressed={code === 'en'} onClick={() => choose('en')}>
                English
              </button>
              {languages.map((language) => (
                <button
                  key={language.code}
                  type="button"
                  lang={language.code}
                  aria-pressed={code === language.code}
                  onClick={() => choose(language.code)}
                >
                  {language.name}
                </button>
              ))}
            </div>
            <p className="helpsr" role="status" lang={said?.lang}>
              {said?.text}
            </p>
          </>
        )}
      </div>
    </section>
  )
}
