import { Link } from 'react-router'

export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="BabelHub 巴别枢纽首页">
      <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M5 12V5h7M28 5h7v7M35 28v7h-7M12 35H5v-7" />
        <path d="M12 20l8-5 8 5v9l-8 5-8-5zM12 20l8 5 8-5M20 25v9" />
      </svg>
      {!compact && <span className="brand-type"><strong>BABELHUB</strong><small>巴别枢纽<br />Arknights Cos Props Open SourceHub</small></span>}
    </Link>
  )
}
