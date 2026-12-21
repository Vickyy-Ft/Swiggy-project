const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/
const LIST_ITEM = /^\s*([-*•]|\d+[.)])\s+/
const HEADING = /^(#{1,4})\s+(.*)$/
const INLINE_TOKEN = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\n]+\*|_[^_\n]+_)/g

function splitTableRow(row) {
  return String(row || '')
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(cell => cell.trim())
}

function renderInline(text, keyPrefix) {
  const source = String(text ?? '')
  const parts = []
  let lastIndex = 0
  let tokenIndex = 0
  INLINE_TOKEN.lastIndex = 0
  let match = INLINE_TOKEN.exec(source)
  while (match) {
    if (match.index > lastIndex) parts.push(source.slice(lastIndex, match.index))
    const token = match[0]
    const key = `${keyPrefix}-i${tokenIndex}`
    if (token.startsWith('**') || token.startsWith('__')) {
      parts.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      parts.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    lastIndex = match.index + token.length
    tokenIndex += 1
    match = INLINE_TOKEN.exec(source)
  }
  if (lastIndex < source.length) parts.push(source.slice(lastIndex))
  return parts
}

function parseBlocks(text) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const blocks = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (!line.trim()) {
      index += 1
      continue
    }
    if (line.includes('|') && index + 1 < lines.length && TABLE_SEPARATOR.test(lines[index + 1])) {
      const header = splitTableRow(line)
      const rows = []
      index += 2
      while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
        rows.push(splitTableRow(lines[index]))
        index += 1
      }
      blocks.push({ type: 'table', header, rows })
      continue
    }
    const heading = line.match(HEADING)
    if (heading) {
      blocks.push({ type: 'heading', level: Math.min(heading[1].length + 2, 6), text: heading[2] })
      index += 1
      continue
    }
    if (LIST_ITEM.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line)
      const items = []
      while (index < lines.length && LIST_ITEM.test(lines[index])) {
        items.push(lines[index].replace(LIST_ITEM, ''))
        index += 1
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items })
      continue
    }
    const paragraph = [line.trim()]
    index += 1
    while (index < lines.length && lines[index].trim()) {
      const next = lines[index]
      if (LIST_ITEM.test(next) || HEADING.test(next)) break
      if (next.includes('|') && index + 1 < lines.length && TABLE_SEPARATOR.test(lines[index + 1])) break
      paragraph.push(next.trim())
      index += 1
    }
    blocks.push({ type: 'p', text: paragraph.join('\n') })
  }
  return blocks
}

/*
 * ------------------------------------------------------------------
 * Small shared UI pieces
 * ------------------------------------------------------------------
 */

export default function BuddyMarkdown({ text }) {
  const blocks = parseBlocks(text)
  if (!blocks.length) return null
  return (
    <div className="buddy-md">
      {blocks.map((block, blockIndex) => {
        const key = `b${blockIndex}`
        if (block.type === 'table') {
          return (
            <div className="buddy-md-table-wrap" key={key}>
              <table>
                <thead>
                  <tr>
                    {block.header.map((cell, cellIndex) => (
                      <th key={`${key}-h${cellIndex}`}>{renderInline(cell, `${key}-h${cellIndex}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={`${key}-r${rowIndex}`}>
                      {block.header.map((_, cellIndex) => (
                        <td key={`${key}-r${rowIndex}-c${cellIndex}`}>{renderInline(row[cellIndex] || '', `${key}-r${rowIndex}-c${cellIndex}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (block.type === 'heading') {
          const HeadingTag = `h${block.level}`
          return <HeadingTag key={key}>{renderInline(block.text, key)}</HeadingTag>
        }
        if (block.type === 'ul' || block.type === 'ol') {
          const ListTag = block.type
          return (
            <ListTag key={key}>
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-l${itemIndex}`}>{renderInline(item, `${key}-l${itemIndex}`)}</li>
              ))}
            </ListTag>
          )
        }
        return <p key={key}>{renderInline(block.text, key)}</p>
      })}
    </div>
  )
}
