import './MessageText.css';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';

const URL = /https?:\/\/[^\s<>"']+/g;

const TRAILING = /[.,;:!?)\]]+$/;

export function partsOf(text: string): Part[] {
  const parts: Part[] = [];
  let from = 0;
  for (const match of text.matchAll(URL)) {
    const href = match[0].replace(TRAILING, '');
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    parts.push({ text: href, href });
    from = match.index + href.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}

export type Props = { text: string };

export type Part = { text: string; href?: string };

export function MessageText({ text }: Props) {
  return (
    <Typography variant="body2" className="text message-text">
      {partsOf(text).map((part, index) =>
        part.href ? (
          <Link
            key={`${index}-${part.href}`}
            className="link"
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            underline="always"
          >
            {part.text}
          </Link>
        ) : (
          part.text
        ),
      )}
    </Typography>
  );
}
