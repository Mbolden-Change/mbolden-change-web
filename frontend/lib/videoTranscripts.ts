/**
 * Text versions of the site's videos: those that tell their story through
 * words and pictures on screen with music only, and those where people speak.
 * Keyed by Mux playback ID or YouTube video ID, so the text follows the video
 * wherever it's placed. A new cut of a video gets a new ID and needs its own
 * entry. Only transcripts Minh has approved go in here.
 *
 * `text` is copied word for word from the video. `scene` describes the
 * picture. `speaker` names who says the text.
 */
export type TranscriptPart = {scene?: string; speaker?: string; text?: string[]}

export type VideoTranscriptText = {
  /** The link that opens it. It names the video, as a page can have more than one. */
  label: string
  parts: TranscriptPart[]
}

/** Mux playback IDs and YouTube video IDs never look alike, so they share one list. */
export const VIDEO_TRANSCRIPTS: Record<string, VideoTranscriptText> = {
  // 2026 Year in Review
  '62XAoDvVRZcQFSjrW00khpSZC19vC9nxYcVCB3mtNi3E': {
    label: 'Read the Year in Review video transcript',
    parts: [
      {scene: 'Music plays throughout. There is no narration.'},
      {text: ['Year in Review 2026.', 'Our first full year as mBOLDen Change.', "Here's what we started."]},
      {
        scene: 'A bar chart moves up and down.',
        text: [
          'Safety Net Simulator',
          '“This was an engaging tool that really helped to illustrate what families deal with in their daily lives and showed just how much policies can affect them.”',
          'Student, San José State School of Social Work',
          'Launched in February. Now in the classroom.',
        ],
      },
      {
        scene: 'A paper receipt slides into view.',
        text: [
          'New: mBOLDen Action',
          "This Is Why We Can't Have Nice Things. Where the money went. Pentagon +$152B. ICE +$75B. Medicaid −$911B. P.L. 119-21. Keep this receipt.",
          'Our new home for storytelling and advocacy.',
          "First campaign: This Is Why We Can't Have Nice Things.",
        ],
      },
      {
        scene: 'A photo of people potting succulents together around a table covered in pink paper.',
        text: [
          'Seeds of Love',
          "“We're not doing this for the workers. We're doing this with them.”",
          'Sigrid, community volunteer',
          'Older day workers grow and sell succulents with the Day Worker Center of Mountain View.',
        ],
      },
      {
        scene: 'A line connects three partners.',
        text: [
          'Community Safety Net',
          'Alum Rock schools identify families.',
          'mBOLDen Change provides the resources.',
          "The City Peace Project puts help in families' hands.",
          '“It gave educators confidence that they had somewhere to turn when families faced emergencies.”',
          'Solomon Kincheloe, General Manager, The City Peace Project',
        ],
      },
      {
        scene:
          'An ink drawing from the Gateway Fund video shows two open, empty hands. Its captions read “The Trump administration charges $250 just to apply” and “She has no money to pay it.”',
        text: [
          'Gateway Fund',
          '$250. Just to apply.',
          'We opened the Gateway Fund so immigrant children and youth can apply for legal protection.',
        ],
      },
      {
        scene: 'A 2027 calendar with January circled.',
        text: [
          'Pediatric Therapy Access',
          'Launches in 2027.',
          'Therapy access for special needs children on Medi-Cal.',
        ],
      },
      {text: ['Everything you just saw started with people who said yes.', "There's room for more of us."]},
    ],
  },

  // The Gateway Fund
  CiP7O9em3lzgEir017eprS6j9vVZtWczhsfAF1T7z400Q: {
    label: 'Read the Gateway Fund video transcript',
    parts: [
      {scene: 'Music plays throughout. There is no narration. The story is told in black ink drawings.'},
      {
        scene: 'A girl with a long braid picks corn on a mountain farm, a basket on her back.',
        text: ['In Guatemala she worked in the fields and often went hungry.'],
      },
      {
        scene: 'She stands outside a schoolhouse holding a farm tool while other children sit at their desks.',
        text: ['She left school after fifth grade.'],
      },
      {
        scene: 'She walks a long, empty road under a sky full of stars.',
        text: ['At 14 she made the journey to the U.S. alone.', 'No parent accompanied her.'],
      },
      {
        scene: 'She sits on a bunk bed, hugging her knees.',
        text: ['For months she has lived in a federal shelter.'],
      },
      {
        scene: 'She stands at a desk while a woman writes on a clipboard.',
        text: ['She has to ask permission to do almost anything.'],
      },
      {
        scene: 'She plays chess with another young person.',
        text: ['She is learning English. She learned to play chess.'],
      },
      {scene: 'At night she stands at a window and looks out at an empty lot. Her reflection looks back.'},
      {
        scene: 'A hand in a black robe signs a document.',
        text: ['A court here confirmed that she was legally abandoned.'],
      },
      {
        scene: 'She goes over papers with a woman at a table lined with books.',
        text: [
          'That finding lets her apply for Special Immigrant Juvenile Status, a protection for immigrant children abandoned, abused or neglected by a parent.',
        ],
      },
      {
        scene: 'She looks up and smiles.',
        text: ['It is her path to a green card and, one day, citizenship.'],
      },
      {
        scene: 'Her two hands lie open and empty. “$250” appears over them in fuchsia, then fades.',
        text: ['The Trump administration charges $250 just to apply.', 'She has no money to pay it.'],
      },
      {
        scene: 'A hand stamps “REJECTED” on a sealed envelope.',
        text: ["If it isn't paid, the application comes back rejected.", 'No one looks at her case.'],
      },
      {
        scene: 'White words on a black screen.',
        text: [
          'mBOLDen Change launched the Gateway Fund to eliminate this financial barrier and keep the door to legal safety open for more children.',
          "A composite of young people's cases reported by The Boston Globe and The Texas Tribune, 2026.",
        ],
      },
    ],
  },
}

/** The transcript for a video, by its Mux playback ID or its YouTube video ID. */
export function getVideoTranscript(id?: string | null): VideoTranscriptText | null {
  const key = id?.trim()
  return key && Object.prototype.hasOwnProperty.call(VIDEO_TRANSCRIPTS, key) ? VIDEO_TRANSCRIPTS[key] : null
}
