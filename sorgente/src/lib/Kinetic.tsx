/* Lettering in movimento: componenti originali React Bits (SplitText, DecryptedText) con le impostazioni del sito. */
import SplitText from '../reactbits/SplitText/SplitText'
import DecryptedText from '../reactbits/DecryptedText/DecryptedText'

const FROM = { yPercent: 115, opacity: 0, rotate: 6 }
const TO = { yPercent: 0, opacity: 1, rotate: 0 }

/** Titolo di sezione: le lettere salgono una a una quando entra in vista. */
export function K({ text }: { text: string }) {
  return <SplitText text={text} tag="span" trigger="view" splitType="words, chars" mask delay={24} duration={0.9} textAlign="left" from={FROM} to={TO} ease="expo.out" threshold={0.2} />
}

/** Etichetta piccola: si "decifra" quando entra in vista. */
export function Code({ text }: { text: string }) {
  return <DecryptedText text={text} animateOn="view" sequential revealDirection="start" speed={34} characters="ABCDEFGHKMNRSTXZ0123456789/·" />
}
