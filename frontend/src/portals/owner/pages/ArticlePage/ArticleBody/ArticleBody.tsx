import './ArticleBody.css';
import Typography from '@mui/material/Typography';
import { bodyBlocks } from '../../../../../lib/articleBody';
import type { Props } from './ArticleBody.types';

export function ArticleBody({ body }: Props) {
  return (
    <div className="article-body" data-testid="article-body">
      {bodyBlocks(body).map((block, index) =>
        block.kind === 'list' ? (
          <ul key={index}>
            {block.items.map((item) => (
              <Typography key={item} component="li" variant="body1">
                {item}
              </Typography>
            ))}
          </ul>
        ) : (
          <Typography key={index} variant="body1">
            {block.text}
          </Typography>
        ),
      )}
    </div>
  );
}
