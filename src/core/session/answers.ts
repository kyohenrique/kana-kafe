import type { Kana } from '../kana/catalog'

interface AnswerEvaluation {
  readonly normalizedAnswer: string
  readonly correct: boolean
}

// Japanese keyboards can type romaji as full-width letters (ｋａ).
function toHalfWidthLetters(text: string): string {
  return text.replace(/[Ａ-Ｚａ-ｚ]/g, (letter) =>
    String.fromCharCode(letter.charCodeAt(0) - 0xfee0),
  )
}

export function evaluateAnswer(
  kana: Kana,
  answer: string,
): AnswerEvaluation | null {
  const normalizedAnswer = toHalfWidthLetters(answer).trim().toLowerCase()
  if (normalizedAnswer.length === 0) return null
  return {
    normalizedAnswer,
    correct: kana.acceptedReadings.includes(normalizedAnswer),
  }
}
