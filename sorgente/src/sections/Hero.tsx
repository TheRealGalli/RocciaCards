import type { CSSProperties } from 'react'
import DarkVeil from '../reactbits/DarkVeil'
import SplitText from '../reactbits/SplitText/SplitText'
import ScrollVelocity from '../reactbits/ScrollVelocity'
import HeroTitleFX from '../fx/HeroTitleFX'
import { Code } from '../lib/Kinetic'
import { D, DECK, DECKS, FX, THEME, thumb } from '../data'
import HeroFan from './HeroFan'
import { usePageLive } from '../lib/pageLife'
import './Hero.css'


const TITLE_FROM = { yPercent: 115, opacity: 0 }
const TITLE_TO = { yPercent: 0, opacity: 1 }

export default function Hero({ onDeck }: { onDeck: (id: string) => void }) {
  const at = DECKS.indexOf(D), n = DECKS.length
  const prev = DECKS[(at - 1 + n) % n], next = DECKS[(at + 1) % n]
  const page = usePageLive()   // velo WebGL rilasciato mentre la pagina è nella cache avanti/indietro
  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="hero-bg" aria-hidden="true">
        {page.live && <DarkVeil
          className="hero-veil"
          color={THEME.red}
          speed={0.3}
          scale={1.1}
          glow={0.5}
          grain={0.04}
          brightness={0.9}
          opacity={0.9}
          quality={0.5}
          dpr={1}
          mouseStrength={0.6}
          intro={!page.back}
        />}
        <div className="hero-bg-arc" />
        <div className="hero-bg-grid" />
        <div className="hero-bg-fade" />
      </div>

      <div className="hero-hud" aria-hidden="true">
        <span className="hero-hud-corner hero-hud-corner--tl" />
        <span className="hero-hud-corner hero-hud-corner--tr" />
        <span className="hero-hud-line" />
        <span className="hero-hud-label">{D.hud}</span>
      </div>

      <div className="hero-decks" role="tablist" aria-label="Scegli il mazzo">
        {DECKS.map(d => (
          <button key={d.id} type="button" role="tab" aria-selected={d === D} aria-label={`${d.name}, mazzo ${d.hero}`} data-tip={d.hero} className="hero-deck" style={{ '--c': d.theme!.red2 } as CSSProperties} onClick={() => onDeck(d.id)}>
            <span className="hero-deck-art"><img src={thumb(d.fan[2])} alt="" width={56} height={56} decoding="async" draggable={false} /></span>
            <span className="hero-deck-name">{d.hero}</span>
          </button>
        ))}
      </div>

      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="eyebrow hero-in" style={{ '--d': '0ms' } as CSSProperties}><Code text={`Mazzo Standard · ${D.colors} · ${D.side}`} /></p>
          <h1 id="hero-title" className="hero-title" aria-label={DECK.name} style={{ '--ts': Math.min(1, 6.2 / Math.max(D.title[0].length, D.title[1].length)) } as CSSProperties}>
            <span className="hero-title-line" aria-hidden="true">
              <SplitText text={D.title[0]} tag="span" trigger="load" splitType="chars" mask delay={55} duration={1.1} textAlign="left" from={TITLE_FROM} to={{ ...TITLE_TO, delay: 0.1 }} ease="expo.out" />
            </span>
            <span className="hero-title-line hero-title-line--b" aria-hidden="true">
              <HeroTitleFX text={D.title[1]} deck={FX} color={THEME.red2} />
            </span>
          </h1>
          <p className="hero-tagline hero-in" style={{ '--d': '450ms' } as CSSProperties}>{DECK.tagline}</p>
          <p className="hero-pitch hero-in" style={{ '--d': '540ms' } as CSSProperties}>{DECK.pitch}</p>
          <div className="hero-ctas hero-in" style={{ '--d': '630ms' } as CSSProperties}>
            <a className="hero-btn hero-btn--primary" href="#compra">Apri la confezione<span aria-hidden="true">→</span></a>
            <a className="hero-btn hero-btn--ghost" href="#carte">Le carte</a>
          </div>
          <ul className="hero-stats hero-in" style={{ '--d': '720ms' } as CSSProperties}>
            <li><b>{DECK.cards}</b> carte</li>
            <li><b>Originali</b> Magic: The Gathering</li>
            <li><b>100%</b> Marvel Super Heroes</li>
            <li><i aria-hidden="true" />Sigillato</li>
          </ul>
        </div>

        <HeroFan />
      </div>

      <button type="button" className="hero-arrow hero-arrow--l" onClick={() => onDeck(prev.id)} aria-label={`Mazzo precedente: ${prev.name}`}>
        <span className="hero-arrow-i" aria-hidden="true">←</span><span className="hero-arrow-t"><small>Precedente</small>{prev.hero}</span>
      </button>
      <button type="button" className="hero-arrow hero-arrow--r" onClick={() => onDeck(next.id)} aria-label={`Mazzo successivo: ${next.name}`}>
        <span className="hero-arrow-t"><small>Successivo</small>{next.hero}</span><span className="hero-arrow-i" aria-hidden="true">→</span>
      </button>


      <div className="hero-marquee" aria-hidden="true">
        <ScrollVelocity
          texts={[D.marquee.join('  /  ')]}
          velocity={28}
          numCopies={3}
          fadeEdges
          parallaxClassName="hero-marquee-track"
          scrollerClassName="hero-marquee-row"
          className="hero-marquee-text"
        />
      </div>
    </section>
  )
}
