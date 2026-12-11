export default function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop-grid" />
      <div className="backdrop-motes">
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            className="backdrop-mote"
            style={{
              left: `${(i * 5.3 + 3).toFixed(1)}%`,
              animationDuration: `${40 + i * 6}s`,
              animationDelay: `-${i * 7}s`,
              opacity: .25 + (i % 4) * .14,
            }}
          />
        ))}
      </div>
      <div className="backdrop-noise" />
    </div>
  )
}
