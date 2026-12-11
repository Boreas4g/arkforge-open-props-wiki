export default function SocialAuthor({ id, name }: { id: string; name: string }) {
  const tone = Array.from(id).reduce((sum, character) => sum + (character.codePointAt(0) || 0), 0) % 3
  return (
    <span className="social-author">
      <span className={`social-avatar tone-${tone}`} aria-hidden="true">{name.slice(0, 1)}</span>
      <span className="social-author-id" title={`上传人：${id}`}>{id}</span>
    </span>
  )
}
