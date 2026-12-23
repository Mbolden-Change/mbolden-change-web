/**
 * The "Worried about your own Medi-Cal?" box on /medi-cal-tracker in other
 * languages. English is the box's own copy in
 * components/v2/tracker/TrackerHelp.tsx.
 *
 * The words are Minh's, character for character: don't translate, correct or
 * reword them here.
 *
 * In `body`, the phone number becomes the phone link and the words in
 * [brackets] become the link to `guide` (the brackets are not shown).
 *
 * The review switch: on the live site only languages with `reviewed: true`
 * are offered, and their # addresses work. A language marked `false` shows on
 * Vercel previews and in local development only. With none reviewed the live
 * site shows no language row at all. Flip a language to `true` in a PR once
 * its translation has been reviewed.
 */
export type HelpLanguage = {
  /** The `lang` on the button and on the translated text. */
  code: 'es' | 'vi' | 'zh-Hant' | 'zh-Hans'
  /** /medi-cal-tracker#<hash> opens the page with this language showing. */
  hash: string
  /** The button's label, in the language itself. */
  name: string
  reviewed: boolean
  heading: string
  body: string
  /** The Health Consumer Alliance privacy guide in this language (PDF). */
  guide: string
}

/** The same number in every language. */
export const HELP_PHONE = {text: '888-804-3536', href: 'tel:+18888043536'}

export const HELP_LANGUAGES: HelpLanguage[] = [
  {
    code: 'es',
    hash: 'help-es',
    name: 'Español',
    reviewed: false,
    heading: '¿Le preocupa su propio Medi-Cal?',
    body: 'La Alianza de Salud para el Consumidor (Health Consumer Alliance) ofrece ayuda legal gratuita a personas que buscan obtener o mantener su cobertura. Llame al 888-804-3536. Si le preocupa su estatus migratorio, empiece con la [guía de privacidad de la Alianza para inmigrantes con Medi-Cal].',
    guide: 'https://healthconsumer.org/wp/wp-content/uploads/2025/11/HCA-immigration-privacy-KYR_Spanish_2025.pdf',
  },
  {
    code: 'vi',
    hash: 'help-vi',
    name: 'Tiếng Việt',
    reviewed: true,
    heading: 'Bạn lo lắng về Medi-Cal của chính mình?',
    body: 'Hiệp hội Người tiêu dùng Y tế (Health Consumer Alliance) cung cấp trợ giúp pháp lý miễn phí cho những người muốn xin hoặc giữ bảo hiểm y tế. Hãy gọi 888-804-3536. Nếu bạn lo lắng về tình trạng nhập cư, hãy bắt đầu với [hướng dẫn về quyền riêng tư của Hiệp hội dành cho người nhập cư có Medi-Cal].',
    guide: 'https://healthconsumer.org/wp/wp-content/uploads/2025/11/HCA-immigration-privacy-KYR_Vietnamese_2025.pdf',
  },
  {
    code: 'zh-Hant',
    hash: 'help-zh-hant',
    name: '繁體中文',
    reviewed: false,
    heading: '擔心您自己的 Medi-Cal 嗎？',
    body: '「健康消費者聯盟」（Health Consumer Alliance）為正在申請或希望保留 Medi-Cal 資格的民眾，提供免費的法律協助。請致電 888-804-3536。如果您擔心移民身分問題，請先參考[該聯盟為 Medi-Cal 移民編寫的隱私指南]。',
    guide: 'https://healthconsumer.org/wp/wp-content/uploads/2025/11/HCA-immigration-privacy-KYR_Traditional-Chinese_2025.pdf',
  },
  {
    code: 'zh-Hans',
    hash: 'help-zh-hans',
    name: '简体中文',
    reviewed: false,
    heading: '担心您自己的 Medi-Cal 吗？',
    body: '健康消费者联盟（Health Consumer Alliance）为正在申请或希望保留 Medi-Cal 资格的民众，提供免费的法律协助。请致电 888-804-3536。如果您担心移民身份问题，请先参考[该联盟为 Medi-Cal 移民编写的隐私指南]。',
    guide: 'https://healthconsumer.org/wp/wp-content/uploads/2025/11/HCA-immigration-privacy-KYR_Simplified-Chinese_2025.pdf',
  },
]

/**
 * The languages this deployment offers: every language on a Vercel preview
 * and in local development, only the reviewed ones anywhere else. Anything
 * that isn't clearly a preview counts as the live site.
 */
export function offeredHelpLanguages(
  env: {VERCEL_ENV?: string; NODE_ENV?: string} = process.env,
  languages: HelpLanguage[] = HELP_LANGUAGES,
): HelpLanguage[] {
  const showAll = env.VERCEL_ENV === 'preview' || (!env.VERCEL_ENV && env.NODE_ENV === 'development')
  return showAll ? languages : languages.filter((language) => language.reviewed)
}

export type HelpBodyPart = {kind: 'text' | 'phone' | 'guide'; text: string}

/** Splits a body into plain words, the phone number and the bracketed guide link, in order. */
export function helpBodyParts(body: string): HelpBodyPart[] {
  const parts: HelpBodyPart[] = []
  const pattern = new RegExp(`\\[([^\\]]+)\\]|${HELP_PHONE.text}`, 'g')
  let at = 0
  for (const match of body.matchAll(pattern)) {
    if (match.index > at) parts.push({kind: 'text', text: body.slice(at, match.index)})
    parts.push(match[1] ? {kind: 'guide', text: match[1]} : {kind: 'phone', text: match[0]})
    at = match.index + match[0].length
  }
  if (at < body.length) parts.push({kind: 'text', text: body.slice(at)})
  return parts
}
