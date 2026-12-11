import { useMemo, type CSSProperties } from 'react'

function pseudo(i: number, salt: number) {
  const value = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

export default function Backdrop() {
  const motes = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const size = 1.5 + pseudo(i, 1) * 2.8
    return {
      left: `${(pseudo(i, 2) * 100).toFixed(2)}%`,
      size,
      duration: `${(18 + pseudo(i, 3) * 30).toFixed(1)}s`,
      delay: `-${(pseudo(i, 4) * 40).toFixed(1)}s`,
      drift: `${((pseudo(i, 5) - 0.5) * 140).toFixed(0)}px`,
      opacity: .18 + pseudo(i, 6) * .42,
      blur: pseudo(i, 7) > .7 ? '1.2px' : '0px',
    }
  }), [])
  const shapes = useMemo(() => [
    { left: '-6%', top: '58%', width: '34vw', height: '30vw', color: 'rgba(46,111,154,.30)', duration: '44s', delay: '-12s', x1: '-3vw', y1: '2vh', x2: '5vw', y2: '-4vh', r1: '-8deg', r2: '12deg', o: .8, radius: '42% 58% 61% 39% / 47% 38% 62% 53%' },
    { left: '68%', top: '18%', width: '28vw', height: '24vw', color: 'rgba(44,124,132,.22)', duration: '52s', delay: '-24s', x1: '2vw', y1: '-3vh', x2: '-5vw', y2: '5vh', r1: '6deg', r2: '-10deg', o: .72, radius: '58% 42% 39% 61% / 39% 55% 45% 61%' },
    { left: '38%', top: '72%', width: '30vw', height: '22vw', color: 'rgba(124,196,232,.13)', duration: '38s', delay: '-8s', x1: '-2vw', y1: '4vh', x2: '4vw', y2: '-2vh', r1: '10deg', r2: '-6deg', o: .75, radius: '47% 53% 55% 45% / 54% 41% 59% 46%' },
    { left: '8%', top: '4%', width: '22vw', height: '19vw', color: 'rgba(216,176,106,.08)', duration: '60s', delay: '-30s', x1: '3vw', y1: '2vh', x2: '-2vw', y2: '6vh', r1: '-4deg', r2: '8deg', o: .68, radius: '61% 39% 43% 57% / 42% 58% 42% 58%' },
    { left: '82%', top: '66%', width: '24vw', height: '20vw', color: 'rgba(46,111,154,.18)', duration: '48s', delay: '-18s', x1: '-4vw', y1: '-5vh', x2: '2vw', y2: '3vh', r1: '12deg', r2: '-14deg', o: .68, radius: '39% 61% 58% 42% / 61% 43% 57% 39%' },
  ] as const, [])

  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop-grid" />
      <div className="backdrop-shapes">
        {shapes.map((shape, index) => (
          <span
            key={index}
            className="backdrop-shape"
            style={{
              left: shape.left, top: shape.top, width: shape.width, height: shape.height,
              background: `radial-gradient(circle at 40% 40%, ${shape.color}, transparent 70%)`,
              borderRadius: shape.radius, opacity: shape.o,
              '--dur': shape.duration, '--delay': shape.delay,
              '--x1': shape.x1, '--y1': shape.y1, '--x2': shape.x2, '--y2': shape.y2,
              '--r1': shape.r1, '--r2': shape.r2,
            } as CSSProperties}
          />
        ))}
      </div>
      <div className="backdrop-motes">
        {motes.map((mote, index) => (
          <span
            key={index}
            className="backdrop-mote"
            style={{
              left: mote.left,
              width: mote.size, height: mote.size,
              opacity: mote.opacity,
              filter: `blur(${mote.blur})`,
              '--dur': mote.duration,
              '--delay': mote.delay,
              '--drift': mote.drift,
            } as CSSProperties}
          />
        ))}
      </div>
      <div className="backdrop-noise" />
    </div>
  )
}