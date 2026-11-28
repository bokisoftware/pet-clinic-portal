import './MessageText.css';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { partsOf } from './MessageText.helpers';
import type { Props } from './MessageText.types';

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
